// Offline fixtures for the two different duplicate checks and review lifecycles.
import assert from 'node:assert/strict';
import {fixture,page} from './harness.mjs';
const target='https://atlas.example.org/',pr={project_id:1,target},grant={...pr,confirm:true,permission:true};
const base='https://listicle.fulinlabs.com/',neuron='https://neuronfeed.com/';
const list=base+'api/tools?limit=100&offset=',send=base+'api/submissions',publish=neuron+'api/submit';
const query=neuron+'search?q=Atlas%20Studio&tab=startups';
const product={name:'Atlas Studio',tagline:'Create a map of studio projects.',
  description:'Atlas Studio creates a searchable visual map of team projects and illustrations for design groups.'};
const li={entry:base+'submit',profile:{...product,category:'social-media'}};
const nf={entry:neuron+'agents/submit',profile:product,email:'editor@atlas.example.org'};
const example={slug:'different',name:'Another',url:'https://another.example.org/',page:base+'tools/different'};
const match={slug:'atlas',name:product.name,url:target,page:base+'tools/atlas'};
const proof=()=>page('Atlas','','<a href="'+target+'">Atlas</a>');
const privateData={id:'fixture-only',token:'private-receipt-fixture',badge_html:'never-use-this',url:'https://untrusted.example.org/'};
const json=(data,status=200)=>()=>Response.json(data,{status});
const tools=(tools,offset=0)=>json({limit:100,offset,tools});
const search=(hits=[],empty='No startups match "Atlas Studio".',count=hits.length)=>()=>page('Directory','',
  '<main><input name="q" value="Atlas Studio"><a href="/search?q=Atlas%20Studio&amp;tab=startups">startups '+count+'</a>'+
  (hits.length?hits.map(slug=>'<a href="/startups/'+slug+'">View</a>').join(''):'<p>'+empty+'</p>')+'</main>');
async function setup(title='AI-powered generator for design teams'){
  const f=await fixture(),{db,urls,requests,app,env,api}=f;
  urls.set(target,()=>page(title));urls.set(list+0,tools([example]));urls.set(match.page,proof);
  urls.set(send,()=>{urls.set(list+0,tools([example,match]));return Response.json(privateData,{status:201})});
  urls.set(query,search());urls.set(publish,json({message:'Thank you. Received for review.'}));
  urls.set(neuron+'api/v1/startups/atlas',json({data:{slug:'atlas',name:product.name,website:target}}));
  urls.set(neuron+'startups/atlas',proof);
  await api('projects',{url:target});await api('automation/settings',{...grant,enabled:true});
  const tick=async()=>{
    db.exec("UPDATE project_automation SET next_run=CURRENT_TIMESTAMP;UPDATE execution_plans SET updated=datetime('now','-2 hours')");
    const jobs=[];await app.scheduled({},env,{waitUntil:f=>jobs.push(f)});await Promise.all(jobs);
  };
  const posts=()=>requests.filter(r=>r.method==='POST');
  return {...f,tick,posts,data:()=>api('projects/1'),queue:(items,status=200)=>api('submissions/directories',{...grant,items},status)};
}
{
  const {api,tick,posts,data,queue,urls,requests,db}=await setup();
  assert.equal((await api('listicle/check',pr)).state,'absent');
  assert.equal((await api('neuronfeed/check',{...pr,profile:{name:product.name}})).state,'absent');
  assert.equal(posts().length,0);
  const q=await queue([li,nf]);
  const task_id=q.tasks.find(r=>r.entry===li.entry).task_id;
  const record={...pr,task_id,confirm:true};
  await api('listicle/receipt',record,400);
  await api('automation/run',grant);assert.equal(posts().length,0);
  await tick();
  assert.deepEqual(posts().map(x=>x.u),[send,publish]);
  assert.deepEqual(JSON.parse(posts()[0].options.body),{url:target,...product,categories:['social-media']});
  assert.deepEqual(JSON.parse(posts()[1].options.body),{website:target,...product,contactEmail:nf.email});
  const state=await data();
  assert.deepEqual(state.assets.map(x=>x.live_url),[match.page]);
  assert.equal(state.automation.history[0].accepted,2);
  assert.equal(state.resources.find(r=>r.url===nf.entry).task_state,'pending');
  assert(!requests.some(r=>r.u.includes('@')||r.u.includes('untrusted')||r.u.startsWith(base)&&r.u.includes('atlas.example.org')));
  const receipt=db.prepare("SELECT outcome_json FROM platform_attempts WHERE platform='listicle'").get().outcome_json;
  assert(JSON.parse(receipt).sealed.blob);
  for(const k of [privateData.token,privateData.id,privateData.badge_html,nf.email])
    assert(!JSON.stringify(state).includes(k)&&!receipt.includes(k));
  assert.deepEqual(await api('listicle/receipt',record),{platform:'Listicle',target,id:privateData.id,token:privateData.token});
  for(const bad of [{project_id:2},{task_id:task_id+1},{confirm:false},{target:example.url}])
    await api('listicle/receipt',{...record,...bad},400);
  urls.set(query,search(['atlas']));await tick();await tick();
  assert.equal((await data()).assets.length,2);assert.equal(posts().length,2);
  await queue([li],400);
}
{
  const {api,urls,posts,tick,queue,data}=await setup('Sticker downloader');
  assert(!(await data()).project.neuron_eligible);
  await api('neuronfeed/check',{...pr,profile:product},400);
  await queue([li,nf],400);
  await api('neuronfeed/queue',{...grant,...nf},400);
  assert.equal((await data()).resources.length,0);
  await queue([{...li,email:nf.email}],400);
  await queue([{...li,profile:{...li.profile,description:'Too short'}}],400);
  await queue([{...li,profile:{...li.profile,contact_email:nf.email}}],400);
  await queue([{...li,profile:{...li.profile,category:'unsupported'}}],400);
  await queue([li]);
  urls.set(list+0,tools([{...example,name:product.name}]));
  await tick();assert.equal(posts().length,0);
}
{
  // The public catalog grew beyond 1,000 entries. Match late items and
  // continue failing closed when we cannot prove that pagination ended.
  const {api,urls,posts}=await setup();
  const full=offset=>tools(Array.from({length:100},(_,i)=>{
    const slug='item-'+(offset+i);
    return {...example,slug,page:base+'tools/'+slug};
  }),offset);
  for(let offset=0;offset<1400;offset+=100)urls.set(list+offset,full(offset));
  urls.set(list+1400,tools([match],1400));
  assert.equal((await api('listicle/check',pr)).public_url,match.page);
  urls.set(list+1400,tools([example],1400));
  assert.equal((await api('listicle/check',pr)).state,'absent');
  for(let offset=1400;offset<2000;offset+=100)urls.set(list+offset,full(offset));
  await api('listicle/check',pr,400);
  assert.equal(posts().length,0);
}
{
  const {api,urls,tick,queue,posts,data}=await setup();
  for(const bad of [tools([]),tools([example],1),tools([example,example]),tools([{...match,page:privateData.url}]),
    json({tools:[example],limit:100,offset:0,total:90}),()=>new Response('',{status:302,headers:{Location:target}})])
    {urls.set(list+0,bad);await api('listicle/check',pr,400)}
  const first=Array.from({length:100},(_,i)=>({...example,slug:'sample-'+i,page:base+'tools/sample-'+i}));
  urls.set(list+0,tools(first));urls.set(list+100,tools([match],100));
  assert.equal((await api('listicle/check',pr)).public_url,match.page);
  await queue([li]);await tick();assert.equal(posts().length,0);
  assert.equal((await data()).assets[0].live_url,match.page);
}
{
  const {api,urls,tick,posts,data,queue}=await setup();
  urls.set(match.page,()=>page('Not live'));
  const grant=await queue([li]);await tick();
  assert.equal((await data()).assets.length,0);
  urls.set(match.page,proof);await tick();
  assert.equal(posts().length,1);
  assert.equal((await data()).assets.length,1);
  assert.equal((await api('listicle/receipt',{...pr,task_id:grant.tasks[0].task_id,confirm:true})).token,privateData.token);
}
{
  const {urls,tick,queue,posts,data}=await setup();
  urls.set(send,()=>{throw Error('Lost reply')});urls.set(publish,json({message:'Error: not accepted'}));
  await queue([li,nf]);await tick();await tick();
  assert.equal((await data()).assets.length,0);
  assert((await data()).resources.every(r=>JSON.parse(r.outcome_json).source==='uncertain'));
  urls.set(query,search(['atlas']));urls.set(list+0,tools([match]));await tick();
  assert.equal((await data()).assets.length,2);assert.equal(posts().length,2);
}
{
  const {api,urls,queue,tick,db,posts}=await setup();
  for(const bad of [search([],''),search([],'No startups match "Other".'),search(['atlas'],'',2),search(['../atlas'])]){
    urls.set(query,bad);await api('neuronfeed/check',{...pr,profile:product},400);
  }
  urls.set(query,search(['atlas']));
  urls.set(neuron+'api/v1/startups/atlas',json({data:{slug:'atlas',name:product.name,website:example.url}}));
  await api('neuronfeed/check',{...pr,profile:product},400);
  urls.set(query,search());
  db.prepare("INSERT INTO resources(project_id,url,name,category,fee,notes) VALUES(1,?,'NeuronFeed','directory','unknown','仅人工')").run(nf.entry);
  await queue([nf],400);
  db.prepare("UPDATE resources SET notes=(SELECT notes FROM catalog WHERE url=?) WHERE url=?").run(nf.entry,nf.entry);
  await queue([nf]);
  db.exec("UPDATE projects SET title='Icon tool',description='Design',topics='graphics'");
  await tick();assert.equal(posts().length,0);
}
{
  const {queue,posts,tick,db,urls}=await setup();
  await queue([nf]);
  urls.set(query,()=>{
    db.exec("UPDATE projects SET title='Recipe book',description='Kitchen',topics='Cooking'");
    return search()();
  });
  await tick();
  assert.equal(posts().length,0,'eligibility changed during lookup');
}
{
  const {api,queue,tick,posts,db}=await setup();
  const [{task_id}]=(await queue([li])).tasks;
  await api('submissions/cancel',{...grant,task_id});
  await tick();assert.equal(posts().length,0);
  await queue([li]);await tick();
  db.exec("UPDATE platform_attempts SET outcome_json=json_set(outcome_json,'$.sealed.blob','YQ==') WHERE platform='listicle'");
  await api('listicle/receipt',{...grant,task_id},400);
  assert.equal(posts().length,1);
}
console.log('Listicle + NeuronFeed: full lookup, eligibility races, private receipts, uncertain replies and no replay passed');
