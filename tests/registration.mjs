import assert from 'node:assert/strict';
import {registrationStep} from '../data/industry.mjs';
import {fixture} from './harness.mjs';

const base={origin:'catalog',stage:'review',account:'unknown',review:'rules',fee:'free',region:'global'};
function step(kind,changes={},accounts=[],extra={}){
  return registrationStep({...base,requirement:{kind,flags:[],...extra},...changes},accounts).kind;
}
const linked=status=>({action:'linked',status});
const available=[{action:'available',status:'ready'}];
for(const [kind,expected] of Object.entries({unknown:'rules',claim:'claim',email:'email',login:'register',none:'exempt',conflict:'rules'}))
  assert.equal(step(kind),expected);
assert.equal(step('login',{},[],{observed:'email'}),'email');
assert.equal(step('login',{account:'verify'},available),'verify');
assert.equal(step('claim',{account:'verify'},[linked('ready')]),'verify');
assert.equal(step('claim',{account:'ready'},[linked('expired')]),'expired');
assert.equal(step('claim',{},[linked('verify')]),'verify');
assert.equal(step('claim',{},[linked('blocked')]),'book');
assert.equal(step('claim',{},[{...linked('ready'),needs_review:true}]),'book');
assert.equal(step('claim',{},[linked('ready')]),'ready');
assert.equal(step('claim',{},available),'reuse');
for(const action of ['full','inactive','restricted'])assert.equal(step('login',{},[{action}]),'book');
assert.equal(step('login',{disagreement:true},available),'rules');
assert.equal(step('login',{priority:'conditions'},available),'conditions');
assert.equal(step('unknown',{origin:'history'},available),'rules');
assert.equal(step('unknown',{account:'register'}),'register');
assert.equal(step('login',{review:'hold',account:'verify'}),'paused');
for(const change of [{stage:'sent'},{stage:'listed'},{live:true}])assert.equal(step('login',change,available),'tracked');

const {api,db,env,requests}=await fixture();
env.RESEARCH_ONLY_DOMAINS='research.example.org';
const target='https://research.example.org/';
db.prepare('INSERT INTO projects(url,title) VALUES(?,?)').run(target,'Packaging manufacturer');
const scope={project_id:1,target};
const plan=()=>api('industry/list',scope);
const first=await plan();
assert.equal(new Set(first.rows.map(r=>r.host)).size,first.rows.length);
assert(first.rows.every(r=>r.setup.kind&&r.setup.hint&&Array.isArray(r.setup.cautions)));
const find=plan=>plan.rows.find(r=>r.host==='ensun.io');
const row=find(first);
assert.equal(row.setup.kind,'claim');
assert(row.setup.cautions.includes('费用待确认'));
const edit={...scope,host:row.host,entry:row.entry,landing:row.landing,method:'company',account:'verify',stage:'prepare',idea:'',revision:0};
await api('industry/save',edit);
assert.equal(find(await plan()).setup.kind,'verify');
await api('industry/save',{...edit,account:'ready'},400);
await api('industry/save',{...edit,revision:1,account:'ready'});
const updated=find(await plan());
assert.equal(updated.setup.kind,'ready');
assert.equal(updated.stage,'prepare');
assert.equal(updated.method,'company');
assert.equal(updated.landing,row.landing);
assert.equal(requests.length,0);
for(const t of ['outreach_accounts','tasks','platform_attempts','assets','project_automation'])
  assert.equal(db.prepare('SELECT count(*) n FROM '+t).get().n,0);
console.log('Registration queue passed: routing, conflicting rules, reusable accounts, project-only progress, no external requests');
