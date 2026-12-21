import assert from 'node:assert/strict';
import {fixture,page} from './harness.mjs';

const {api,db,urls,requests}=await fixture();
async function project(host){
  const url='https://'+host+'/';
  urls.set(url,()=>page('Supplier'));
  return (await api('projects',{url})).id;
}
const a=await project('a.example.org'),b=await project('b.example.org');
const call=(project_id,path,params={},status)=>api('quality/'+path,{project_id,...params},status);
const list=(args={})=>call(a,'list',args);
const shared='https://a.example.net/submit';
const lead=(project,url,name='Industry directory',category='directory')=>{
  db.prepare("INSERT INTO channel_leads(project_id,url,name,category,origin,source_url) VALUES(?,?,?,?,'competitor',?)")
    .run(project,url,name,category,'https://source.example.net/proof');
};
lead(a,shared);lead(b,shared);
urls.set(shared,()=>page('Get listed'));
await call(a,'dismiss',{url:shared,dismissed:true});
await call(b,'check',{url:shared});
await call(b,'approve',{url:shared,tags:['supplier'],confirm:true});
const ignored=await list({filter:'ignored'});
assert.equal(ignored.matched,1);
assert.equal(ignored.items[0].in_catalog,1);
assert.equal(ignored.items[0].can_review,0);
assert.equal(ignored.due,0);
const catalogItem=async pid=>(await api('catalog/list?project_id='+pid)).items.find(r=>r.url===shared);
assert.equal((await catalogItem(a)).quality.dismissed,1);
assert.equal((await catalogItem(b)).quality.dismissed,0);
await api('catalog/add',{project_id:a,urls:[shared]},400);
await call(a,'dismiss',{url:shared,dismissed:false});
assert.equal((await list({filter:'ignored'})).matched,0);
assert.equal((await list()).total,0);
assert.equal((await catalogItem(a)).quality.dismissed,0);
assert.equal((await api('catalog/add',{project_id:a,urls:[shared]})).added,1);
await call(a,'dismiss',{url:shared,dismissed:true},400);
console.log('Project dismissal survives catalog promotion and can be restored independently');

const u=i=>'https://lead'+String(i).padStart(2,'0')+'.example.net/apply';
for(let i=1;i<=23;i++)lead(a,u(i),i===3?'行业媒体 50%':'Workshop '+i,i===3?'guest':'directory');
lead(b,u(24));
const queued=await list({filter:'queued',category:'directory',query:'WORKSHOP'});
assert.equal(queued.total,23);assert.equal(queued.matched,22);
assert.equal(queued.items.length,20);
const second=await list({filter:'queued',category:'directory',query:'workshop',offset:20});
assert.deepEqual(second.items.map(x=>x.url),[u(22),u(23)]);
assert.equal((await list({query:'媒体 50%'})).matched,1);
assert.equal((await list({query:'%'})).matched,1);
assert.equal((await list({query:'EXAMPLE.NET',category:'guest'})).matched,1);
assert.equal((await list({query:"' OR 1=1 --"})).matched,0);
assert.equal((await list({filter:'ready'})).matched,0);
await call(a,'check',{filter:'ignored'},400);
for(const i of [1,2,3,4,5,6,7,8,9,24]){
  urls.set(u(i),()=>i===1?page('Submit your business','','<form></form>'):
    i===3?page('Write for us'):i===4?new Response('',{status:404}):
    i===5?new Response('',{status:503}):page('Business directory'));
  await call(i===24?b:a,'check',{url:u(i)});
}
const scored=await list({filter:'ready',order:'score'});
assert.equal(scored.matched,7);
assert.deepEqual(scored.items.slice(0,3).map(r=>r.score),[75,65,35]);
await call(a,'dismiss',{url:u(6),dismissed:true});
await call(a,'pause',{url:u(7),paused:true});
db.prepare("UPDATE channel_checks SET due=CURRENT_TIMESTAMP WHERE url=?").run(u(8));
db.prepare("UPDATE channel_checks SET lease=datetime('now','+2 minutes') WHERE url=?").run(u(9));
assert.equal((await list({filter:'ready'})).matched,3);
assert.equal((await list({filter:'ignored'})).due,0);
assert.equal((await list({filter:'review'})).matched,3);
const before=requests.length;
const add=(items,params={},status=200)=>call(a,'add',{urls:items,confirm:true,...params},status);
await add([],{},400);
await add(Array(21).fill(u(1)),{},400);
await add([u(1)],{scope:'catalog'},400);
await add([u(1)],{confirm:false},400);
await add(['https://a.example.org/'],{},400);
await add([u(1)+'?key=private'],{},400);
await call(b,'dismiss',{url:u(1),dismissed:true},400);
const results=await Promise.all([add([u(1),u(1)]),add([u(1)])]);
assert.equal(results[0].added+results[1].added,1);
assert.equal(results[0].requested,1);
const row=()=>db.prepare('SELECT * FROM resources WHERE project_id=? AND url=?').get(a,u(1));
assert.equal(row().entry_verified,0);
assert.equal(row().fee,'unknown');
assert.equal(row().attr,'unknown');
assert.match(row().notes,/source\.example\.net\/proof/);
db.prepare("UPDATE resources SET notes='personal edits' WHERE id=?").run(row().id);
const batch=await add([1,2,3,4,5,6,7,8,9,10,24].map(u).concat(shared),{name:'wrong name',fee:'free',entry_verified:1});
assert.deepEqual(batch,{requested:12,added:2,skipped:10});
assert.equal(row().notes,'personal edits');
const saved=await list({filter:'saved'});
assert.equal(saved.matched,3);
assert.deepEqual(saved.items.map(r=>r.url).sort(),[u(1),u(2),u(3)]);
assert.equal(saved.items.find(r=>r.url===u(3)).name,'行业媒体 50%');
assert.equal((await list({filter:'ready'})).matched,0);
assert.equal((await call(b,'list',{filter:'ready'})).matched,1);
assert.equal((await api('projects/'+b)).resources.length,0);
assert.equal(db.prepare('SELECT COUNT(*) n FROM tasks').get().n,0);
assert.equal(db.prepare('SELECT COUNT(*) n FROM catalog').get().n,201);
assert.equal(requests.length,before);
console.log('Filtered review pages, score sorting, scoped batch saves, duplicates and stale checks passed');
