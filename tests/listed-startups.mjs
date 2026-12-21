import assert from 'node:assert/strict';
import {fixture,page} from './harness.mjs';

const target='https://studio.example.org/',base='https://listedstartups.com/';
const entry=base+'docs/agents',endpoint=base+'api/listings';
const profile={name:'Studio Kit',category:'Image Tools',slug:'studio-kit',tagline:'Draw a sticker',
  description:'Create illustrations in your browser and save a PNG.'};
const listing={listing_type:'product',name:profile.name,slug:profile.slug,url:target,profile_url:'/products/studio-kit'};
const publicUrl=base+'products/studio-kit';
const query=q=>endpoint+'?listing_type=product&view=compact&limit=20&q='+encodeURIComponent(q);
const searches=['studio.example.org',profile.name,profile.slug].map(query);
const params={target,project_id:1,confirm:true,permission:true,entry,profile};
const reply=(x,status=200)=>()=>Response.json(x,{status});
const results=(...items)=>reply({count:items.length,total_count:items.length,has_more:false,listings:items});
const proof=()=>page('Studio Kit','','<a rel="nofollow" href="'+target+'">Try Studio Kit</a>');
async function setup(){
  const f=await fixture(),{api,urls,db,requests,app,env}=f;
  urls.set(target,()=>page('Studio Kit'));
  for(const q of searches)urls.set(q,results());
  urls.set(endpoint,reply({status:'published',listing,profile_url:publicUrl,request_id:'private-receipt',yaml:'private-yaml'},201));
  urls.set(publicUrl,proof);
  await api('projects',{url:target});
  await api('automation/settings',{target,project_id:1,confirm:true,enabled:true});
  const queue=()=>api('listedstartups/queue',params);
  const data=()=>api('projects/1');
  const tick=async()=>{
    db.exec("UPDATE project_automation SET next_run=CURRENT_TIMESTAMP; UPDATE execution_plans SET updated=datetime('now','-2 hours')");
    const jobs=[];await app.scheduled({},env,{waitUntil:p=>jobs.push(p)});await Promise.all(jobs);
  };
  const posts=()=>requests.filter(r=>r.method==='POST');
  return {...f,queue,data,posts,tick};
}
{
  const {api,requests,db,queue,tick,posts,data}=await setup();
  for(const extra of [{permission:false},{confirm:false},{email:'test@example.org'},{entry:base},
    ...[{slug:'../other'},{slug:'two--words'},{slug:'a'.repeat(81)},{description:'x'.repeat(4001)},
      {category:'Invented'},{company:'invented'},{tagline:'<b>Unsafe</b>'}].map(x=>({profile:{...profile,...x}}))])
    await api('listedstartups/queue',{...params,...extra},400);
  assert.equal((await api('listedstartups/check',{project_id:1,target,profile:{name:profile.name,slug:profile.slug}})).state,'absent');
  assert.deepEqual(requests.slice(-3).map(r=>r.u),searches);
  await api('catalog/add',{project_id:1,urls:[entry]});
  assert.equal((await data()).resources.find(x=>x.url===entry).fee,'free');
  db.prepare("UPDATE resources SET fee='paid' WHERE url=?").run(entry);
  await api('listedstartups/queue',params,400);
  db.prepare("UPDATE resources SET fee='unknown' WHERE url=?").run(entry);
  await queue();
  await api('automation/run',{target,project_id:1,confirm:true});
  assert.equal(posts().length,0);
  await tick();await tick();
  assert.deepEqual(posts().map(r=>r.u),[endpoint]);
  const {name,slug,tagline,description,category}=profile;
  assert.deepEqual(JSON.parse(posts()[0].options.body),{
    listing:{listing_type:'product',name,slug,tagline,description,url:target,categories:[category],type_data:{}},
    attribution:{agent_name:'Linkwork'}
  });
  const output=await data();
  assert.equal(output.assets[0].live_url,publicUrl);
  assert(!JSON.stringify(output).includes('private-'));
}
{
  const {urls,queue,tick,data,posts}=await setup();
  urls.set(searches[1],results(listing));
  await queue();await tick();
  assert.equal(posts().length,0);assert.equal((await data()).assets[0].live_url,publicUrl);
}
for(const bad of [results({...listing,url:'https://other.example.org/'}),
  results({...listing,profile_url:'https://other.example.org/products/studio-kit'}),
  reply({count:0,total_count:1,has_more:true,listings:[]}),reply({listings:[]}),reply({},429)]){
  const {urls,queue,tick,posts,data}=await setup();
  urls.set(searches[2],bad);
  await queue();await tick();assert.equal(posts().length,0);assert.equal((await data()).assets.length,0);
}
for(const response of [reply({},409),()=>{throw Error('lost')},
  reply({status:'published',listing,profile_url:'https://other.example.org/products/studio-kit'},201)]){
  const {urls,queue,tick,posts,data,requests}=await setup();
  urls.set(endpoint,response);
  await queue();await tick();assert.equal((await data()).assets.length,0);
  urls.set(searches[0],results(listing));await tick();
  assert.equal((await data()).assets[0].live_url,publicUrl);
  assert.equal(posts().length,1);assert(!requests.some(r=>r.u.includes('other.example.org')));
}
{
  const {urls,queue,tick,data,posts}=await setup();
  urls.set(publicUrl,()=>page('Published without link'));
  await queue();await tick();
  assert.equal((await data()).assets.length,0);
  urls.set(publicUrl,proof);await tick();
  assert.equal((await data()).assets.length,1);assert.equal(posts().length,1);
}
console.log('Listed Startups: exact opt-in, read-only duplicate checks, legacy guide, uncertain receipt and direct link evidence');
{
  const {api,tick,posts}=await setup();
  const logo=target+'icon.png';
  await api('listedstartups/queue',{...params,profile:{...profile,category:'Flexible Packaging',logo}});
  await tick();
  const data=JSON.parse(posts()[0].options.body).listing;
  assert.equal(data.logo,logo);
  assert.deepEqual(data.categories,['Flexible Packaging']);
}
