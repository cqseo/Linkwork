import assert from 'node:assert/strict';
import {fixture,page} from './harness.mjs';
import {githubFiles} from './github-feeds.mjs';
import {officialGuides} from '../data/github-guides.mjs';

const {app,env,api,urls,requests,db}=await fixture();
for(const [raw,text] of githubFiles(true))urls.set(raw,()=>new Response(text));
const make=async(target,title='Sticker saver')=>{
  urls.set(target,()=>page(title));
  return {project_id:(await api('projects',{url:target})).id,target};
};
const pr=await make('https://demo-saver.org/');
const ai=await make('https://tool-25.org/','AI powered image generator');
const list=await api('github/sync',pr);
const reviewed=list.items.filter(r=>r.guide);
assert.equal(reviewed.length,20);
assert.equal(reviewed.filter(r=>r.fee==='free').length,17);
assert.equal(reviewed.filter(r=>r.fee==='paid').length,1);
assert.equal(reviewed.filter(r=>r.fee==='unknown').length,2);
const find=(k,items=reviewed)=>items.find(r=>r.key===k);
const deal=find('dealmyapp.com'),inu=find('inuidea.com');
assert.equal(find('indielogs.com').listFee,'free');
assert.equal(find('indielogs.com').fee,'paid');
assert.equal(find('conversiongems.com').fee,'unknown');
assert(find('launchboosts.com').guide.unavailable);
assert(!find('launchboosts.com',(await api('github/list',ai)).items).guide.unavailable);
assert.equal(find('businesstoolvault.com').guide.entry,'https://www.businesstoolvault.com/submit/');
assert.equal(find('startap.cc').flags.includes('badge'),true);
for(const r of reviewed){
  assert.equal(r.guide.source,r.url);
  assert.equal(r.listFee,r.key==='robodebut.com'?'conflict':'free');
  assert.equal(r.guide.proof.startsWith('https://'),true);
}
const base=r=>({...pr,url:r.url,entry:r.guide.entry,revision:list.revision,reviewed:r.guide.date,confirm:true});
const email='test-mailbox@demo-saver.org';
const send=(extra={},status=400)=>api('github/quicklist',{...base(deal),email,permission:true,ownMailbox:true,checkedDuplicate:true,...extra},status);
const receipt=(r,extra={},status=400)=>api('github/receipt',{...base(r),submitted:true,...extra},status);
await send();
let calls=0;
env.BROWSER={script:async code=>{
  calls++;
  assert(code.includes('https://dealmyapp.com/quicklist'));
  assert(code.includes('requestQuickList'));assert(code.includes(email));
  return Response.json({success:true,result:{state:'requested',hidden:'private text'}});
}};
const count=()=>db.prepare('SELECT count(*) n FROM tasks').get().n;
requests.length=0;
for(const changes of [{confirm:false},{permission:false},{ownMailbox:false},{checkedDuplicate:false},
  {target:ai.target},{email:'invalid'},{revision:'old'},{reviewed:'old'},{entry:'https://other.org/'},
  {url:inu.url},{...base(inu)}])await send(changes);
for(const k of ['dealmyapp.com','indielogs.com','conversiongems.com','launchboosts.com']){
  await api('github/save',{...pr,revision:list.revision,confirm:true,urls:[find(k).url]},400);
}
await receipt(find('indielogs.com'));
await receipt(find('launchboosts.com'));
await receipt(inu,{submitted:false});
db.exec("UPDATE github_sync SET synced=datetime('now','-3 days')");
await send();
db.exec("UPDATE github_sync SET synced=CURRENT_TIMESTAMP,error='failed'");
await send();
db.exec("UPDATE github_sync SET error=NULL");
db.prepare("INSERT INTO channel_checks(url,paused) VALUES(?,1)").run(deal.guide.entry);
await send();
db.prepare('DELETE FROM channel_checks WHERE url=?').run(deal.guide.entry);
const snap=db.prepare('SELECT snapshot FROM github_sync').get().snapshot;
const mutate=change=>{
  const rows=JSON.parse(snap);
  change(find('dealmyapp.com',rows));
  db.prepare('UPDATE github_sync SET snapshot=?').run(JSON.stringify(rows));
};
mutate(r=>r.url='https://untrusted.dealmyapp.com/');
await send({url:'https://untrusted.dealmyapp.com/'});
mutate(r=>r.flags=[]);await send();
mutate(r=>r.flags.push('broken'));await send();
mutate(r=>r.fee='paid');await send();
db.prepare('UPDATE github_sync SET snapshot=?').run(snap);
assert.equal(count(),0);assert.equal(calls,0);
assert.equal(requests.length,0);
// The two calls race for the same row. Only one may invoke the browser.
const both=await Promise.allSettled([send({},200),send({},200)]);
assert.equal(both.filter(r=>r.status==='fulfilled').length,1);
const out=both.find(r=>r.status==='fulfilled').value;
assert.equal(out.state,'needs_human');assert.equal(out.outcome,'requested');
assert(!JSON.stringify(out).includes(email));
assert.equal(calls,1);assert.equal(count(),1);
await send();
assert.equal((await receipt(inu,{},200)).state,'pending');
await receipt(inu);
assert.equal(count(),2);assert.equal(calls,1);
assert.equal(requests.length,0);
const resources=(await api('projects/'+pr.project_id)).resources;
assert(resources.every(r=>r.submission_route==='manual'&&r.attempt_at&&!r.entry_verified));
const reserved=resources.find(r=>r.url===deal.guide.entry);
await api('check',{id:reserved.id},400);
assert.equal(requests.length,0);
assert.equal(reserved.task_state,'needs_human');
assert.equal(JSON.parse(reserved.outcome_json).mode,'quicklist_email');
for(const table of ['resources','tasks','platform_attempts','execution_plans']){
  const s=JSON.stringify(db.prepare('SELECT * FROM '+table).all());
  assert(!s.includes(email)&&!s.includes('private text'));
}
assert.equal(db.prepare('SELECT count(*) n FROM assets').get().n,0);
const jobs=[];await app.scheduled({},env,{waitUntil:p=>jobs.push(p)});await Promise.all(jobs);
assert.equal(calls,1);
env.BROWSER.script=async()=>{calls++;throw Error('Unknown result '+email)};
const failed=await send({...ai},200);
assert.equal(failed.outcome,'uncertain');assert(!JSON.stringify(failed).includes(email));
await send({...ai});assert.equal(calls,2);
const also=await make('https://www.demo-saver.org/');
await send({...also});assert.equal(calls,2);
assert.equal(db.prepare('SELECT count(*) n FROM tasks').get().n,3);
assert.equal(db.prepare('SELECT count(*) n FROM pragma_foreign_key_check').get().n,0);
assert.equal([...officialGuides.values()].filter(g=>g.mode==='quicklist').length,1);
console.log('Reviewed GitHub channels: prices, eligibility, target binding, manual handoffs, email consent, races, privacy and no automatic retries passed');
