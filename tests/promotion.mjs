import assert from 'node:assert/strict';
import {fixture,page} from './harness.mjs';
import {readFileSync} from 'node:fs';
const target='https://factory.example.org/',host='factory.example.org';
const indie='https://built.indie.pit.world/',nhs='https://nothumansearch.ai/',curl='https://curlship.com/';
const email='demo@factory.example.org',project={target,project_id:1};
const grant={...project,permission:true,confirm:true,daily:1,items:[{entry:indie},{entry:curl,email},{entry:nhs}]};
const iq=indie+'api/v1/search?q='+host+'&limit=5&facets=0',cq=curl+'api/listings?q='+host+'&limit=10';
const product={slug:'factory',url:target};
const found=()=>page('Factory','','<a href="'+target+'">Company</a>');
const search=(products=[])=>Response.json({query:{q:host},total:products.length,products});
async function setup(){
  const f=await fixture(),{app,api,db,urls,env,requests}=f;
  urls.set(target,()=>page('Custom flexible packaging manufacturer','Example.', '<script type="application/ld+json">{"@context":"https://schema.org","@type":"Organization"}</script>'));
  urls.set(iq,()=>search());
  urls.set(indie+'api/v1/products',()=>Response.json({product},{status:201}));
  urls.set(indie+'p/factory',found);
  urls.set(cq,()=>Response.json({ok:true,listings:[]}));
  urls.set(curl+'api/submit',()=>Response.json({ok:true,listing:{id:87,tier:'free',url:target}},{status:201}));
  urls.set(curl+'l/87',found);
  urls.set(nhs+'site/'+host,()=>new Response('',{status:404}));
  urls.set(nhs+'api/v1/submit',()=>{urls.set(nhs+'site/'+host,found);return new Response('',{status:201})});
  await api('projects',{url:target});
  const start=(extra={},code=200)=>api('promotion/start',{...grant,...extra},code);
  const stop=()=>api('promotion/stop',{...project,confirm:true});
  const read=async()=>api('projects/1');
  const posts=()=>requests.filter(r=>r.method==='POST');
  const tick=async()=>{
    db.exec("UPDATE project_automation SET next_run=datetime('now','-1 minute')");
    const jobs=[];
    await app.scheduled({},env,{waitUntil:t=>jobs.push(t)});
    await Promise.all(jobs);
  };
  return {...f,start,stop,read,posts,tick};
}
{
  const {start,read,stop,posts,db,tick,env,api,requests}=await setup();
  assert.equal((await read()).promotion.enabled,false);
  for(const invalid of [{permission:false},{confirm:false},{target:target+'path'},{items:[]},{daily:0},{daily:6},{daily:1.5},
    {items:[{entry:indie},{entry:indie}]},{items:[{entry:indie,email}]},{items:[{entry:curl}]},
    {items:[{entry:'https://unapproved.example.org/'}]},{items:[{entry:'https://seventhfeed.com/submit'}]}])await start(invalid,400);
  env.RESEARCH_ONLY_DOMAINS=host;
  await start({},400);delete env.RESEARCH_ONLY_DOMAINS;
  await start();
  await start({daily:3},400);
  const active=await read();
  assert(active.promotion.enabled&&active.automation.enabled);
  assert.equal(active.promotion.remaining,3);
  assert(!JSON.stringify(active).includes(email));
  assert(!JSON.stringify(db.prepare('SELECT * FROM promotion_plans').all()).includes(email));
  assert(!requests.some(r=>r.u===iq||r.u===cq));
  await api('automation/run',{...project,confirm:true});
  assert.equal(posts().length,0);
  await Promise.all([tick(),tick()]);
  assert.deepEqual(posts().map(r=>r.u),[indie+'api/v1/products']);
  assert.equal((await read()).promotion.today.used,1);
  await tick();assert.equal(posts().length,1);
  db.exec("UPDATE promotion_log SET day='2020-01-01'");
  await tick();assert.equal(posts().length,2);
  assert.deepEqual(JSON.parse(posts()[1].options.body),{url:target,email});
  db.exec("UPDATE promotion_log SET day='2020-01-01'");
  await tick();await tick();
  assert.equal(posts().length,3);
  const done=await read();
  assert.equal(done.promotion.remaining,0);
  assert.equal(done.assets.length,3);
  assert(!JSON.stringify(done).includes(email));
  db.exec(readFileSync('migrations/0021_promotion.sql','utf8'));
  await stop();await start({},400);await tick();assert.equal(posts().length,3);
}
{
  const {start,stop,posts,urls,read,tick}=await setup();
  await start({daily:5});
  urls.set(iq,async()=>{await stop();return search()});
  await tick();
  assert.equal(posts().length,0);
  assert.equal((await read()).promotion.enabled,false);
}
{
  const {start,read,posts,db,api,tick,urls}=await setup();
  await start({daily:2});
  urls.set(iq,()=>search([product]));
  urls.set(cq,()=>new Response('',{status:503}));
  await tick();
  assert.equal(posts().length,0);
  const data=await read();
  assert.equal(data.promotion.today.used,0);
  assert.equal(data.promotion.today.existing,1);
  assert.equal(data.promotion.today.blocked,1);
  await api('automation/settings',{...project,enabled:false});
  await api('automation/settings',{...project,enabled:true,confirm:true});
  assert.equal(db.prepare('SELECT COUNT(*) n FROM promotion_plans').get().n,0);
  await tick();assert.equal(posts().length,0);
}
{
  const {start,read,posts,tick,urls}=await setup();
  await start({items:[{entry:indie}]});
  urls.set(indie+'api/v1/products',()=>{throw Error('lost reply')});
  await tick();await tick();
  assert.equal(posts().length,1);
  assert.equal((await read()).promotion.remaining,0);
}
{
  const {start,read,posts,tick,urls,api,db}=await setup();
  const dev='https://develif.com/',profile={name:'Factory',category:'Manufacturing & Industry',description:'Printed packaging for brands.'};
  const item={entry:dev,email,profile};
  urls.set(dev+'browse?q='+host,()=>page('Browse','','<input name="q" value="'+host+'"><div class="q-empty"><p>No sites listed yet.</p></div>'));
  urls.set(dev+'api/submit',()=>Response.json({ok:true}));
  await start({items:[item]});
  const other='https://second.example.org/';
  urls.set(other,()=>page('Second site'));
  const {id}=await api('projects',{url:other});
  await api('automation/settings',{project_id:id,target:other,enabled:true,confirm:true});
  await tick();
  assert.equal(posts().length,1);
  assert.deepEqual(JSON.parse(posts()[0].options.body),{url:target,email,...profile,locale:'en'});
  assert.equal((await read()).promotion.today.used,1);
  assert.equal((await api('projects/'+id)).promotion.today.used,0);
  assert.equal(db.prepare("SELECT COUNT(*) n FROM project_automation WHERE last_trigger='scheduled'").get().n,2);
  assert.equal(db.prepare('SELECT payload FROM promotion_plans').get().payload,'');
}
{
  const {start,read,tick,posts,db}=await setup();
  await start({items:[{entry:indie}]});
  db.prepare('INSERT OR REPLACE INTO channel_checks(url,paused) VALUES(?,1)').run(indie);
  await tick();
  assert.equal((await read()).promotion.today.blocked,1);
  assert.equal(posts().length,0);
}
{
  const {start,read,tick,posts,stop}=await setup();
  await start({items:[{entry:indie}]});
  await tick();await stop();
  await start({items:[{entry:curl,email}]});
  await tick();
  assert.equal(posts().length,1);
  assert.equal((await read()).promotion.remaining,1);
}
{
  const {api,start,read,stop,db,posts,tick,env}=await setup();
  await start({daily:2,items:[{entry:indie},{entry:nhs}]});
  const revision=(await read()).promotion.revision;
  const params={...project,confirm:true,permission:true,revision};
  const run=(extra={},code=200)=>api('promotion/run',{...params,...extra},code);
  for(const invalid of [{revision:'stale'},{permission:false},{target:'https://other.org/'},{items:[]},{confirm:false}])await run(invalid,400);
  env.RESEARCH_ONLY_DOMAINS=host;
  await run({},400);delete env.RESEARCH_ONLY_DOMAINS;
  const due=()=>db.prepare('SELECT next_run FROM project_automation WHERE project_id=1').get().next_run;
  const before=due();
  assert.equal(posts().length,0);
  assert.equal((await run()).processed,2);
  assert.equal(due(),before);
  assert.equal((await read()).promotion.remaining,0);
  await run({},400);await tick();await stop();await run({},400);
  assert.equal(posts().length,2);
}
console.log('Promotion: grants, daily caps, duplicate lookups, cancellation races, isolation, encrypted fields and no replay passed');
{
  const {api,start,read,db,posts,tick,stop}=await setup();
  await start({daily:5});
  const revision=(await read()).promotion.revision;
  const run=()=>api('promotion/run',{...project,confirm:true,permission:true,revision});
  for(let n=0;n<5;n++)db.prepare("INSERT INTO promotion_log(reservation,project_id,revision,entry,kind) VALUES (?,1,'prior',?,'attempt')").run('n'+n,'e'+n);
  const set=db.prepare("INSERT INTO promotion_day_limits VALUES(?,date('now','+8 hours',?),?)");
  assert.throws(()=>set.run(revision,'0 days',9));
  set.run(revision,'-1 day',8);
  await run();assert.equal(posts().length,0);
  set.run(revision,'0 days',8);
  assert.equal((await read()).promotion.daily,8);
  assert.equal((await run()).processed,2);
  assert.equal((await run()).processed,1);
  await tick();
  const p=(await read()).promotion;
  assert.equal(posts().length,3);assert.equal(p.today.used,8);assert.equal(p.remaining,0);assert.equal(p.baseDaily,5);
  db.exec("UPDATE promotion_day_limits SET day=date('now','+8 hours','-2 days') WHERE day=date('now','+8 hours')");
  assert.equal((await read()).promotion.daily,5);
  await stop();
  assert.equal(db.prepare('SELECT COUNT(*) n FROM promotion_day_limits').get().n,0);
}
{
  const {start,read,db,posts,tick}=await setup();
  db.exec('DROP TABLE promotion_day_limits');
  await start();await tick();
  assert.equal((await read()).promotion.daily,1);assert.equal(posts().length,1);
}
console.log('Temporary allowance: 5 prior attempts, 3 distinct grants, scheduled deduplication, expiry, cancellation and pre-migration fallback passed');

const seoEntry='https://seolisting.io/add-listing';
const seoItem={entry:seoEntry,contact:'Example Team',email,terms:'2026-12-12',profile:{name:'Factory',description:'Custom packaging formats for coffee beans and juice.'}};
{
  const {start,read,api,db,env,tick,urls,posts}=await setup();
  const checks=[];
  await start({items:[seoItem]},400);
  env.BROWSER={script:async code=>{
    assert(code.includes('seoListingForm'));
    const send=code.includes('"submit":true');
    checks.push(send);
    assert.equal(code.includes(email),send);
    return Response.json({success:true,result:{state:send?'pending':'ready'}});
  }};
  for(const change of [{terms:''},{email:'bad'},{contact:' '},{profile:{...seoItem.profile,phone:'123'}},{profile:{...seoItem.profile,description:'x'.repeat(801)}}])
    await start({items:[{...seoItem,...change}]},400);
  const check={...project,name:'Factory',confirm:true};
  await api('promotion/check-seo',{...check,email},400);
  assert((await api('promotion/check-seo',check)).ready);
  assert.deepEqual(checks,[false]);
  const old=await start({items:[{entry:indie}]});
  await start({items:[seoItem],previous:old.revision},400);
  await tick();
  assert.equal(posts().length,1);
  await start({items:[seoItem],previous:'stale'},400);
  const updated=await start({items:[seoItem],daily:2,previous:old.revision});
  assert.notEqual(updated.revision,old.revision);
  await start({items:[{entry:nhs}],previous:old.revision},400);
  assert.equal((await read()).promotion.today.used,1);
  assert(!JSON.stringify(db.prepare('select * from promotion_plans').all()).includes(email));
  await Promise.all([tick(),tick()]);
  await tick();
  assert.deepEqual(checks,[false,true]);
  const info=await read();
  assert.equal(info.promotion.today.used,2);
  assert.equal(info.promotion.remaining,0);
  assert.equal(info.promotion.today.pending,1);
  assert.equal(info.resources.find(r=>r.url===seoEntry).task_state,'pending');
  assert(!JSON.stringify(info).includes(email));
  assert(!JSON.stringify(info).includes('Example Team'));
  assert.equal(db.prepare('SELECT payload FROM promotion_plans').get().payload,'');
  await start({items:[seoItem],previous:updated.revision},400);
  const published='https://seolisting.io/listings/factory';
  urls.set(published,found);
  db.exec("UPDATE execution_plans SET updated=datetime('now','-6 hours')");
  await tick();
  assert.equal((await read()).assets.find(a=>a.live_url===published)?.attr,'follow');
  assert.equal(db.prepare("SELECT state FROM platform_attempts WHERE platform='seolisting'").get().state,'verified');
  assert.deepEqual(checks,[false,true]);
}
for(const scenario of ['lookup','policy','layout','timeout']){
  const {start,read,env,api,tick}=await setup();
  let calls=0;
  env.BROWSER={script:async()=>{
    calls++;
    if(scenario==='timeout')throw Error('connection lost');
    return Response.json({success:true,result:{state:scenario}});
  }};
  const {revision}=await start({items:[seoItem]});
  assert.equal(calls,0);
  await api('promotion/run',{...project,permission:true,confirm:true,revision});
  await tick();
  const data=await read();
  assert.equal(data.promotion.today.used,scenario==='timeout'?1:0);
  assert.equal(data.promotion.remaining,0);
  assert.equal(data.resources.find(r=>r.url===seoEntry).task_state,'needs_human');
  assert.equal(calls,1);
}
console.log('SEO Listing: explicit consent, preflight, batch rollover, redaction, cron delivery, proof and no replay passed');
