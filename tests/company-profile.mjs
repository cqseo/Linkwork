import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fixture} from './harness.mjs';
const {api,env,db,requests,app}=await fixture();
env.RESEARCH_ONLY_DOMAINS='pack.example.org';
const a={project_id:1,target:'https://pack.example.org/'};
const b={project_id:2,target:'https://other.example.org/'};
for(const p of [a,b])db.prepare('INSERT INTO projects(url,title) VALUES(?,?)').run(p.target,'Packaging manufacturer');
const read=async p=>(await api('industry/profile',{...p,action:'read'})).profile;
const fields={brand:'SamplePack',company:'Sample Packaging Ltd',tagline:'Packaging for coffee',products:'Coffee bags\nRoll stock',description:'Printed packaging',logo:a.target+'assets/company.svg'};
const save=(extra={},code=200)=>api('industry/profile',{...a,action:'save',fields,revision:0,confirm:true,...extra},code);
const plan=()=>api('industry/list',a);
assert.equal((await app.fetch(new Request('https://example.org/api/industry/profile',{method:'POST',body:'{}'}),env)).status,401);
assert.equal((await read(a)).revision,0);
for(const patch of [{email:'a@example.org'},{password:'private'},{company:'a@example.org'},{brand:'X'.repeat(101)},{company:null},{description:'Password: secret'},{website:b.target},
  ...['http://pack.example.org/icon.png',b.target+'logo.svg',a.target+'logo.png?id=7',a.target+'home.html','data:image/png,abc','https://user@pack.example.org/logo.png'].map(logo=>({logo}))])
  await save({fields:{...fields,...patch}},400);
for(const patch of [{action:'other'},{target:b.target},{confirm:false},{revision:-1},{fields:{}}])await save(patch,400);
await save();
await save({},400);
const current=await plan();
assert.deepEqual(current.profile.fields,fields);
assert.equal(current.forms.length,37);
assert.equal(new Set(current.forms.map(f=>f.entry)).size,current.forms.length);
assert.equal(current.forms.filter(f=>f.helper).length,5);
assert.equal(current.forms.filter(f=>f.source==='工作台接口').length,15);
for(const form of current.forms){
  assert(form.fields.length&&form.required.every(k=>form.fields.includes(k)));
  assert(form.fields.every(k=>k==='website'||Object.hasOwn(fields,k)));
  assert(form.review&&form.account&&form.manual);
  assert(Object.keys(form.limits||{}).every(k=>form.fields.includes(k)));
}
assert.equal(current.forms.find(f=>f.name==='ensun').limits.description[0],100);
assert.deepEqual(current.forms.find(f=>f.name==='Business Tool Vault').limits.description,[40,1200]);
assert.equal(current.forms.find(f=>f.name==='Factodex').warning,true);
assert(!current.forms.some(f=>f.name==='IndieLogs'));
assert.equal(current.rows.find(r=>r.host==='ensun.io').template.fields[0],'company');
assert(!current.rows.find(r=>r.host==='packagingoftheworld.com').template.fields.includes('company'));
assert.deepEqual((await read(b)).fields,{});
await save({revision:1,fields:{...fields,brand:'Second Brand'}});
await save({revision:1},400);
assert.equal((await read(a)).fields.brand,'Second Brand');
db.exec(readFileSync('migrations/0020_company_profiles.sql','utf8'));
assert.equal((await read(a)).revision,2);
assert.equal(requests.length,0);
for(const t of ['tasks','resources','outreach_accounts','outreach_work','platform_attempts','project_automation','assets'])
  assert.equal(db.prepare('SELECT count(*) n FROM '+t).get().n,0);
db.exec('DROP TABLE company_profiles');
assert.equal((await plan()).profile,null);
await save({},400);
console.log('Company profile passed: validation, duplicate edits, site isolation, field templates, offline research and schema fallback');
