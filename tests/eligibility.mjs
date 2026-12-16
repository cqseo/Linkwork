// No HTTP traffic leaves these fixtures. Only confirmed project scopes may write.
import assert from 'node:assert/strict';
import {fixture,page} from './harness.mjs';
const host='social.example.org',target='https://'+host+'/';
const dev='https://develif.com/',feed='https://seventhfeed.com/';
const query=dev+'browse?q='+host,detail=dev+'s/social-studio',send=dev+'api/submit';
const lookup=feed+'api/v1/tools/'+host,publish=feed+'api/v1/submissions',toolPage=feed+'tools/'+host;
const devItem={entry:dev,email:'maker@social.example.org',profile:{
  name:'Social Studio',category:'Social & Community',description:'Schedule social media posts with an editorial calendar.'}};
const feedItem={entry:feed+'submit'};
const params={target,project_id:1,permission:true,confirm:true};
const reply=(data,status=200)=>()=>Response.json(data,{status});
const empty='<div class="q-empty"><p>No sites listed yet.</p></div>';
const hit='<a href="/s/social-studio"><b>Social Studio</b> '+host+'</a>';
const browse=(body=empty,q=host)=>()=>page('Browse','','<input name="q" value="'+q+'">'+body);
const proof=()=>page('Social Studio','','<a href="'+target+'">Open product</a>');
const record={domain:host,url:target,name:'Social Studio'};
async function setup(title='Social media scheduling software'){
  const f=await fixture(),{api,db,urls,requests,app,env}=f;
  urls.set(target,()=>page(title));urls.set(query,browse());urls.set(detail,proof);
  urls.set(send,()=>{urls.set(query,browse(hit));return Response.json({ok:true,url:'https://other.example.org/wrong',private:'do-not-store'})});
  urls.set(lookup,reply({error:'not_found'},404));
  urls.set(publish,reply({status:'queued'},202));urls.set(toolPage,proof);
  await api('projects',{url:target});await api('automation/settings',{...params,enabled:true});
  const tick=async()=>{
    db.exec("UPDATE project_automation SET next_run=CURRENT_TIMESTAMP;UPDATE execution_plans SET updated=datetime('now','-2 hours')");
    const jobs=[];await app.scheduled({},env,{waitUntil:f=>jobs.push(f)});await Promise.all(jobs);
  };
  const data=()=>api('projects/1');
  const queue=(items,status=200)=>api('submissions/directories',{...params,items},status);
  const posts=()=>requests.filter(r=>r.method==='POST');
  return {...f,data,tick,posts,queue};
}
{
  const {api,data,posts,requests,queue,tick,urls}=await setup();
  assert((await data()).project.seventh_eligible);
  assert.equal((await api('develif/check',{project_id:1,target})).state,'absent');
  assert.equal((await api('seventhfeed/check',{project_id:1,target})).state,'absent');
  await queue([devItem,feedItem]);await api('automation/run',params);
  assert.equal(posts().length,0);
  await tick();
  assert.deepEqual(posts().map(x=>x.u),[send,publish]);
  assert.deepEqual(JSON.parse(posts()[0].options.body),{url:target,...devItem.profile,email:devItem.email,locale:'en'});
  assert.deepEqual(JSON.parse(posts()[1].options.body),{url:target});
  const after=await data();
  assert(!JSON.stringify(after).includes(devItem.email)&&!JSON.stringify(after).includes('do-not-store'));
  assert.deepEqual(after.assets.map(a=>a.live_url),[detail]);
  assert.equal(after.automation.history[0].accepted,2);
  assert.equal(after.automation.history[0].verified,1);
  urls.set(lookup,reply({tool:record}));
  urls.set(toolPage,()=>page('Published','','<a href="/go/'+host+'">redirect</a>'));
  await tick();assert.equal((await data()).assets.length,1);
  urls.set(toolPage,proof);await tick();await tick();
  assert.equal((await data()).assets.length,2);assert.equal(posts().length,2);
  assert(!requests.some(r=>r.u.includes('@')||r.u.includes('other.example.org')));
}
{
  const {api,queue,requests,data,db}=await setup('Sticker and GIF downloader');
  assert(!(await data()).project.seventh_eligible);
  await api('seventhfeed/check',{project_id:1,target},400);
  await queue([devItem,feedItem],400);
  assert.equal(db.prepare('SELECT count(*) n FROM tasks').get().n,0);assert.equal(requests.length,1);
}
{
  const {queue,tick,db,posts,requests}=await setup();
  await queue([feedItem]);db.exec("UPDATE projects SET title='Sticker downloader',topics=''");
  await tick();assert.equal(posts().length,0);assert(!requests.some(x=>x.u===lookup));
}
{
  const {api,queue,db}=await setup();
  for(const bad of [{...feedItem,email:devItem.email},{...feedItem,profile:{}},{...devItem,email:''},
    {...devItem,price:1},...['中文简介不可使用。'.repeat(4),'x'.repeat(501),'Email me here: test@example.org'].map(description=>
      ({...devItem,profile:{...devItem.profile,description}})),
    {...devItem,profile:{...devItem.profile,contact:'not allowed'}},{...devItem,profile:{...devItem.profile,category:'custom'}}])await queue([bad],400);
  await api('develif/queue',{...params,...devItem,permission:false},400);
  assert.equal(db.prepare('SELECT count(*) n FROM tasks').get().n,0);
}
{
  const {urls,queue,posts,tick,data}=await setup();
  urls.set(query,browse(hit));urls.set(lookup,reply(record));
  await queue([devItem,feedItem]);await tick();
  assert.equal(posts().length,0);assert.equal((await data()).assets.length,2);
  assert.equal((await data()).automation.history[0].existing,2);
}
for(const result of [browse(''),browse(empty,'other.example.org'),browse(hit+empty),browse(hit+'<a href="/s/extra">extra</a>'),
  browse('<a href="https://other.example.org/s/bad">bad</a>'),()=>Response.redirect('https://other.example.org/',302)]){
  const {urls,queue,posts,tick,requests}=await setup();
  urls.set(query,result);await queue([devItem]);await tick();
  assert.equal(posts().length,0);assert(!requests.some(x=>x.u.includes('other.example.org')));
}
for(const r of [reply({},404),reply({error:'denied'},404),reply({},429),reply({...record,domain:'other.example.org'}),
  reply({...record,url:target+'new'})]){
  const {urls,queue,posts,tick}=await setup();
  urls.set(lookup,r);await queue([feedItem]);await tick();assert.equal(posts().length,0);
}
{
  const {urls,queue,tick,posts,data}=await setup();
  urls.set(query,browse(hit));urls.set(detail,()=>page('Other site','','<a href="'+target+'other">other</a>'));
  await queue([devItem]);await tick();assert.equal(posts().length,0);assert.equal((await data()).assets.length,0);
}
for(const r of [reply({},409),()=>{throw Error('response lost')},reply({ok:true,url:'https://other.example.org/'})]){
  const {urls,queue,tick,posts,data}=await setup();
  urls.set(send,r);urls.set(publish,reply({status:'already_queued'}));
  await queue([devItem,feedItem]);await tick();
  assert.equal((await data()).assets.length,0);assert.equal((await data()).automation.history[0].accepted,0);
  urls.set(query,browse(hit));urls.set(lookup,reply(record));await tick();await tick();
  assert.equal((await data()).assets.length,2);assert.equal(posts().length,2);
}
console.log('DevElif and Seventh Feed: eligibility, public evidence, same-host results, one-use grants and uncertain responses passed');
