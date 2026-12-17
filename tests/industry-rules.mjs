import {fixture,page} from './harness.mjs';
import {publicRequirement} from '../data/industry.mjs';
import assert from 'node:assert/strict';

const {api,db,urls,requests,env}=await fixture();
env.RESEARCH_ONLY_DOMAINS='example.org';
const samples=[
  ['Flexible packaging manufacturer','包装与印刷','ensun.io','claim'],
  ['CNC factory','制造与供应','ensun.io','claim'],
  ['Online store selling sportswear','电商独立站','ecomm.design','unknown'],
  ['AI generator','AI 应用','toolscout.ai','login'],
  ['Online tool','软件与在线工具','zearches.com','none'],
  ['iOS app','移动应用','appagg.com','login'],
  ['WordPress plugin','插件与扩展',null],
  ['Design tools','设计与创意工具','toools.design','unknown'],
  ['HTML5 game','独立游戏','itch.io','login'],
  ['Learning resources','教育资源',null],
  ['Restaurant','本地服务','addonbiz.com','login'],
  ['Digital agency','数字服务机构',null],
  ['Open source','开源与开发者项目',null],
  ['Indoor playground equipment','游乐设备',null],
  ['貼圖生成器','内容创作与贴图',null],
  ['Chrome extension','插件与扩展',null],
  ['SaaS for an online store','软件与在线工具',null]
];
const scopes=[];
for(const [i,[title,sector,host,kind]] of samples.entries()){
  const target='https://case'+i+'.example.org/';
  db.prepare('INSERT INTO projects(url,title) VALUES(?,?)').run(target,title);
  const p={project_id:i+1,target};
  scopes.push(p);
  const data=await api('industry/list',p);
  assert.ok(data.industry.includes(sector),title+' / '+data.industry);
  assert(data.strategies[0].term&&data.strategies[0].material);
  assert(data.pages[0].ideas.length>=2);
  assert(data.rows.length>0&&data.rows.every(r=>r.account==='unknown'&&r.why&&r.priority),title);
  assert.equal(data.rows.length,new Set(data.rows.map(r=>r.host)).size);
  if(host)assert.equal(data.rows.find(r=>r.host===host)?.requirement.kind,kind,host);
  if(title==='Chrome extension')assert(!data.rows.some(r=>/Firefox|Edge/.test(r.name)));
  if(title.includes('SaaS'))assert(!data.rows.some(r=>r.host==='ecomm.design'));
  if(title.startsWith('Online store'))assert(!data.rows.some(r=>r.name==='Google Business Profile'));
}
assert.equal(requests.length,0);
for(const text of ['Free registration','Login','Register','Free! Submit your app','Login required to edit your listing','无需付费','提交作品','Subscriptions are free'])
  assert.equal(publicRequirement(text),null,text);
assert.match(publicRequirement('No login required to submit a listing'),/免注册/);
assert.match(publicRequirement('You must sign in to submit'),/需登录/);
assert.match(publicRequirement('验证邮箱后才可申请'),/邮箱/);
assert.match(publicRequirement('Please register to submit. Submit as a guest.'),/不一致/);

const p=scopes[6];
const read=async()=> (await api('industry/list',p)).rows.find(r=>r.name==='WordPress Plugin Directory');
const plugin=await read();
assert.equal(plugin.requirement.kind,'login');
assert(plugin.checkable);
await api('industry/save',{...p,...plugin,account:'ready',method:'company'});
const check=async text=>{
  urls.set(plugin.entry,()=>page('Submit your plugin','','<p>'+text+'</p>'));
  await api('quality/check',{project_id:p.project_id,scope:'catalog',url:plugin.entry});
  return read();
};
const conflict=await check('Submit without an account');
assert.equal(conflict.requirement.kind,'conflict');
assert.equal(conflict.priority,'conditions');
assert.equal(conflict.account,'ready');
assert.equal(conflict.method,'company');
assert.equal(conflict.revision,1);
assert.equal((await check('Free plan, Login')).requirement.observed,'');
const agreed=await check('You must log in to submit your plugin. Do not save arbitrary page data.');
assert.equal(agreed.requirement.kind,'login');
assert.equal(agreed.requirement.observed,'login');
assert.ok(agreed.requirement.checked);
assert(!JSON.stringify(agreed).includes('arbitrary page data'));
assert.equal(requests.length,3);
assert(requests.every(x=>x.method==='GET'&&x.u===plugin.entry));
await api('industry/save',{...p,...agreed,account:'none'});
assert.equal((await read()).disagreement,true);
for(const table of ['resources','tasks','platform_attempts','assets','project_automation'])
  assert.equal(db.prepare('SELECT COUNT(*) n FROM '+table).get().n,0);
console.log('Industry rules: 15 strategies, matched topics, public notices, conflicting evidence and independent account records passed');
