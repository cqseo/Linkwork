import {fixture,page} from './harness.mjs';
import assert from 'node:assert/strict';

const {api,app,db,urls,env,requests}=await fixture();
const target='https://owner.example.org/',other='https://notowner.example.org/';
const p={project_id:1,target,permission:true,confirm:true};
for(const url of [target,other,'https://shop.owner.example.org/']){
  urls.set(url,()=>page('Packaging factory','Custom flexible packaging manufacturer'));
  await api('projects',{url});
}
// An approved delivery from before a mode change must never be executed.
const entry='https://nothumansearch.ai/';
urls.set(entry,()=>page('Submit your site'));
urls.set(entry+'site/owner.example.org',()=>new Response('',{status:404}));
await api('import',{...p,items:[{name:'NHS',url:entry,category:'directory',fee:'free'}]});
const task={...p,id:1,entry,...await api('recommendations/task',{...p,id:1,entry})};
const {preview_id}=await api('platform/preview',{...task,transport:'api'});
await api('automation/settings',{...p,enabled:true});
await api('submissions/queue',{...task,preview_id});
db.exec("INSERT INTO channel_schedule(project_id,enabled,topic) VALUES(1,1,'bags')");
env.RESEARCH_ONLY_DOMAINS='test.example.net, WWW.Owner.Example.org';
requests.length=0;
for(const i of [1,2,3])assert.equal((await api('projects/'+i)).project.research_only,i!==2);
for(const op of ['platform/submit','platform/preview','execute-one','execution-preview','form/suggest','browser-inspect',
  'automation/settings','automation/run','submissions/queue','submissions/directories','curlship/queue','github/quicklist',
  'github/robodebut','github/receipt','recommendations/task','tasks/batch','quality/daily','exchanges/wordpress',
  'analyze-ai','exchanges/discover','competitors/start','recommendations','discover','draft']){
  const result=await api(op,{...task,preview_id,target:other,research_only:false,op:'publish',enabled:true,
    online:true,ai:true,use_ai:true,cost_confirm:true},400);
  assert.match(result.error,/仅供研究/,op);
}
assert.match((await api('tasks',{id:1,project_id:2},400)).error,/仅供研究/);
const work=[];
await app.scheduled({},env,{waitUntil:x=>work.push(x)});
await Promise.all(work);
assert.equal(db.prepare('SELECT enabled FROM channel_schedule').get().enabled,0);
assert.equal((await api('projects/1')).automation.enabled,false);
assert.equal(db.prepare('SELECT state FROM tasks WHERE id=1').get().state,'ready');
assert.equal(db.prepare('SELECT count(*) n FROM platform_attempts').get().n,0);
assert.equal(requests.length,0);
await api('automation/settings',{project_id:2,target:other,confirm:true,enabled:true});
assert.equal((await api('projects/2')).automation.enabled,true);

const list=()=>api('industry/list',p);
const find=plan=>plan.rows.find(r=>r.host==='dailycoffeenews.com');
const a='https://dailycoffeenews.com/article',b='https://www.dailycoffeenews.com/item';
const peers=['peer.test.org','another.test.org'];
urls.set(a,()=>page('Coffee','','<a href="https://peer.test.org/">Supplier</a>'));
urls.set(b,()=>page('Bags','','<a href="https://another.test.org/">Brand</a>'));
const {run_id}=await api('competitors/start',{...p,peers,sources:[a,b]});
const queued=await list();
assert.deepEqual(queued.research,{pages:2,hosts:1,pending:2,found:0,
  details:[{host:'dailycoffeenews.com',pending:2,found:0,peers:[]}]});
assert.equal(find(queued).review,'pending');
assert.equal(requests.length,0);
await api('competitors/next',{...p,run_id});
const found=await list(),row=find(found);
assert.equal(found.research.found,2);
assert.equal(row.review,'peer');
assert.equal(row.research.peers.length,2);
assert.equal(row.assessment.eligible,2);
assert.equal(row.assessment.peerCount,2);
assert.deepEqual(row.assessment.rels,['follow']);
assert.equal(row.assessment.score,find(queued).assessment.score+24);
db.prepare("UPDATE competitor_pages SET evidence=json_set(evidence,'$.robots','nofollow') WHERE source_url=?").run(a);
assert((await list()).rows.find(r=>r.host===row.host).assessment.rels.includes('nofollow'));
db.prepare("UPDATE competitor_pages SET evidence=json_set(evidence,'$.robots','noindex') WHERE source_url=?").run(a);
assert.equal(find(await list()).assessment.eligible,1);
assert.equal(row.live,false);
assert.deepEqual(requests.map(r=>r.method),['GET','GET']);
assert.equal((await api('industry/list',{project_id:2,target:other})).research.pages,0);
db.prepare("INSERT OR REPLACE INTO channel_checks(url,state,paused) VALUES(?,'good',1)").run(row.entry);
assert.equal(find(await list()).review,'hold');
assert.equal(find(await list()).assessment.score,null);
await api('competitors/start',{...p,peers,sources:[b]});
assert.equal(find(await list()).research.sources.length,0);
assert.equal(db.prepare('SELECT count(*) n FROM assets').get().n,0);
console.log('Research mode: pre-approved cron, publishing, mail, paid actions blocked; isolated peer signals and quality holds passed');
