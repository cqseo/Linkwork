import {fixture,page} from './harness.mjs';
import assert from 'node:assert/strict';

const target='https://owner.example.org/',entry='https://curlship.com/';
const lookup=entry+'api/listings?q=owner.example.org&limit=10',submit=entry+'api/submit';
const email='test+directory@owner.example.org';
const args={project_id:1,target,entry,email,confirm:true,permission:true};
const record={id:987,url:target,link:target+'?ref=curlship',tier:'free'};
const listing=entry+'l/987';
const result=(status=201,item=record)=>Response.json({ok:true,listing:item},{status});
const match=(listings=[])=>Response.json({ok:true,listings});
const live=()=>page('Owner','','<a href="'+record.link+'" rel="noopener nofollow">Official site</a>');
async function setup(){
  const {api,env,app,db,requests,urls}=await fixture();
  urls.set(target,()=>page('Owner'));
  urls.set(lookup,()=>match());
  urls.set(submit,()=>result());
  urls.set(listing,live);
  await api('projects',{url:target});
  const enable=enabled=>api('automation/settings',{project_id:1,target,confirm:true,enabled});
  const queue=(patch={},code=200)=>api('curlship/queue',{...args,...patch},code);
  const tick=async()=>{
    db.exec('UPDATE project_automation SET next_run=CURRENT_TIMESTAMP');
    const work=[];
    await app.scheduled({},env,{waitUntil:p=>work.push(p)});
    await Promise.all(work);
  };
  const writes=()=>requests.filter(x=>x.method==='POST');
  const state=()=>db.prepare('SELECT state,detail FROM tasks').get();
  const assets=()=>db.prepare("SELECT * FROM assets WHERE state='live'").all();
  const check=()=>api('curlship/check',{project_id:1,target});
  const clean=()=>assert(!JSON.stringify(db.prepare('SELECT * FROM execution_plans').all()).includes(email));
  const age=()=>db.exec("UPDATE execution_plans SET updated=datetime('now','-2 hours')");
  return {api,enable,queue,tick,db,urls,writes,assets,clean,state,check,age};
}
{
  const {api,enable,queue,tick,db,urls,writes,state,check,clean}=await setup();
  assert.equal((await check()).state,'absent');
  await queue({},400);
  await enable(true);
  for(const patch of [{entry:target},{confirm:false},{permission:false},{email:'not email'},{project_id:2},
    {target:target+'blog'},{target:target+'?ref=bad'},{tier:'gold'},{amount_usd:50}])await queue(patch,400);
  const {task_id}=await queue();
  await queue({},400);
  assert(!JSON.stringify(await api('projects/1')).includes(email));
  await api('execution-preview',{...args,task_id},400);
  await api('automation/run',{project_id:1,target,confirm:true});
  assert.equal(state().state,'scheduled');
  await api('submissions/cancel',{project_id:1,task_id,confirm:true});
  clean();assert.equal(state().state,'ready');
  await queue();await enable(false);clean();await tick();
  await enable(true);
  for(const change of ["UPDATE tasks SET updated=datetime('now','-25 hours')",
    "UPDATE execution_plans SET draft_json=json_set(draft_json,'$.email','other@example.org')",
    "INSERT OR REPLACE INTO channel_checks(url,paused) VALUES('https://curlship.com/',1)"]){
    await queue();db.exec(change);await tick();
    assert.equal(state().state,'ready');clean();
  }
  db.exec('DELETE FROM channel_checks');
  for(const response of [()=>match([{id:1,url:'https://other.example.org/'}]),()=>match([record,record]),
    ()=>match([{}]),()=>Response.json({ok:true}),()=>Response.json({ok:false,listings:[]}),
    ()=>new Response('rate limit',{status:429}),()=>Response.redirect(target),()=>{throw Error('timeout')}]){
    urls.set(lookup,response);await queue();await tick();
    assert.equal(state().state,'ready');clean();
  }
  // The user can revoke a queued send while the directory lookup is in flight.
  urls.set(lookup,async()=>{await api('submissions/cancel',{project_id:1,task_id,confirm:true});return match()});
  await queue();await tick();assert.equal(state().state,'ready');
  assert.equal(writes().length,0);
}
{
  const {enable,queue,tick,urls,writes,state,check,assets,clean}=await setup();
  urls.set(lookup,()=>match([record]));
  assert.deepEqual(await check(),{state:'listed',public_url:listing});
  await enable(true);await queue();await tick();clean();
  assert.equal(writes().length,0);
  assert.equal(state().state,'verified');assert.match(state().detail,/已有收录/);
  assert.equal(assets()[0].live_url,listing);
}
{
  const {enable,queue,tick,db,writes,state,assets,clean}=await setup();
  await enable(true);
  const pair=await Promise.allSettled([queue(),queue({email:'other@example.org'})]);
  assert.equal(pair.filter(x=>x.status==='fulfilled').length,1);
  await Promise.all([tick(),tick()]);await tick();
  assert.equal(writes().length,1);
  const [{u,options}]=writes();
  assert.equal(u,submit);assert.equal(options.redirect,'manual');
  assert.deepEqual(JSON.parse(options.body),{url:target,email:pair[0].status==='fulfilled'?email:'other@example.org'});
  assert.equal(state().state,'verified');assert.match(state().detail,/已接收/);
  assert.equal(assets().length,1);assert.equal(assets()[0].attr,'nofollow');
  assert.equal(db.prepare('SELECT status FROM asset_checks').get().status,'live');
  assert.equal(db.prepare('SELECT state FROM platform_attempts').get().state,'verified');
  clean();await queue({},400);
}
for(const response of [()=>result(200),()=>result(),()=>result(201,{...record,url:'https://wrong.example.org/'}),
  ()=>result(201,{...record,id:'../../other'}),()=>Response.redirect(target),()=>new Response('',{status:409}),
  ()=>{throw Error('timeout after sending')}]){
  const {enable,queue,tick,urls,age,state,assets,writes,clean}=await setup();
  urls.set(submit,response);
  urls.set(listing,()=>page('Owner','','<a href="'+record.link+'&product=2">Other product</a>'+
    '<a href="'+target+'?ref=other">Different referral</a><a href="'+target+'post">Article</a>'));
  await enable(true);await queue();await tick();clean();
  assert.equal(state().state,'pending');assert.equal(assets().length,0);
  urls.set(lookup,()=>match([record]));urls.set(listing,live);
  age();await tick();
  assert.equal(state().state,'verified');assert.equal(assets().length,1);assert.equal(writes().length,1);
}
{
  const {enable,queue,tick,urls,db,state,assets,writes}=await setup();
  urls.set(listing,()=>new Response('',{status:404}));
  await enable(true);await queue();await tick();
  db.exec("UPDATE execution_plans SET attempt_at=datetime('now','-8 days'),updated=datetime('now','-2 hours')");
  await tick();assert.equal(state().state,'needs_human');assert.equal(writes().length,1);assert.equal(assets().length,0);
}
console.log('CurlShip free API passed: consent, read-only checks, revoke, duplicate, race, redaction, receipt and GET-only follow-up');
