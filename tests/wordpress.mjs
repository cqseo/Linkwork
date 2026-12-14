import {fixture,page} from './harness.mjs';
import {execFileSync,spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';

const {api,app,env,urls,db,requests}=await fixture();
const website='https://supplier.example.org/',other='https://other.example.org/';
for(const url of [website,other])urls.set(url,()=>page('Demo'));
const first=await api('projects',{url:website}),second=await api('projects',{url:other});
const project_id=first.id;
const info=async()=>(await api('projects/'+project_id)).exchanges;
const data=async()=>(await info()).records[0];
const wordpress=(op,params={},status=200)=>api('exchanges/wordpress',{op,confirm:true,project_id,...params},status);
async function feed(token,status=200){
  const res=await app.fetch(new Request('https://work.example.org/api/friends',{headers:{'X-Linkwork-Feed':token}}),env);
  assert.equal(res.status,status);
  return (await res.json()).links;
}
assert.equal((await info()).wordpress.connected,false);
await wordpress('connect',{confirm:false},400);
await wordpress('connect');
const token=(await info()).wordpress.token;
assert.match(token,/^[a-f0-9-]{36}$/);
await wordpress('connect');
assert.equal((await info()).wordpress.token,token);
assert.deepEqual(await feed(token),[]);
await feed('test-only',401);
const auth=await app.fetch(new Request('https://work.example.org/api/projects',{headers:{Authorization:'Bearer '+token}}),env);
assert.equal(auth.status,401);
const partner='https://partner.example.net/';
const pageUrl=website+'friends/';
const {id}=await api('exchanges/save',{project_id,partner_target:partner,name:'Installer <Example>',notes:'do not publish',source_url:partner+'apply'});
const publish={id,revision:1,token};
await wordpress('publish',publish,400);
await api('exchanges/save',{...await data(),own_page:pageUrl});
await wordpress('publish',publish,400);
publish.revision=2;
await wordpress('publish',{...publish,confirm:false},400);
await wordpress('publish',{...publish,project_id:second.id},400);
await wordpress('publish',{...publish,token:'old'},400);
assert.deepEqual(await feed(token),[]);
await wordpress('publish',publish);
await wordpress('publish',publish,400);
const expected=[{page:pageUrl,url:partner,name:'Installer <Example>'}];
assert.deepEqual(await feed(token),expected);
assert.deepEqual((await info()).wordpress.selected,[id]);
await api('exchanges/save',{...await data(),notes:'private update',phase:'contacted'});
assert.deepEqual(await feed(token),expected);
await wordpress('remove',{token,id});
assert.deepEqual(await feed(token),[]);
for(const change of [{name:'New name'},{own_page:website+'new'},{partner_target:partner+'new'},{phase:'paused'}]){
  await wordpress('publish',{...publish,revision:(await data()).revision});
  assert.equal((await feed(token)).length,1);
  await api('exchanges/save',{...await data(),...change});
  assert.deepEqual(await feed(token),[]);
}
await wordpress('publish',{...publish,revision:(await data()).revision},400);
await api('exchanges/save',{...await data(),phase:'agreed'});
await wordpress('publish',{...publish,revision:(await data()).revision});
await wordpress('disconnect',{token});
await feed(token,401);
await wordpress('connect');
const next=(await info()).wordpress.token;
assert.notEqual(next,token);
assert.deepEqual(await feed(next),[]);
await wordpress('disconnect',{token},400);
assert.equal(requests.length,2);
db.exec('DROP TABLE exchange_publications; DROP TABLE exchange_feeds');
assert.equal((await info()).wordpress,null);
console.log('WordPress read-only feed, grant scope, field minimization and revocation passed');

execFileSync('python3',['scripts/package-wordpress.py','--check']);
const php=spawnSync('php',['-v']);
if(php.status===0||process.env.GITHUB_ACTIONS==='true'){
  execFileSync('php',['-l','wordpress/linkwork-friends.php'],{stdio:'inherit'});
  execFileSync('php',['tests/wordpress.php'],{stdio:'inherit'});
}else console.log('PHP CLI unavailable locally. WordPress rendering test runs on CI.');
