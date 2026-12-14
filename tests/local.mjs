import {migrations,start} from '../scripts/local.mjs';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';

const dir=mkdtempSync(join(tmpdir(),'linkwork-upgrade-'));
let instance;
const outboundService=async req=>{
  assert.equal(req.method,'GET');
  const title=new URL(req.url).hostname==='vendor.example.org'?'Indoor Playground':'Submit your business';
  return new Response('<html lang="en"><title>'+title+'</title><form></form></html>',{headers:{'content-type':'text/html'}});
};
async function api(path,p){
  const res=await fetch(new URL('api/'+path,instance.address),{
    method:p?'POST':'GET',headers:{Authorization:'Bearer '+instance.token,'Content-Type':'application/json'},
    body:p?JSON.stringify(p):undefined
  });
  const result=await res.json();
  assert.equal(res.status,200,path+' '+JSON.stringify(result));
  return result;
}
try{
  const options={dir,port:0,outboundService};
  const files=migrations().slice(0,7);
  files.push({file:'test-only',statements:[
    "INSERT INTO projects(id,url,title) VALUES(1,'https://old.example.org/','Existing site')",
    "INSERT INTO resources(id,project_id,url,name,category) VALUES(1,1,'https://existing.example.org/','Existing','directory')",
    "INSERT INTO tasks(resource_id,state,detail) VALUES(1,'pending','old task')",
    "INSERT INTO catalog(url,name,category,source_url,checked) VALUES('https://custom.example.net/','Custom','directory','https://custom.example.net/',date('now'))"
  ]});
  instance=await start({...options,files});
  const key=instance.token;
  await instance.close();instance=await start(options);
  assert.equal(instance.token,key);
  assert.equal((await fetch(new URL('api/projects',instance.address))).status,401);
  assert.ok((await (await fetch(instance.address)).text()).includes('资源检查'));
  const old=await api('projects/1');
  assert.equal(old.resources[0].task_detail,'old task');
  const catalog={scope:'catalog'};
  assert.equal((await api('quality/list',catalog)).total,81);
  const pr=await api('projects',{url:'https://vendor.example.org/'});
  assert.equal(pr.title,'Indoor Playground');
  const project={project_id:pr.id};
  const url='https://submit.example.org/apply';
  await api('resources',{...project,url,category:'directory',name:'Listing',fee:'unknown',attr:'unknown'});
  await api('quality/collect',project);
  assert.equal((await api('quality/check',project)).processed,1);
  assert.equal((await api('quality/list',project)).items[0].score,75);
  await api('quality/approve',{...project,url,tags:['indoor playground'],confirm:true});
  await api('recommendations',project);
  const channel=(await api('projects/'+pr.id)).report.items.find(x=>x.url===url);
  assert.equal(channel.origin,'catalog');
  await instance.tick();
  await instance.close();instance=await start(options);
  assert.equal((await api('quality/list',catalog)).total,82);
  assert.equal((await api('projects/1')).resources[0].task_state,'pending');
  console.log('workerd + D1: upgrade from schema 0007, preserved tasks, HTML scan, approval, matching, cron, restart passed');
}finally{
  await instance?.close();
  rmSync(dir,{recursive:true,force:true,maxRetries:5});
}
