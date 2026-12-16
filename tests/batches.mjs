import {fixture,page} from './harness.mjs';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';

execFileSync(process.execPath,['scripts/directory-migration.mjs','--check']);
const seed=JSON.parse(readFileSync('data/catalog-seed-007.json','utf8'));
assert.equal(seed.length,70);
const target='https://owner.example.org/',email='info@owner.example.org';
const a={entry:'https://built.indie.pit.world/'};
const b={entry:'https://makeroo.app/',email,profile:{name:'贴图 "Demo"',category:'social',tagline:'Make stickers!',
  description:"Make and share a friend's sticker in a browser.",pricing:'free',platform:'web'}};
const c={entry:'https://curlship.com/',email};
const args={project_id:1,target,confirm:true,permission:true};
const route='submissions/directories';

async function setup(){
  const f=await fixture();
  f.urls.set(target,()=>page('Studio'));
  await f.api('projects',{url:target});
  const group=(items,overrides={},status=200)=>f.api(route,{...args,items,...overrides},status);
  const on=()=>f.api('automation/settings',{...args,enabled:true});
  const data=()=>f.api('projects/1');
  const count=t=>f.db.prepare('SELECT COUNT(*) n FROM '+t).get().n;
  return {...f,group,on,data,count};
}
{
  const {api,urls,count}=await setup();
  const url='https://social.example.org/';
  urls.set(url,()=>page('Stickers for Social Media','A free online tool for stickers and GIFs.'));
  const pr=await api('projects',{url});
  await api('recommendations',{project_id:pr.id});
  const project=await api('projects/'+pr.id);
  assert.match(project.report.profile.industry,/社交与创作工具/);
  for(const {entry} of [a,b,c]){
    const row=project.resources.find(r=>r.url===entry);
    assert.equal(row.submission_route,'manual'); // no generic form or immediate API
    assert.equal(row.entry_verified,0);
  }
  assert.equal(count('tasks'),0);
}
{
  const {db,group,on,data,count,requests}=await setup();
  const tags=count('catalog_tags');
  db.prepare("UPDATE catalog SET name='Local name' WHERE url=?").run(b.entry);
  db.exec(readFileSync('migrations/0015_directory_catalog.sql','utf8'));
  assert.equal(count('catalog'),150);
  assert.equal(count('channel_checks'),150);
  assert.equal(count('catalog_tags'),tags);
  assert.equal(db.prepare('SELECT name FROM catalog WHERE url=?').get(b.entry).name,'Local name');
  await group([a,b],{},400);
  await on();
  for(const patch of [{confirm:false},{permission:1},{project_id:2},{target:'https://other.example.org/'},{email}]){
    await group([a,b],patch,400);
  }
  for(const invalid of [[],null,[a,b,c,a],[a,a],[a,{entry:seed[4].url}],[b,{...a,email}],[a,{...b,email:''}],
    [c,{...b,profile:{...b.profile,pricing:'paid'}}],[b,{...c,profile:b.profile}]]){
    await group(invalid,{},400);
  }
  db.prepare('UPDATE channel_checks SET paused=1 WHERE url=?').run(b.entry);
  assert.deepEqual((await data()).project.held_directories,[b.entry]);
  await group([a,b],{},400);
  assert.equal(count('resources'),0);
  assert.equal(count('tasks'),0);
  assert.equal(count('execution_plans'),0);
  assert.equal(requests.length,1);
}
{
  const {api,db,group,on,count,data,requests}=await setup();
  await on();
  const old=await api('curlship/queue',{...args,...c});
  const existing=()=>db.prepare('SELECT outcome_json FROM execution_plans WHERE task_id=?').get(old.task_id).outcome_json;
  const grant=existing();
  await group([a,c],{},400);
  await group([a,b,c],{},400);
  assert.equal(existing(),grant);
  assert.equal(count('resources'),1);
  db.prepare("INSERT INTO resources(project_id,url,category,fee,name,entry_verified) VALUES(1,?,'directory','free','Local',0)").run(b.entry);
  const results=await Promise.allSettled([group([a,b]),group([a,b])]);
  assert.equal(results.filter(x=>x.status==='fulfilled').length,1);
  assert.match(results.find(x=>x.status==='rejected').reason.message,/本次没有排队/);
  assert.equal(count('tasks'),3);
  const snapshot=await data();
  assert.equal(snapshot.resources.filter(r=>r.task_state==='scheduled').length,3);
  assert.equal(snapshot.resources.find(r=>r.url===b.entry).name,'Local');
  assert(!JSON.stringify(snapshot).includes(email));
  const plans=db.prepare('SELECT e.*,r.url FROM execution_plans e JOIN tasks t ON e.task_id=t.id JOIN resources r ON r.id=t.resource_id').all();
  for(const row of plans){
    const draft=JSON.parse(row.draft_json);
    assert.equal(draft.website,target);
    assert.equal(draft.email,row.url===a.entry?undefined:email);
    if(row.url===b.entry)assert.deepEqual(draft.profile,b.profile);
    assert.equal(row.outcome_json,JSON.stringify({mode:'scheduled_once',project:1,task:row.task_id,target,
      entry:row.url,route:JSON.parse(row.recipe_json).adapter.replace('-free',''),draft:row.draft_json,
      recipe:row.recipe_json,preview:row.preview_json}));
  }
  await api('submissions/cancel',{...args,task_id:plans.find(row=>row.url===b.entry).task_id});
  assert.equal(existing(),grant);
  assert.equal((await data()).resources.filter(r=>r.task_state==='scheduled').length,2);
  await api('automation/run',args);
  assert(!requests.some(x=>x.method==='POST'));
  assert.equal(existing(),grant);
}
{
  const {api,db,data,on,group,env,app,requests,urls}=await setup();
  await on();
  const oldSummary={checked:3,added:1,rechecked:2,submissions:[{task_id:9,state:'skipped'}],
    audit:[{source:'https://source.example.org/',state:'verified'}],errors:['old error']};
  db.prepare("UPDATE project_automation SET last_run='2026-12-10 00:00:00',last_trigger='manual',summary=?").run(JSON.stringify(oldSummary));
  await group([a,c]);
  db.prepare('UPDATE channel_checks SET paused=1 WHERE url=?').run(c.entry);
  urls.set(a.entry+'api/v1/search?q=owner.example.org&limit=5&facets=0',()=>Response.json({query:{q:'owner.example.org'},total:1,
    products:[{url:target,slug:'studio'}]}));
  urls.set(a.entry+'p/studio',()=>page('Studio','','<a href="'+target+'">Studio</a>'));
  db.exec("UPDATE project_automation SET next_run=CURRENT_TIMESTAMP");
  const jobs=[];
  await app.scheduled({},env,{waitUntil:job=>jobs.push(job)});await Promise.all(jobs);
  const {automation}=await data();
  assert.equal(automation.history.length,2);
  assert.equal(automation.history[0].trigger,'scheduled');
  assert.equal(automation.history[0].processed,2);
  assert.equal(automation.history[0].verified,1);
  assert.equal(automation.history[0].skipped,1);
  assert.deepEqual(automation.history[1],{at:'2026-12-10 00:00:00',trigger:'manual',checked:3,added:1,rechecked:2,processed:1,
    skipped:1,verified:1,attention:1});
  assert(!JSON.stringify(automation.history).includes('source.example.org'));
  assert(!JSON.stringify(automation.history).includes('old error'));
  assert(!requests.some(x=>x.method==='POST'));
  for(let i=0;i<13;i++)await api('automation/run',args);
  const result=(await data()).automation;
  assert.equal(result.history.length,12);
  assert.ok(result.history.every(x=>x.trigger==='manual'&&x.processed===0));
  assert(!('history' in result.summary));
  const other='https://other.example.org/';
  urls.set(other,()=>page('Other'));
  await api('projects',{url:other});
  assert.deepEqual((await api('projects/2')).automation.history,[]);
}
console.log('Directory batches, migration replay, stale and competing grants, verification-only runs and bounded project history passed');
