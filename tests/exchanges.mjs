import {fixture,page} from './harness.mjs';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';

execFileSync(process.execPath,['scripts/exchange-migration.mjs','--check']);
const {app,api,env,db,requests,urls}=await fixture();
const one=(q,...args)=>db.prepare(q).get(...args);
const migration=readFileSync('migrations/0009_link_exchanges.sql','utf8');
db.exec("UPDATE exchange_sources SET rules='Local rules' WHERE name='Playset Services'");
db.exec(migration);
assert.equal(one('SELECT count(*) n FROM exchange_sources').n,14);
assert.equal(one("SELECT count(*) n FROM exchange_sources WHERE rules='Local rules'").n,1);
assert.equal(one("SELECT count(*) n FROM catalog WHERE url IN (SELECT source_url FROM exchange_sources)").n,0);
const own='https://supplier.example.org/',other='https://dev.example.org/';
const partner='https://www.playsetservices.com/',a=own+'partners/',b=partner+'resources/';
urls.set(own,()=>page('Outdoor Playground Equipment','Installation'));
urls.set(other,()=>page('Developer tools','Online tool'));
const first=await api('projects',{url:own}),second=await api('projects',{url:other});
const list=async(pr=first)=>(await api('projects/'+pr.id)).exchanges;
const details=async()=> (await list()).records[0];
assert.deepEqual((await list()).matches.map(m=>m.name),['Playset Services']);
assert.equal((await list(second)).matches[0].name,'Imuxuan DevTools');
const initial={project_id:first.id,partner_target:partner,source_url:partner+'cool-links.html',lang:'en'};
const save=(obj={},status=200)=>api('exchanges/save',{...initial,...obj},status);
const check=(r,status=200)=>api('exchanges/check',{project_id:r.project_id,id:r.id,revision:r.revision},status);
const cron=async()=>{
  const jobs=[];await app.scheduled({},env,{waitUntil:p=>jobs.push(p)});await Promise.all(jobs);
};
for(const partner_target of [own,'www.supplier.example.org','https://blog.supplier.example.org/','ftp://example.org','localhost','http://127.0.0.1','bad.example.net/?token=not-public','https://a:p@example.org']){
  await save({partner_target},400);
}
for(const bad of [{partner_page:own},{own_page:b},{own_target:other},{phase:'live'},{auto_monitor:true,own_page:a,partner_page:b}]){
  await save(bad,400);
}
const {id}=await save();
assert.equal((await list()).matches.length,0);
assert.equal((await list(second)).records.length,0);
await save({partner_target:'playsetservices.com/about'},400);
const pending=await details();
assert.equal(pending.id,id);
assert.equal(pending.phase,'candidate');
assert.deepEqual(pending.evidence,{});
await check(pending,400);
await check({...pending,project_id:second.id},400);
await save({...pending,project_id:second.id},400);
await save({...pending,own_page:a,phase:'contacted'});
await save(pending,400);
await cron();
assert.equal(requests.length,2);
urls.set(a,()=>page('Resources','','<a href="https://playsetservices.com/#about" rel="ugc nofollow">Playset</a>'));
const outbound=await check(await details());
assert.equal(outbound.outbound.state,'found');
assert.equal(outbound.outbound.rel,'nofollow ugc');
assert.equal(outbound.inbound.state,'unset');
assert.equal(requests.length,3);
const row=await details();
await save({...row,partner_page:b,phase:'agreed',auto_monitor:true});
assert.deepEqual((await details()).evidence,{});
urls.set(b,()=>page('Partner links','','<a href="'+own+'wrong">Wrong</a><a href="'+own+'?ref=landing">Other</a><a href="http://supplier.example.org/">Other scheme</a>'));
await cron();
let r=await details();
assert.equal(r.phase,'agreed');
assert.equal(r.evidence.inbound.state,'missing');
assert.equal(r.evidence.outbound.state,'found');
assert.ok(r.next_due);
await cron();
assert.equal(requests.length,5,'cron skips records not yet due');
urls.set(b,()=>page('Partner links','','<base href="'+own+'"><a href="/#top">Equipment</a>'));
const found=await check(r);
assert.equal(found.inbound.anchor,'Equipment');
assert.equal(found.inbound.rel,'follow');
assert.ok(found.inbound.last_found);
await check(r,400);
urls.set(b,()=>new Response('',{status:503}));
r=await details();
const unknown=await check(r);
assert.equal(unknown.inbound.state,'unknown');
assert.match(unknown.inbound.detail,/503/);
assert.equal(unknown.inbound.last_found,found.inbound.last_found);
assert.equal(one("SELECT next_due=datetime(checked,'+1 day') retry FROM exchanges").retry,1);
urls.set(b,()=>new Response(null,{status:302,headers:{Location:partner}}));
urls.set(partner,()=>page('Home','','<a href="'+own+'">Home link</a>'));
assert.equal((await check(await details())).inbound.state,'unknown');
urls.set(b,()=>page('Partner links'));
const removed=await check(await details());
assert.equal(removed.inbound.state,'missing');
assert.equal(removed.inbound.last_found,found.inbound.last_found);
const raceRow=await details();
const both=await Promise.all([check(raceRow),check(raceRow,400)]);
assert.ok(both.some(x=>x.error));
r=await details();
await save({...r,phase:'paused',notes:'Contact again later',auto_monitor:false});
assert.equal((await details()).next_due,null);
assert.deepEqual((await details()).evidence,r.evidence);
await save({...await details(),own_target:own+'new'});
assert.deepEqual((await details()).evidence,{});
assert.ok(requests.every(req=>req.method==='GET'));
assert.equal(one('SELECT count(*) n FROM tasks').n,0);
assert.equal(one('SELECT count(*) n FROM assets').n,0);
console.log('Exchange migration, scoped deduplication, independent checks, lost links, cron and stale revisions passed');


// Search only on request. Do not treat a result snippet as proof that the site is open.
let query='';
const sites=['yes','closed','unrelated','outage','fifth'];
env.AI={websearch:async args=>{
  query=args.query;
  return Response.json({items:[
    {url:own,title:'Outdoor playground links'},
    {url:partner,title:'Outdoor playground links'},
    {url:'https://spam.example.com/',title:'Buy backlinks for outdoor playground'},
    ...sites.map(s=>({url:'https://'+s+'.example.org/links',title:'Outdoor playground link exchange'}))
  ]});
}};
urls.set('https://yes.example.org/links',()=>page('Outdoor Playground','','<p>We trade links with installers</p>'));
urls.set('https://closed.example.org/links',()=>page('Outdoor Playground','','<p>Link exchange is closed</p>'));
urls.set('https://unrelated.example.org/links',()=>page('Unrelated Tool','','<p>Apply for a link exchange</p>'));
urls.set('https://outage.example.org/links',()=>new Response(null,{status:500}));
await api('exchanges/discover',{project_id:first.id},400);
assert.equal(query,'');
const results=await api('exchanges/discover',{project_id:first.id,lang:'en',cost_confirm:true});
assert.match(query,/outdoor playground.*exchange links/i);
assert.equal(results.inspected,4);
assert.equal(results.unreadable,1);
assert.deepEqual(results.matches.map(s=>s.target),['https://yes.example.org/']);
assert.equal((await list()).records.length,1);
assert.equal(one('SELECT count(*) n FROM resources').n,0);
assert.equal(db.prepare('PRAGMA foreign_key_check').all().length,0);
// Related synonyms and nested terms should not look like many separate topics.
const sample='https://topics.example.org/';
async function sampleReport(title){
  urls.set(sample,()=>page(title));
  const project=await api('projects',{url:sample});
  await api('recommendations',{project_id:project.id});
  const result=await api('projects/'+project.id);
  return {...result,ranked:result.report.items.map(item=>({...item,name:result.resources.find(r=>r.id===item.id).name}))};
}
const mixed=await sampleReport('Indoor Playground | Outdoor Playground | Trampoline Park');
assert.equal(mixed.ranked.length,5);
assert.equal(mixed.ranked[0].name,'Playground Professionals');
assert.deepEqual(mixed.ranked[0].matched.sort(),['indoor playground','outdoor playground']);
assert.ok(mixed.ranked[0].score>mixed.ranked.find(r=>r.name==='IPEMA').score);
assert.deepEqual(mixed.exchanges.matches.map(x=>x.name),['Playset Services']);
const bilingual=await sampleReport('Outdoor Playground 户外游乐');
const single=await sampleReport('Outdoor Playground');
assert.equal(bilingual.ranked[0].score,single.ranked[0].score);
assert.equal(bilingual.exchanges.matches[0].hits.length,1);
const chinese=await sampleReport('免费AI工具导航');
assert.ok(chinese.ranked.some(r=>r.name==='AI Tools Directory'&&r.route==='manual'));
assert.ok(chinese.exchanges.matches.some(r=>r.name==='AI 制造局'));
console.log('Distinct product topics, tie-breaks, bilingual aliases and separate exchange channels passed');

db.exec('DROP TABLE exchanges; DROP TABLE exchange_sources');
assert.equal(await list(),null);
await cron();
console.log('Exchange search cost, invitation evidence and missing migration fallback passed');
