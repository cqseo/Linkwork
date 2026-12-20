import {fixture,page} from './harness.mjs';
import assert from 'node:assert/strict';

const target='https://studio.example.org/',project_id=1;
const indie='https://built.indie.pit.world/',maker='https://makeroo.app/',curl='https://curlship.com/';
const profile={name:'Studio Tools',tagline:'Design for everyone',description:'A web app to draw custom illustrations.',category:'design',pricing:'free',platform:'web'};
const email='maker@studio.example.org',slug='studio-tools',privateId='private-receipt-0003';
const args={project_id,target,confirm:true,permission:true};
const biQuery=indie+'api/v1/search?q=studio.example.org&limit=5&facets=0';
const mkQuery=maker+'api/listings/'+slug;
const category=maker+'api/listings?category=design&limit=50&offset=';
const biPost=indie+'api/v1/products',mkPost=maker+'api/listings';
const biListing=indie+'p/'+slug,mkListing=maker+'p/'+slug;
const mkStatus=maker+'api/submissions/'+privateId;
const product={url:target,slug,name:profile.name,category:{id:'design'}};
const origin=()=>page('Studio','','<a href="'+target+'" rel="nofollow">Visit</a>');
const search=products=>Response.json({query:{q:'studio.example.org'},total:products.length,products});
const missing=()=>Response.json({error:'not_found'},{status:404});
async function setup(){
  const {api,app,env,db,urls,requests}=await fixture();
  urls.set(target,()=>page('Studio Tools'));
  urls.set(biQuery,()=>search([]));
  urls.set(biPost,()=>Response.json({product,claim_url:'https://ignore.example.org/secret'},{status:201}));
  urls.set(biListing,origin);
  urls.set(mkQuery,missing);
  urls.set(category+'0',()=>Response.json({listings:[]}));
  urls.set(mkPost,()=>Response.json({id:privateId,slug,status:'pending'},{status:202}));
  urls.set(mkListing,missing);
  urls.set(mkStatus,()=>Response.json({status:'review',slug}));
  await api('projects',{url:target});
  const on=enabled=>api('automation/settings',{...args,enabled});
  await on(true);
  const queue=(key,patch={},expected=200)=>api(key+'/queue',{...args,...(key==='makeroo'?{entry:maker,email,profile}:{entry:indie}),...patch},expected);
  const tick=async()=>{
    db.exec("UPDATE project_automation SET next_run=CURRENT_TIMESTAMP");
    const jobs=[];
    await app.scheduled({},env,{waitUntil:p=>jobs.push(p)});
    await Promise.all(jobs);
  };
  const data=()=>api('projects/1');
  const posts=()=>requests.filter(r=>r.method==='POST');
  const state=tid=>db.prepare('SELECT state,detail FROM tasks WHERE id=?').get(tid);
  const age=()=>db.exec("UPDATE execution_plans SET updated=datetime('now','-2 hours')");
  const clean=async()=>{
    const ui=JSON.stringify(await data());
    assert(!ui.includes(email)&&!ui.includes(privateId)&&!ui.includes('ignore.example.org'));
    assert(!requests.some(x=>x.u.includes('ignore.example.org')));
  };
  return {api,on,queue,db,urls,posts,tick,data,clean,state,age,requests};
}
{
  const {api,queue,tick,posts,clean,on,db}=await setup();
  for(const key of ['builtindie','makeroo']){
    for(const patch of [{entry:curl},{confirm:false},{permission:false},{project_id:2},{target:target+'blog'},{tier:'paid'}])await queue(key,patch,400);
  }
  for(const invalid of [{pricing:'paid'},{name:'x'},{newsletter:true},{category:'unknown'},{tagline:'bad'},{platform:'ios'},{description:'too short'}])
    await queue('makeroo',{profile:{...profile,...invalid}},400);
  await queue('builtindie',{email},400);
  await queue('builtindie',{profile},400);
  await queue('makeroo',{email:'broken'},400);
  assert.equal((await api('builtindie/check',{project_id,target})).state,'absent');
  assert.equal((await api('makeroo/check',{project_id,target,profile:{name:profile.name,category:'design'}})).state,'absent');
  const {task_id}=await queue('builtindie');
  await queue('makeroo');
  await clean();
  await api('automation/run',args);
  await api('submissions/cancel',{project_id,task_id,confirm:true});
  await on(false);
  await tick();
  assert(!JSON.stringify(db.prepare('SELECT * FROM execution_plans').all()).includes(email));
  assert.equal(posts().length,0);
}
{
  const {api,queue,tick,urls,posts,clean,state,data,age,requests}=await setup();
  // A v0.17 grant must still work alongside both new sites.
  urls.set(curl+'api/listings?q=studio.example.org&limit=10',()=>Response.json({ok:true,listings:[]}));
  urls.set(curl+'api/submit',()=>Response.json({ok:true,listing:{id:59,url:target,tier:'free'}},{status:201}));
  urls.set(curl+'l/59',origin);
  const old=await api('curlship/queue',{...args,entry:curl,email});
  const first=await queue('builtindie'),second=await queue('makeroo');
  await Promise.all([tick(),tick()]);
  assert.equal(state(old.task_id).state,'verified');
  assert.equal(state(first.task_id).state,'verified');
  assert.equal(state(second.task_id).state,'pending');
  assert.equal(posts().length,3);
  const body=url=>JSON.parse(posts().find(r=>r.u===url).options.body);
  assert.deepEqual(body(biPost),{url:target});
  assert.deepEqual(body(mkPost),{url:target,makerEmail:email,name:profile.name,tagline:profile.tagline,category:'design',description:profile.description,pricing:'free',platforms:['web']});
  assert.deepEqual(body(curl+'api/submit'),{url:target,email});
  assert(posts().every(r=>r.options.redirect==='manual'));
  assert.equal((await data()).assets.length,2);
  await clean();
  age();await tick();assert.match(state(second.task_id).detail,/人工审核/);
  assert.equal(requests.filter(r=>r.u===mkStatus).length,1);
  urls.set(mkStatus,()=>Response.json({status:'live',slug}));
  urls.set(mkListing,()=>page('Studio','','<a href="'+target+'?product=2">Other</a>'));
  age();await tick();assert.equal(state(second.task_id).state,'pending');
  urls.set(mkListing,origin);
  age();await tick();
  assert.equal(state(second.task_id).state,'verified');assert.equal(posts().length,3);
  assert.equal((await data()).assets.length,3);
  await queue('builtindie',{},400);await queue('makeroo',{},400);await clean();
}
{
  const {urls,posts,tick,queue,data}=await setup();
  urls.set(biQuery,()=>search([product]));
  urls.set(category+'0',()=>Response.json({listings:Array.from({length:50},(_,i)=>({...product,slug:'other-'+i,name:'Other '+i,url:'https://other'+i+'.example.org/'}))}));
  urls.set(category+'50',()=>Response.json({listings:[product]}));
  urls.set(mkListing,origin);
  await queue('builtindie');await queue('makeroo');await tick();
  assert.equal(posts().length,0);
  assert.equal((await data()).assets.length,2);
}
{
  const {db,urls,posts,tick,queue,state}=await setup();
  const m=await queue('makeroo');
  db.exec("UPDATE execution_plans SET draft_json=json_set(draft_json,'$.profile.name','Changed')");
  const b=await queue('builtindie');
  urls.set(biQuery,()=>Response.json({query:{q:'other.example.org'},products:[],total:0}));
  await tick();
  for(const task of [m,b])assert.equal(state(task.task_id).state,'ready');
  urls.set(mkQuery,()=>new Response('Bad gateway',{status:404}));
  await queue('makeroo');await tick();
  urls.set(mkQuery,()=>Response.json({listing:{...product,url:'https://other.example.org/'}}));
  await queue('makeroo');await tick();
  assert.equal(posts().length,0);
}
{
  const {urls,posts,tick,queue,age,state,clean}=await setup();
  urls.set(biPost,()=>Response.json({product:{...product,slug:'../unsafe'}},{status:201}));
  const b=await queue('builtindie'),m=await queue('makeroo');
  await tick();assert.equal(state(b.task_id).state,'pending');
  urls.set(biQuery,()=>search([product]));
  urls.set(mkStatus,()=>Response.json({slug,status:'rejected'}));
  age();await tick();
  assert.equal(state(m.task_id).state,'needs_human');
  assert.equal(state(b.task_id).state,'verified');
  assert.equal(posts().length,2);await clean();
}
console.log('built.indie and Makeroo passed: field isolation, duplicates, category pagination, public proof, private receipts, and mixed scheduled jobs');
{
  const {queue,tick,posts}=await setup();
  const photo={...profile,pricing:'paid',platform:'physical',logo:target+'brand.png'};
  for(const logo of ['https://elsewhere.org/a.jpg',target+'token.png?key=123',target+'../other.jpg',target+'file.svg'])
    await queue('makeroo',{profile:{...photo,logo}},400);
  await queue('makeroo',{profile:photo});await tick();
  const sent=JSON.parse(posts()[0].options.body);
  assert.equal(sent.logoUrl,photo.logo);
  assert.equal(sent.pricing,'paid');
  assert(!('platforms' in sent));
}
