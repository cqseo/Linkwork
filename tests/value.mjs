import assert from 'node:assert/strict';
import {assessChannel} from '../data/industry.mjs';
import {fixture} from './harness.mjs';

const now=Date.parse('2026-12-17T03:00:00Z'),day=86400000;
const checked=days=>new Date(now-days*day).toISOString().slice(0,19).replace('T',' ');
const base={origin:'catalog',hits:['a','b','c','d','e'],kind:'资源库候选',why:'industry match',
  links:[],review:'rules',fee:'free',region:'global',requirement:{kind:'none',flags:[]},
  account:'unknown',setup:{kind:'exempt',hint:'no account'},quality:{state:'good',checked:checked(30)}};
const inspect=(patch={},tasks=[],other=[],form=null)=>assessChannel({...base,...patch},tasks,other,form,now);
const peer=(name='supplier',rel='follow',age=90)=>({peers:[name],attrs:[rel],checked:checked(age)});
const check=(...sources)=>inspect({research:{sources}});
const full=check(peer(),peer('second'));
assert.equal(full.score,100);
assert.equal(full.group,'first');
assert.equal(full.parts.reduce((a,p)=>a+p[0],0),full.score);
assert(full.parts.every(([points,cap])=>points>=0&&points<=cap));
assert.equal(check(peer(),peer()).score,check(peer()).score);
assert.equal(check(peer('one','follow',91)).score,inspect().score);
assert.equal(check(peer('one','follow',-1)).score,inspect().score);
assert.equal(check({...peer(),noindex:true}).score,inspect().score);
assert.equal(inspect({research:{sources:[],pending:6},attrHint:'follow'}).score,inspect().score);
assert.equal(inspect({quality:{state:'good',checked:checked(31)}}).score,inspect().score-6);
assert.equal(check(peer('one','nofollow')).score,check(peer()).score-5);
assert.equal(check(peer('one','nofollow sponsored')).score,check(peer()).score-8);
assert.equal(check(peer('one','unknown')).score,check(peer()).score-10);
assert.equal(check({...peer(),myLink:true}).group,'track');
assert.equal(inspect({fee:'unknown'}).group,'check');
for(const patch of [{origin:'history'},{review:'print'},{kind:'地区待核'},{region:'us'},{fee:'paid'},
  {disagreement:true},{requirement:{kind:'login',flags:['badge']}},{requirement:{kind:'conflict',flags:[]}}])
  assert.equal(inspect(patch).group,'restricted');
assert.equal(inspect({},[],[],{warning:true,review:'may publish immediately'}).group,'restricted');
for(const task of ['scheduled','verified','pending','needs_human','ready','failed','not_verified']){
  assert.equal(inspect({},[task]).group,'track');
  assert.equal(inspect({},[task]).score,null);
}
assert.equal(inspect({},['skipped']).group,'hold');
assert.equal(inspect({},[],[{target_url:'https://example.org/about'}]).group,'track');
for(const patch of [{stage:'sent'},{stage:'listed'},{review:'hold'},{live:true},{links:[{status:'unreachable'}]}])
  assert.equal(inspect(patch).score,null);

const {db,env,requests,api}=await fixture();
env.RESEARCH_ONLY_DOMAINS='pack.example.org';
const target='https://pack.example.org/';
for(const url of [target,'https://alt.example.org/'])db.prepare("INSERT INTO projects(url,title) VALUES(?,'Custom packaging manufacturer')").run(url);
const plan=()=>api('industry/list',{project_id:1,target});
const daily=async()=>(await plan()).rows.find(r=>r.host==='dailycoffeenews.com');
const rows=(await plan()).rows;
assert(rows.every(r=>r.assessment&&r.assessment.score>=0&&r.assessment.score<=100));
assert.equal(rows.find(r=>r.host==='factodex.com').assessment.group,'restricted');
const entry=(await daily()).entry;
for(const pid of [2,1]){
  const {lastInsertRowid}=db.prepare("INSERT INTO resources(project_id,name,url,category) VALUES(?,'Daily',?,'media')").run(pid,entry);
  db.prepare("INSERT INTO tasks(resource_id,state) VALUES(?,'scheduled')").run(lastInsertRowid);
  assert.equal((await daily()).assessment.group,pid===1?'track':'check');
}
assert.equal(requests.length,0);
for(const t of ['outreach_accounts','outreach_work','platform_attempts','assets','project_automation'])
  assert.equal(db.prepare('SELECT count(*) n FROM '+t).get().n,0);
assert.equal(db.prepare("SELECT count(*) n FROM tasks WHERE state='scheduled'").get().n,2);
console.log('Channel value: capped scores, evidence freshness, eligibility, exact project tasks, offline read-only assessment passed');
