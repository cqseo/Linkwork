import { fixture, page } from './harness.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

execFileSync(process.execPath,['scripts/seed-migration.mjs','--check']);
const {api,db,env,requests,urls}=await fixture();
const one=(q,...args)=>db.prepare(q).get(...args);
const count=table=>one('SELECT count(*) n FROM '+table).n;
const target='https://supplier.example.org/',soft='https://app.example.org/';
urls.set(target,()=>page('Indoor Playground Equipment Manufacturer','Outdoor Playground and Trampoline Park'));
urls.set(soft,()=>page('Online Tool','Software for bookkeepers'));
const play=await api('projects',{url:target}),app=await api('projects',{url:soft});
const playId={project_id:play.id},appId={project_id:app.id};
const setup=(p,r)=>({...p,id:r.id,entry:r.url,target:p.project_id===play.id?target:soft,confirm:true,permission:true});
assert.equal(count('catalog'),26);
db.exec("UPDATE catalog SET name='Local edit' WHERE name='Apple Business'");
db.exec(readFileSync('migrations/0008_recommendations.sql','utf8'));
assert.equal(count('catalog'),26);
assert.equal(one("SELECT count(*) n FROM catalog WHERE name='Local edit'").n,1);
assert.equal(count('resources'),0);
await api('recommendations',{...playId,online:true},400);
await api('recommendations',{...playId,use_ai:true},400);
assert.equal(count('resources'),0);
assert.equal((await api('recommendations',playId)).count,3);
const first=await api('projects/'+play.id);
const items=first.report.items;
assert.equal(first.report.profile.industry.includes('游乐设备'),true);
assert.ok(items.every((r,i)=>!i||items[i-1].score>=r.score));
assert.ok(items.every(r=>r.route==='manual'&&!r.live&&r.score===r.signals.reduce((n,s)=>n+s[1],0)));
assert.ok(first.resources.find(r=>r.name==='IATP'&&r.fee==='paid'));
assert.ok(first.resources.find(r=>r.name==='Playground Professionals'&&r.fee==='free'));
assert.equal((await api('recommendations',playId)).added,0);
assert.equal(requests.length,2);
assert.equal(count('tasks'),0);
for(const r of first.resources)await api('recommendations/task',setup(playId,r),400);
assert.equal(count('tasks'),0);
assert.equal((await api('recommendations',appId)).count,4);
const second=await api('projects/'+app.id);
const nhs=second.resources.find(x=>x.name==='Not Human Search');
assert.equal(second.report.items.filter(x=>x.route==='api').length,1);
assert.ok(second.resources.every(r=>!r.entry_verified));
await api('recommendations/task',{...setup(appId,nhs),permission:false},400);
await api('recommendations/task',{...setup(appId,nhs),...playId},400);
assert.equal(count('tasks'),0);
console.log('Seed migration, URL-only discovery, project scoping, manual channels, permission and cost checks passed');

let lookups=0;
const peer='peer.example.org',source='https://list.example.net/partners',entry='https://list.example.net/add';
env.AI={
  async run(){throw Error('offline model')},
  async websearch({query}){
    lookups++;
    return Response.json({items:query.includes(peer)?
      [{url:source,title:'Indoor playground supplier profiles'}]:
      query.includes('"get listed"')?[
        {url:'https://irrelevant.example.org/',title:'Massage therapy submit a site'},
        {url:target,title:'Indoor Playground get listed'},
        {url:'https://junk.example.org/',title:'Indoor playground buy backlinks get listed'},
        {url:'https://new.example.org/join',title:'Indoor playground equipment supplier directory'},
      ]:[{url:'https://'+peer+'/',title:'Indoor Playground manufacturer'}]});
  }
};
urls.set(source,()=>page('Playground businesses','',
  '<a href="https://'+peer+'/our-products">Other</a><a href="/add">Add your company</a>'));
await api('recommendations',{...playId,online:true,use_ai:true,cost_confirm:true});
const ext=await api('projects/'+play.id);
assert.equal(lookups,3);
assert.equal(ext.report.warnings.length,1);
assert.equal(ext.report.peers[0].host,peer);
assert.deepEqual(ext.report.proofs,[{url:source,peer}]);
assert.ok(ext.report.items.some(r=>r.url===entry&&r.proof.peer===peer&&r.route==='manual'));
assert.ok(ext.resources.some(r=>r.url==='https://new.example.org/join'));
assert.ok(!ext.resources.some(r=>/irrelevant|junk|supplier.example.org/.test(r.url)));
assert.equal(count('tasks'),0);
urls.set(source,()=>page('No backlink here'));
await api('recommendations',{...playId,online:true,cost_confirm:true});
assert.equal((await api('projects/'+play.id)).report.proofs.length,0);
console.log('Search expansion, direct peer proof, model fallback and unsupported search result rejection passed');

const config={...appId,confirm:true,transport:'api',...await api('recommendations/task',setup(appId,nhs))};
const listing='https://nothumansearch.ai/site/app.example.org';
let posts=0;
urls.set(listing,()=>new Response('',{status:404}));
urls.set('https://nothumansearch.ai/api/v1/submit',options=>{
  assert.equal(options.method,'POST');assert.deepEqual(JSON.parse(options.body),{url:soft});
  assert.equal(options.redirect,'manual');posts++;return new Response('',{status:201});
});
const pre=await api('platform/preview',config);
assert.equal(pre.state,'previewed');
await api('platform/submit',{...config,preview_id:pre.preview_id,confirm:false},400);
await api('platform/submit',{...config,preview_id:pre.preview_id,transport:'browser'},400);
const newer=await api('platform/preview',config);
await api('platform/submit',{...config,preview_id:pre.preview_id},400);
assert.equal(posts,0);
const publish={...config,preview_id:newer.preview_id};
const concurrent=await Promise.all([api('platform/submit',publish),api('platform/submit',publish)]);
assert.deepEqual(concurrent.map(r=>r.state).sort(),['duplicate_guard','pending']);
assert.equal(posts,1);
assert.equal(count('assets'),0);
urls.set(listing,()=>page('Ready','','<a href="'+soft+'other">Other path</a>'));
assert.equal((await api('platform/verify',config)).state,'pending');
urls.set(listing,()=>page('Ready','','<a href="'+soft+'" rel="nofollow">My app</a>'));
assert.equal((await api('platform/verify',config)).state,'verified');
assert.equal((await api('platform/verify',config)).state,'verified');
assert.equal(count('assets'),1);
assert.equal(count('asset_checks'),1);
assert.equal((await api('platform/submit',publish)).state,'duplicate_guard');
assert.equal(posts,1);
assert.equal(one('SELECT * FROM assets').attr,'nofollow');
assert.equal((await api('projects/'+app.id)).report.items.filter(x=>x.live).length,1);
console.log('Official API duplicate races, changed previews, real link vs pending, repeat verification passed');

const formEntry='https://directory.example.net/submit';
await api('import',{...playId,items:[{url:formEntry,name:'Indoor playground vendors',category:'directory',fee:'free'}]});
await api('recommendations',playId);
const project=await api('projects/'+play.id);
const form=project.resources.find(r=>r.url===formEntry);
assert.ok(project.report.items.find(r=>r.url===formEntry&&r.route==='form'));
const job={...playId,confirm:true,...await api('recommendations/task',setup(playId,form))};
let written=0;
env.BROWSER={script:async code=>{
  let result;
  if(code.includes('inspectDirectory'))result={forms:[{action:formEntry,method:'post',fields:[{type:'url',name:'website',required:true}]}]};
  else if(code.includes('"submit":false'))result={state:'previewed',values:[{name:'website',value:target}]};
  else{written++;result={state:'pending',url:formEntry,posts:1}}
  return Response.json({success:true,result});
}};
await api('draft',job);
const {recipe}=await api('form/suggest',job);
const preview=await api('execution-preview',{...job,recipe});
assert.equal(written,0);
await api('execute-one',{...job,preview_id:'wrong'},400);
assert.equal(written,0);
assert.equal((await api('execute-one',{...job,preview_id:preview.preview_id})).state,'pending');
await api('execute-one',{...job,preview_id:preview.preview_id},400);
assert.equal(written,1);
urls.set(formEntry,()=>page('Received','','<a href="'+target+'not-the-target">Unrelated</a>'));
assert.equal((await api('verify',{...job,live_url:formEntry})).links.length,0);
urls.set(formEntry,()=>page('Received','','<a href="'+target+'">Company</a>'));
assert.equal((await api('verify',{...job,live_url:formEntry})).links.length,1);
assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[]);
assert.equal(count('assets'),2);
console.log('Directory autofill, one-shot submission, precise URL verification and foreign keys passed');
