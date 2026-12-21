import assert from 'node:assert/strict';
import {fixture,page} from './harness.mjs';
import prospects from '../data/prospects.mjs';

const {api,db,requests,urls}=await fixture();
const target='https://design.example.org/',project={project_id:1,target};
urls.set(target,()=>page('Studio'));
await api('projects',{url:target});
const list=(p=project)=>api('quality/prospects',p);
const save=(urls,status=200,extra={})=>api('quality/save-prospects',{...project,urls,confirm:true,...extra},status);
const before=requests.length;
const pool=await list();
assert.equal(pool.total,835);
assert.deepEqual(pool.items,prospects);
assert.equal(Object.keys(pool.reviews).length,52);
assert.equal(Object.values(pool.reviews).filter(r=>r.flags.includes('free')).length,14);
assert(pool.reviews['https://appagg.com/add/'].flags.includes('manual'));
for(const [key,r] of Object.entries(pool.reviews)){
  assert(prospects.some(([u])=>u===key));
  assert.equal(new URL(r.source).protocol,'https:');
  assert(r.flags.length&&r.flags.every(f=>['free','login','manual','badge','paid','wait','specific'].includes(f)));
  assert(!(r.flags.includes('free')&&r.flags.includes('paid')));
  assert.equal(r.checked,'2026-12-16');
}
const domains=new Set();
const host=u=>new URL(u).hostname.replace(/^www\./,'');
for(const r of db.prepare('SELECT url FROM catalog').all())domains.add(host(r.url));
for(const [u,n,t,k] of prospects){
  const x=new URL(u);
  assert.equal(x.protocol,'https:');
  assert.equal(x.href,u);
  assert(!/login|checkout|register|\/users?\/|password|\/admin|\/private|\/account/i.test(x.pathname));
  assert(!x.port&&!x.username&&!x.password&&!x.search&&!x.hash);
  assert(!domains.has(host(u)),u);domains.add(host(u));
  assert(pool.sources[k].startsWith('https://github.com/'));
  assert(n.length>=2&&!/[<>@]/.test(n)&&['ai','saas','launch','media','directory','design','market','community','review'].includes(t));
}
const samples=prospects.slice(0,4).map(r=>r[0]);
const [a,b,c,d]=samples;
for(const invalid of [[],[a,a],[a,target],samples,[a,'https://unexpected.example.org/']])await save(invalid,400);
await save([a],400,{confirm:false});
await save([a],400,{target:'https://other.example.org/'});
assert.equal((await api('quality/list',project)).total,0);
assert.deepEqual(await save([a,b,c]),{added:3,skipped:0});
assert.deepEqual(await save([a]),{added:0,skipped:1});
const leads=await api('quality/list',project);
assert.equal(leads.total,3);
for(const r of leads.items){
  assert.equal(r.origin,'prospect');
  assert.equal(r.state,'queued');
  assert.equal(r.source_url,pool.sources[prospects.find(x=>x[0]===r.url)[3]]);
}
db.prepare('UPDATE channel_leads SET dismissed=1 WHERE url=?').run(a);
db.prepare("INSERT INTO channel_checks(url,paused) VALUES(?,1)").run(d);
assert.equal((await list()).items.length,pool.total-4);
assert.equal((await save([a,d])).added,0);
assert.equal(db.prepare('SELECT count(*) n FROM tasks').get().n,0);
assert.equal(db.prepare('SELECT count(*) n FROM catalog').get().n,200);
assert.equal(requests.length,before);
const other='https://second.example.org/';
urls.set(other,()=>page('Second'));await api('projects',{url:other});
const scoped=await list({project_id:2,target:other});
assert.equal(scoped.items.length,pool.total-1);
assert(scoped.items.some(x=>x[0]===a));
const reviewed='https://www.toools.design/suggest-a-tool';
assert.equal((await save([reviewed])).added,1);
assert.deepEqual((await api('quality/list',{...project,query:'toools.design'})).items[0].review,pool.reviews[reviewed]);
console.log('Unverified prospects: validated sources, scoped selection, deduplication, no automatic visits or submissions');
