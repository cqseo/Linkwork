// All network operations use local fixtures. No real account or directory is contacted.
import {fixture,page} from './harness.mjs';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const target='https://studio.example.org/',email='artist@studio.example.org';
const a='https://postlaunchkit.com/',b='https://launchsignal.ai/';
const search=a+'api/v1/projects?q=Studio%20Kit',kitSend=a+'api/v1/submit';
const send=b+'api/v1/products',check=send+'?dry_run=1';
const uid='01890dd7-76a1-70c3-a194-123456789abc',kitStatus=a+'api/v1/submissions/'+uid;
const slug='studio-kit',signalStatus=send+'/'+slug;
const kitPage=a+'directory/'+slug+'/',signalPage=b+'l/'+slug;
const kit={entry:a+'directory/submit/',email,profile:{name:'Studio Kit',category:'design-media',
  tagline:'Draw your own stickers',description:'Draw a sticker in the free web editor. No signup required.'}};
const signal={entry:b,email:'status@studio.example.org',profile:{name:'Studio Kit',category:'Design',description:'Create illustrations in the browser and save a PNG.'}};
const params={target,project_id:1,confirm:true,permission:true};
const result=(data,status=200)=>()=>Response.json(data,{status});
const good=()=>page('Approved','','<a href="'+target+'" rel="ugc nofollow">Studio</a>');
const empty=()=>page('Pending');
const item={slug,url:target,name:'Studio Kit'};
const approved={ok:true,product:{...item,status:'approved'}};
const dry={ok:true,dry_run:true,would_accept:true,would_flag:false};
const read=f=>readFileSync(f,'utf8');
async function setup(){
  const f=await fixture(),{api,urls,db,requests,app,env}=f;
  urls.set(target,()=>page('Studio'));
  urls.set(search,result({count:0,next:null,results:[]}));
  urls.set(kitSend,result({id:uid,status:'pending_review',private_notes:'do not expose'},202));
  urls.set(kitStatus,result({id:uid,status:'pending_review'}));
  urls.set(check,result(dry));
  urls.set(send,result({id:uid,ok:true,slug,status:'pending',flagged:false,next_steps:['do not expose']},201));
  urls.set(signalStatus,result({ok:false,error:'not_found'},404));
  urls.set(kitPage,good);urls.set(signalPage,good);
  await api('projects',{url:target});
  await api('automation/settings',{...params,enabled:true});
  const queue=(items,status=200)=>api('submissions/directories',{...params,items},status);
  const data=()=>api('projects/1');
  const posts=()=>requests.filter(r=>r.method==='POST');
  const tick=async()=>{
    db.exec("UPDATE project_automation SET next_run=CURRENT_TIMESTAMP");
    const work=[];
    await app.scheduled({},env,{waitUntil:p=>work.push(p)});
    await Promise.all(work);
  };
  const age=()=>db.exec("UPDATE execution_plans SET updated=datetime('now','-2 hours')");
  const clean=async()=>{
    const exposed=JSON.stringify(await data());
    for(const x of [email,signal.email,uid,'do not expose'])assert(!exposed.includes(x));
    assert(!requests.some(r=>r.u.includes('@')||r.u.includes('elsewhere.example.org')));
  };
  return {...f,queue,data,posts,tick,age,clean};
}
{
  const {api,db,queue,posts,requests,data,clean,tick}=await setup();
  const seed=JSON.parse(read('data/catalog-seed-008.json'));
  assert.equal(seed.length,50);
  assert.deepEqual(seed.filter(r=>r.notes.startsWith('专用接口')).map(r=>r.url),[kit.entry,signal.entry]);
  db.prepare("UPDATE catalog SET name='My local name' WHERE url=?").run(kit.entry);
  const before=db.prepare('SELECT count(*) n FROM catalog_tags').get().n;
  db.exec(read('migrations/0016_directory_catalog.sql'));
  assert.equal(db.prepare('SELECT name FROM catalog WHERE url=?').get(kit.entry).name,'My local name');
  assert.equal(db.prepare('SELECT count(*) n FROM catalog_tags').get().n,before);
  assert.equal(db.prepare('SELECT count(*) n FROM catalog').get().n,200);
  await api('launchsignal/check',{...params,...signal},400);
  assert.equal(requests.length,1);
  assert.equal((await api('postlaunchkit/check',{...params,profile:{name:kit.profile.name}})).state,'absent');
  assert.equal(requests.at(-1).u,search);
  for(const invalid of [{...kit,email:''},{...kit,entry:a+'directory/'},{...kit,featured_interest:true},
    {...kit,profile:{...kit.profile,category:'Design'}},{...kit,profile:{...kit.profile,tagline:'x'.repeat(241)}},
    {...signal,profile:{...signal.profile,category:'design'}},{...signal,profile:{...signal.profile,logo_url:target}},
    {...signal,profile:{...signal.profile,description:'x'.repeat(2001)}},{...signal,dry_run:false}]){
    await queue([invalid],400);
  }
  await queue([signal,kit,{entry:'https://built.indie.pit.world/'},{entry:'https://curlship.com/',email}],400);
  assert.equal((await data()).resources.length,0);
  const grant=await api('launchsignal/queue',{...params,...signal});
  await api('automation/run',params);
  assert.equal(posts().length,0);
  await clean();
  await api('submissions/cancel',{...params,task_id:grant.task_id});
  await api('postlaunchkit/queue',{...params,...kit});
  await api('automation/settings',{...params,enabled:false});
  assert.ok(!JSON.stringify(db.prepare('SELECT * FROM execution_plans').all()).includes('@'));
  await tick();assert.equal(posts().length,0);
}
{
  const {api,db,urls,queue,data,posts,tick,age,clean,requests}=await setup();
  await queue([kit,signal]);await clean();
  await api('automation/run',params);
  assert.equal(posts().length,0);
  await Promise.all([tick(),tick()]);
  assert.deepEqual(posts().map(r=>r.u),[kitSend,check,send]);
  const fields={url:target,...signal.profile,email:signal.email};
  assert.deepEqual(posts().map(r=>JSON.parse(r.options.body)),[
    {url:target,name:kit.profile.name,one_liner:kit.profile.tagline,why_try:kit.profile.description,category:kit.profile.category,contact:email},
    {...fields,dry_run:true},fields]);
  assert(posts().every(r=>r.options.redirect==='manual'));
  const first=await data();
  assert.equal(first.automation.history[0].accepted,2);
  assert.equal(first.automation.history[0].verified,0);
  assert.equal(first.assets.length,0);
  assert(first.resources.every(r=>r.task_state==='pending'));
  assert(!requests.some(r=>[kitPage,signalPage,kitStatus,signalStatus].includes(r.u)));
  assert(!JSON.stringify(db.prepare('SELECT * FROM execution_plans').all()).includes('@'));
  await clean();age();await tick();
  assert.equal((await data()).assets.length,0);
  assert(requests.some(r=>r.u===kitStatus)&&requests.some(r=>r.u===signalStatus));
  urls.set(kitStatus,result({id:uid,status:'approved',page_url:'https://elsewhere.example.org/directory/studio-kit/'}));
  urls.set(signalStatus,result({ok:true,product:{...approved.product,url:'https://elsewhere.example.org/'}}));
  age();await tick();await clean();
  assert(!requests.some(r=>[kitPage,signalPage].includes(r.u)));
  urls.set(kitStatus,result({id:uid,status:'approved',page_url:kitPage}));
  urls.set(signalStatus,result(approved));
  urls.set(kitPage,empty);urls.set(signalPage,empty);
  age();await tick();assert.equal((await data()).assets.length,0);
  urls.set(kitPage,good);urls.set(signalPage,good);
  age();await tick();
  const done=await data();
  assert.deepEqual(done.assets.map(x=>x.live_url).sort(),[kitPage,signalPage].sort());
  assert(done.assets.every(x=>x.attr==='nofollow ugc'));
  assert.equal(done.automation.history[0].verified,2);
  assert(!('accepted' in done.automation.history[0])); // no new deliveries in a follow-up
  await clean();await queue([kit,signal],400);await tick();
  assert.equal(posts().length,3);
}
{
  const {urls,queue,posts,tick,data,clean}=await setup();
  urls.set(search,result({count:2,next:'https://elsewhere.example.org/untrusted',results:[{name:'Unrelated',url:'https://other.example.org/',slug:'other'}]}));
  urls.set(search+'&page=2',result({count:2,next:null,results:[item]}));
  urls.set(check,result({ok:false,error:'duplicate_domain'},409));
  await queue([kit,signal]);await tick();await clean();
  assert.deepEqual(posts().map(r=>r.u),[check]);
  const d=await data();
  assert.equal(d.automation.history[0].accepted,0);
  assert.equal(d.automation.history[0].existing,1);
  assert.equal(d.assets[0].live_url,kitPage);
  assert.match(d.resources.find(r=>r.url===b).task_detail,/已有申请或收录/);
}
for(const fail of [result({...dry,would_flag:true}),result({ok:true}),result({error:'rate_limited'},429),
  ()=>{throw Error('offline')}]){
  const {urls,queue,posts,tick,data}=await setup();
  urls.set(check,fail);
  urls.set(search,result({count:1,next:null,results:[{...item,url:'https://other.example.org/'}]}));
  await queue([kit,signal]);await tick();
  assert.deepEqual(posts().map(r=>r.u),[check]);
  const d=await data();
  assert.equal(d.resources.find(r=>r.url===b).task_state,'needs_human');
  assert.equal(d.resources.find(r=>r.url===kit.entry).task_state,'ready');
}
{
  const {urls,queue,posts,tick,db}=await setup();
  urls.set(check,()=>{db.exec('UPDATE project_automation SET enabled=0');return Response.json(dry)});
  await queue([signal]);await tick();assert.deepEqual(posts().map(r=>r.u),[check]);
}
{
  const {urls,queue,posts,tick,data,age,clean}=await setup();
  urls.set(kitStatus,result({id:uid,status:'changes_requested'}));
  urls.set(send,()=>{throw Error('response lost')});
  await queue([kit,signal]);await tick();age();await tick();age();await tick();
  const d=await data();await clean();
  assert.match(d.resources.find(r=>r.url===kit.entry).task_detail,/修改资料/);
  assert.equal(d.assets.length,0);
  assert.deepEqual(posts().map(r=>r.u),[kitSend,check,send]);
}
console.log('PostLaunchKit and LaunchSignal: separate consent, dry runs, private receipts, approval and public proof, no duplicate posts');
{
  const {queue,tick,posts}=await setup();
  const logo=target+'images/brand.webp';
  await queue([{...kit,profile:{...kit.profile,logo}}]);await tick();
  assert.equal(JSON.parse(posts()[0].options.body).logo_url,logo);
}
