import {fixture,page} from './harness.mjs';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const {api,urls,env,app,db,requests}=await fixture();
const cron=async()=>{const jobs=[];await app.scheduled({},env,{waitUntil:p=>jobs.push(p)});await Promise.all(jobs)};
const project=async url=>{
  urls.set(url,()=>page('Indoor Playground Equipment','Trampoline Park'));
  return {project_id:(await api('projects',{url})).id};
};
const p=await project('https://p.example.org/'),other=await project('https://other.example.org/');
const q=(path,args={},status=200)=>api('quality/'+path,{...p,...args},status);
const count=t=>db.prepare('SELECT COUNT(*) n FROM '+t).get().n;
const catalog={scope:'catalog'};
const entry='https://dir.example.net/apply',params={url:entry};
const info=()=>db.prepare('SELECT * FROM channel_checks WHERE url=?').get(entry);
const report=async()=> (await api('projects/'+p.project_id)).report.items;
const data={...p,...params,name:'Indoor Playground Directory',category:'directory',fee:'free',attr:'unknown',notes:'PRIVATE'};
const row=await api('resources',data);
await api('resources',{...data,url:entry+'?secret=1'});
await api('resources',{...data,url:'https://bad.example.org/login'});
await cron();
assert.equal(requests.length,2);
assert.equal(count('channel_checks'),150);
assert.equal((await q('list',catalog)).items.length,20);
assert.equal((await q('collect')).added,1);
assert.equal((await q('collect')).added,0);
assert.equal((await q('list',other)).total,0);
assert.equal((await q('list')).due,1);
const approve={...params,tags:['Indoor Playground','indoor playground'],confirm:true};
await q('approve',approve,400);
await q('check',{...other,...params},400);
urls.set(entry,()=>page('Add your company','Indoor Playground','<form></form>'));
const batch=await Promise.all([q('check'),q('check')]);
assert.equal(batch[0].processed+batch[1].processed,1);
assert.equal(info().state,'good');
assert.equal(info().score,75);
assert.equal((await q('check')).processed,0);
db.exec("UPDATE channel_checks SET lease=datetime('now','-2 minutes'),claim='stale',due=CURRENT_TIMESTAMP WHERE score=75");
assert.equal((await q('check')).processed,1);
await api('recommendations',p);
assert.equal((await report()).find(r=>r.url===entry).quality.score,75);
const task={...p,id:row.id,entry,target:'https://p.example.org/',permission:true,confirm:true};
await q('pause',{...params,paused:true});
await api('recommendations/task',task,400);
await q('check',params,400);
assert.ok(!(await report()).some(r=>r.url===entry));
await q('pause',{...params,paused:false});
await q('dismiss',{...params,dismissed:true});
assert.equal((await q('list')).total,0);
assert.equal((await q('list',{filter:'ignored'})).total,1);
await q('dismiss',{...params,dismissed:false});
for(const [reply,state] of [
  [()=>new Response('',{status:404}),'blocked'],
  [()=>new Response('',{status:403}),'unavailable'],
  [()=>new Response('',{status:503}),'unavailable'],
  [()=>page('Submissions are closed'),'blocked'],
  [()=>page('Buy backlinks'),'blocked'],
  [()=>new Response('',{status:302,headers:{location:'https://redirect.example.org/'}}),'blocked'],
  [()=>page('Business directory','','<form></form>'),'review']
]){
  urls.set('https://redirect.example.org/',()=>page('Submit your product'));
  urls.set(entry,reply);await q('check',params);
  assert.equal(info().state,state);
  if(state==='review')continue;
  await q('approve',approve,400);await api('recommendations/task',task,400);
  await api('recommendations',p);
  if(state==='blocked')assert.ok(!(await report()).some(r=>r.url===entry));
  else assert.equal((await report()).find(r=>r.url===entry).route,'manual');
}
await q('approve',{...approve,confirm:false},400);
await q('approve',{...other,...approve},400);
await q('approve',approve);
await q('approve',{...approve,tags:['spam']},400);
assert.equal(count('catalog'),151);
assert.equal((await q('list')).total,0);
assert.equal(db.prepare('SELECT COUNT(*) n FROM catalog_tags WHERE url=?').get(entry).n,1);
db.exec(readFileSync('migrations/0013_channel_quality.sql','utf8'));
assert.equal(count('channel_checks'),151);
await api('recommendations',other);
const reused=(await api('projects/'+other.project_id)).resources.find(x=>x.url===entry);
assert.equal(reused.entry_verified,0);assert.equal(reused.submission_route,'manual');
assert.ok(!JSON.stringify(reused).includes('PRIVATE'));
await q('pause',{...catalog,...params,paused:true});
await api('catalog/add',{...other,urls:[entry]},400);
await q('pause',{...catalog,...params,paused:false});
console.log('Channel review, leases, blocking, temporary failures, scope, privacy and reuse passed');

const daily={enabled:true,topic:'indoor playground',cost_confirm:true};
await q('daily',daily,400);
let searches=0;
env.AI={websearch:async()=>{
  searches++;
  return Response.json({items:[
    {title:'Indoor playground get listed',url:'https://news.example.org/get-listed'},
    {title:'Indoor playground get listed',url:'https://p.example.org/'},
    {title:'Indoor playground buy backlinks get listed',url:'https://spam.example.org/'},
    {title:'Indoor playground get listed',url:'https://sp.example.org/?token=XX'},
    {title:'Free software get listed',url:'https://software.example.org/'}
  ]});
}};
await q('daily',{...daily,cost_confirm:false},400);
await q('daily',daily);
await Promise.all([cron(),cron()]);
assert.equal(searches,1);assert.equal((await q('list')).total,1);
await q('daily',{enabled:false});await q('daily',daily);
await cron();assert.equal(searches,1);
assert.equal((await q('list')).items[0].origin,'daily');
await q('settings',{enabled:true});
const before=requests.length;
await cron();
assert.equal(requests.length-before,3);
assert.ok(requests.every(r=>r.method==='GET'));
await q('settings',{enabled:false});
db.exec('DROP TABLE channel_checks; DROP TABLE channel_settings;');
await api('recommendations',p);
await q('list',{},400);
await cron();
console.log('Daily search consent, deduplication, neutral failures, scheduled limits and old schemas passed');
