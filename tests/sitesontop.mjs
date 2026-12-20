import assert from 'node:assert/strict';
import {fixture,page} from './harness.mjs';
const target='https://packworks.org/',domain='packworks.org',base='https://sitesontop.com/';
const entry=base+'en/rules/',search=base+'api/v1/sites/'+domain,submit=base+'api/v1/submissions';
const response={status:'listed',domain,url:base+'en/sites/'+domain+'/',created:true};
const grant={project_id:1,target,confirm:true,permission:true};
const reply=(data,status=200)=>()=>Response.json(data,{status});
async function setup(){
  const f=await fixture(),{urls,api,requests}=f;
  urls.set(target,()=>page('Packaging manufacturer'));
  urls.set(search,reply({error:'not_found',next:'submit'},404));
  urls.set(submit,reply(response,201));
  urls.set(response.url,()=>page('Pouches','','<a href="'+target+'" rel="noopener">Official</a>'));
  await api('projects',{url:target});await api('automation/settings',{...grant,enabled:true});
  const queue=async()=>{
    const {task_id}=await api('sitesontop/queue',{...grant,entry});
    const row=(await api('projects/1')).resources.find(r=>r.task_id===task_id);
    return {...grant,task_id,preview_id:JSON.parse(row.preview_json).preview_id};
  };
  return {...f,queue,posts:()=>requests.filter(r=>r.method==='POST')};
}
{
  const {api,queue,posts,urls}=await setup();
  await api('sitesontop/queue',{...grant,entry,email:'private@packworks.org'},400);
  const job=await queue();assert.equal(posts().length,0);
  for(const key of ['rssamp','promoteindex'])await api(key+'/run',job,400);
  assert.equal((await api('sitesontop/run',job)).state,'verified');
  await api('sitesontop/run',job,400);
  assert.equal(posts().length,1);assert.equal(posts()[0].u,submit);
  assert.deepEqual(JSON.parse(posts()[0].options.body),{domain});
  assert.equal((await api('projects/1')).assets[0].attr,'follow');
}
for(const [data,status,expected] of [[{error:'disabled'},404,'skipped'],[{},404,'skipped'],[{},429,'skipped'],[{...response,url:'https://other.org/'},200,'skipped'],[response,200,'verified']]){
  const {api,queue,posts,urls}=await setup();
  urls.set(search,reply(data,status));
  assert.equal((await api('sitesontop/run',await queue())).state,expected);
  assert.equal(posts().length,0);
}
{
  const {api,queue,posts,urls}=await setup();
  urls.set(response.url,()=>page('Missing outbound'));
  assert.equal((await api('sitesontop/run',await queue())).state,'pending');
  assert.equal(posts().length,1);assert.equal((await api('projects/1')).assets.length,0);
}
console.log('Sites on Top: domain only, provider isolation, lookup gates, no replay, outbound proof passed');
