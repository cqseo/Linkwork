import {migrations,start} from '../scripts/local.mjs';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';

const dir=mkdtempSync(join(tmpdir(),'linkwork-upgrade-'));
let instance;
const outboundService=async req=>{
  assert.equal(req.method,'GET');
  if(req.url==='https://www.producthunt.com/products/sample-tool'){
    return new Response('<a rel="ugc" href="https://vendor.example.org/?ref=producthunt&amp;utm_source=producthunt">Visit website</a>',{headers:{'content-type':'text/html'}});
  }
  if(req.url==='https://phindex.si/en/products/vendor.example.org'){
    return new Response('<a href="https://vendor.example.org/?ref=phindex.si">Visit</a>',{headers:{'content-type':'text/html'}});
  }
  if(req.url==='https://external.example.org/profile'){
    return new Response('<a rel="nofollow" href="https://vendor.example.org/?utm_source=demo">Website</a>',{headers:{'content-type':'text/html'}});
  }
  if(req.url==='https://journal.example.net/news'){
    return new Response('<title>Journal</title><a href="https://peer.example.net/">Peer</a><a href="/apply">Add your company</a>',{headers:{'content-type':'text/html'}});
  }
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
  const run=await api('competitors/start',{...project,peers:['peer.example.net'],sources:['https://journal.example.net/news']});
  await api('competitors/next',{...project,run_id:run.run_id});
  assert.equal((await api('quality/check',project)).processed,1);
  const ready=await api('quality/list',{...project,filter:'ready',query:'JOURNAL',category:'directory',order:'score'});
  assert.equal(ready.matched,1);
  const save={...project,urls:[ready.items[0].url],confirm:true};
  assert.equal((await api('quality/add',save)).added,1);
  assert.equal((await api('quality/add',save)).skipped,1);
  const runner={...project,target:pr.url,enabled:true,confirm:true};
  const audit=await api('assets/audit',{...runner,sources:['https://external.example.org/profile']});
  assert.equal(audit.results[0].state,'verified');
  await api('automation/settings',runner);
  await api('automation/queue',{...runner,sources:[
    'https://external.example.org/profile','https://www.producthunt.com/products/sample-tool',
    'https://phindex.si/en/products/vendor.example.org','https://none.example.org/mention'
  ]});
  await instance.tick();
  const auto=(await api('projects/'+pr.id)).automation;
  assert.equal(auto.trigger,'scheduled');
  assert.equal(auto.summary.checked,3);
  assert.deepEqual(auto.summary.audit.map(item=>item.state),['verified','verified','verified','not_found']);
  assert.deepEqual(auto.queued,[]);
  assert.deepEqual(auto.summary.errors,[]);
  assert.equal(auto.summary.followup,'none');
  await instance.close();instance=await start(options);
  assert.equal((await api('quality/list',catalog)).total,82);
  assert.deepEqual((await api('projects/'+pr.id)).automation,auto);
  await instance.tick();
  assert.deepEqual((await api('projects/'+pr.id)).automation,auto);
  await api('automation/settings',{...runner,enabled:false});
  assert.equal((await api('projects/'+pr.id)).automation.enabled,false);
  assert.equal((await api('projects/1')).resources[0].task_state,'pending');
  const links=(await api('projects/'+pr.id)).assets;
  assert.deepEqual(links.map(a=>a.attr).sort(),['follow','nofollow','ugc']);
  const referral=await api('assets/audit',{...runner,sources:['https://www.producthunt.com/products/sample-tool']});
  assert.equal(referral.results[0].state,'verified');
  assert.equal(referral.results[0].attr,'ugc');
  const saved=await api('quality/list',{...project,filter:'saved'});
  assert.equal(saved.matched,1);
  assert.equal(saved.items[0].url,'https://journal.example.net/apply');
  assert.ok(saved.items[0].resource_id);
  console.log('workerd + D1: upgrade from schema 0007, preserved tasks, HTML scan, approval, matching, checked project leads, project scheduling, cron, restart passed');
}finally{
  await instance?.close();
  rmSync(dir,{recursive:true,force:true,maxRetries:5});
}
