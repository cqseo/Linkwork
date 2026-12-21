import assert from 'node:assert/strict';
import {fixture,page} from './harness.mjs';
const target='https://packworks.org/',article=target+'choosing-coffee-pouches/',image=target+'beans.webp';
const pr={project_id:1,target},grant={...pr,confirm:true,permission:true},email='private@packworks.org';
const root='https://rssamp.com/',entry=root+'submit',title='How to choose bags for coffee & tea';
const description='Compare valve options, zipper placement, pouch dimensions and filling equipment before requesting a printed sample. Consider how the coffee will be displayed and stored.';
const result=o=>()=>Response.json(o);
async function setup(){
  const f=await fixture(),{api,urls,requests,db,app,env}=f;
  env.RSS_PUBLIC_ORIGIN='https://linkwork.test';
  urls.set(target,()=>page('Flexible packaging manufacturer',description));
  urls.set(article,()=>page(title,description,'<meta property="og:image" content="'+image+'">'));
  urls.set(image,()=>new Response('photo',{headers:{'Content-Type':'image/webp'}}));
  for(const query of ['packworks.org','packworks'])urls.set(root+'api/search?q='+query+'&limit=10',result({query,blogs:[],posts:[]}));
  urls.set(root+'api/submit',result({ok:true,accepted:[{slug:'packworks'}],queued:0}));
  const proof=(rel='noopener',photo=true)=>()=>page('Packworks','','<a href="'+target+'" rel="'+rel+'">Website</a><p class="lede">'+description+'</p><article>'+(photo?'<img src="'+image+'">':'')+'<p>'+description+'</p></article>');
  urls.set(root+'packworks',proof());
  await api('projects',{url:target});await api('automation/settings',{...grant,enabled:true});
  const {articles}=await api('rssamp/preview',{...pr,links:[article]});
  assert.deepEqual(articles,[{image,link:article,summary:description,title,type:'image/webp'}]);
  const profile={name:'Packworks & Coffee',description,articles,publishFeed:true},item={entry,email,profile};
  const queue=(patch={},code=200)=>api('rssamp/queue',{...grant,...item,profile:{...profile,...patch}},code);
  const tick=async()=>{
    db.exec("UPDATE project_automation SET next_run=CURRENT_TIMESTAMP;UPDATE execution_plans SET updated=datetime('now','-2 hours')");
    const jobs=[];await app.scheduled({},env,{waitUntil:p=>jobs.push(p)});await Promise.all(jobs);
  };
  const posts=()=>requests.filter(r=>r.method==='POST');
  const get=url=>app.fetch(new Request(url),env);
  return {...f,get,item,posts,tick,queue,proof,read:()=>api('projects/1')};
}
{
  const {api,queue,tick,get,posts,read,requests}=await setup();
  await api('rssamp/preview',{...pr,links:['https://other.org/test/']},400);
  await api('rssamp/preview',{...pr,links:[article+'?token=secret']},400);
  await queue({description:'short'},400);await queue({publishFeed:false},400);
  await queue({articles:[]},400);await queue({name:email},400);
  assert(!requests.some(r=>r.u.startsWith(root)||r.u.includes('other.org')));
  const {task_id}=await queue();assert.equal(posts().length,0);
  await tick();await tick();
  assert.equal(posts().length,1);
  const payload=JSON.parse(posts()[0].options.body);
  assert.equal(posts()[0].u,root+'api/submit');
  assert.deepEqual(Object.keys(payload).sort(),['email','url']);assert.equal(payload.email,email);
  assert.match(payload.url,/^https:\/\/linkwork\.test\/industry-feed\/[a-f0-9-]{36}\.xml$/);
  const feed=await get(payload.url);assert.equal(feed.status,200);
  const text=await feed.text();
  assert(text.includes('coffee &amp; tea')&&text.includes(image)&&text.includes(article)&&!text.includes(email)&&!text.includes('task_id'));
  const view=await read();assert.equal(view.assets[0].attr,'follow');
  assert(!JSON.stringify(view).includes(email));
  await api('rssamp/withdraw',{...pr,task_id,confirm:true});
  assert.equal((await get(payload.url)).status,404);
}
{
  const {api,proof,tick,urls,posts,read,item}=await setup();
  urls.set(root+'packworks',proof('nofollow'));
  await api('promotion/start',{...grant,items:[item],daily:1});
  await tick();assert.equal((await read()).assets.length,0);
  urls.set(root+'packworks',proof('noopener',false));
  await tick();assert.equal((await read()).assets.length,0);
  urls.set(root+'packworks',proof());await tick();
  assert.equal((await read()).assets.length,1);assert.equal(posts().length,1);
}
{
  const {urls,tick,queue,posts}=await setup();
  await queue();urls.set(image,()=>new Response('',{status:404}));await tick();assert.equal(posts().length,0);
}
{
  const {urls,tick,queue,posts,read}=await setup();
  urls.set(root+'api/search?q=packworks.org&limit=10',result({query:'packworks.org',blogs:[{slug:'packworks'}],posts:[]}));
  urls.set(root+'api/feeds/packworks',result({slug:'packworks',siteUrl:target}));
  await queue();await tick();assert.equal(posts().length,0);assert.equal((await read()).assets.length,1);
}
console.log('RSSAmp: preview, approved feed, redaction, duplicate, rich proof, revocation and no replay passed');

{
  const {api,queue,posts,read,db,tick}=await setup();
  const {task_id}=await queue();
  await api('builtindie/queue',{...grant,entry:'https://built.indie.pit.world/'});
  const preview_id=JSON.parse((await read()).resources.find(r=>r.task_id===task_id).preview_json).preview_id;
  const run=(extra={},status=200)=>api('rssamp/run',{...grant,task_id,preview_id,...extra},status);
  await run({preview_id:'stale'},400);await run({permission:false},400);await run({target:'https://example.org/'},400);
  assert.equal(posts().length,0);
  const before=db.prepare('SELECT next_run FROM project_automation').get();
  assert.equal((await run()).state,'verified');
  assert.deepEqual(db.prepare('SELECT next_run FROM project_automation').get(),before);
  assert.equal(db.prepare("SELECT count(*) n FROM tasks WHERE state='scheduled'").get().n,1);
  await run({},400);await tick();assert.equal(posts().length,1);
}
