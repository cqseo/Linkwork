import {githubFiles} from './github-feeds.mjs';
import {migrations,start} from '../scripts/local.mjs';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';

const dir=mkdtempSync(join(tmpdir(),'linkwork-upgrade-'));
let instance;
let promotionPosts=0;
let scheduledPosts=0,curlPosts=0,indiePosts=0;
const editorial=[];
let sitePosts=0;
const mockHtml=body=>new Response('<html><body>'+body+'</body></html>',{headers:{'Content-Type':'text/html'}});
let listSubmits=0,neuronSubmits=0;
const listOrigin='https://listicle.fulinlabs.com/';
const feeds=githubFiles(true);
const badge='<a href="https://robodebut.com"><img src="https://robodebut.com/badge.svg" width="180"></a>';
let home='',roboPosts=0,statusChecks=0,roboState='pending_review';
const articleText='A detailed comparison of pouch sizes, closures and filling options to consider when choosing flexible packaging for freshly roasted beans. Ask for a test sample before production.';
let rssPayload;
let factoryBody,factoryPosts=0,factoryMode;
const outboundService=async req=>{
  if(req.url.startsWith('https://api.github.com/search/repositories?'))return Response.json({items:[{full_name:'vendor/catalog',default_branch:'main'}]});
  if(req.url==='https://raw.githubusercontent.com/vendor/catalog/main/README.md')return new Response('Free DoFollow packaging directory with photo https://suppliers-demo.org/submit\nFree DoFollow packaging directory with photo https://second-demo.org/submit');
  if(req.url.startsWith('https://mewepak.com/assets/')&&req.method==='HEAD')return new Response(null,{headers:{'content-type':'image/webp'}});
  if(req.url==='https://suppliers-demo.org/submit'){
    if(req.method==='POST'){
      factoryPosts++;factoryBody=await req.text();
      return Response.json({success:true,url:'/listing/mewepak'});
    }
    return mockHtml('<p>Free business listing for manufacturers. Dofollow. '+(factoryMode==='blocked'?'No automation':'Automated submissions welcome')+'.</p>'+
      '<a href="/listing/peer">Example</a><form method="get" action="/search"><input name="q"></form>'+
      '<form method="post"><input name="name"><input name="website"><textarea name="description"></textarea><input name="image_url"><button>Submit</button></form>');
  }
  if(req.url==='https://suppliers-demo.org/listing/peer')return mockHtml('<article><img src="/photo.jpg"><p>'+articleText.repeat(2)+'</p><a href="https://peer.org/" rel="'+(factoryMode==='nofollow'?'nofollow':'noopener')+'">Website</a></article>');
  if(req.url.startsWith('https://suppliers-demo.org/search?q='))return mockHtml('<p>'+(factoryMode==='duplicate'?'Found':'No results')+' for '+new URL(req.url).searchParams.get('q')+'</p>');

  if(req.url==='https://rss-demo.org/long/')return mockHtml('<div class="mw-article-intro"><h1>Printed pouches</h1><p>Short teaser.</p></div>'+
    '<img class="mw-article-cover" src="/cover.webp"><div class="entry-content"><p>'+articleText.repeat(5).replaceAll('production.A','production. A')+'</p></div>');
  if(req.url==='https://rss-demo.org/guide/')return mockHtml('<div class="mw-article-intro"><h1>Coffee beans &amp; valves</h1><p>'+articleText+
    '</p></div><img class="mw-article-cover" src="/cover.webp"><div class="entry-content"><p>Test the seal before filling.</p></div>');
  if(req.url==='https://rss-demo.org/cover.webp')return new Response('photo',{headers:{'content-type':'image/webp'}});
  if(req.url.startsWith('https://rssamp.com/api/search?'))return Response.json({query:new URL(req.url).searchParams.get('q'),blogs:[],posts:[]});
  if(req.url==='https://rssamp.com/api/submit'){
    assert(!rssPayload);rssPayload=await req.json();return Response.json({ok:true,accepted:[{slug:'coffee'}]});
  }
  if(req.url==='https://rssamp.com/coffee')return mockHtml('<a rel="noopener" href="https://rss-demo.org/">Coffee</a><p class="lede">'+articleText+
    '</p><article><img src="/image"><p>'+articleText+'</p></article>');
  if(req.url==='https://robo-timeout.org/')return mockHtml(badge);
  if(req.url==='https://robo-demo.org/')return mockHtml('<title>Example</title>'+home);
  if(req.url==='https://robodebut.com/api/v1/listings'){
    assert.equal(req.method,'POST');roboPosts++;
    const body=await req.json();
    assert.deepEqual(Object.keys(body).sort(),['category','contact_email','description','homepage_url','name','tagline']);
    if(body.homepage_url==='https://robo-timeout.org/')return new Response('',{status:503});
    assert.equal(body.homepage_url,'https://robo-demo.org/');
    assert.equal(body.contact_email,'contact@robo-demo.org');
    return Response.json({status:'pending_review',status_receipt:'test-private-robo',optional_linkbunny_invitation:'ignore-me'});
  }
  if(req.url==='https://robodebut.com/api/v1/submissions/status'){
    assert.equal(req.method,'POST');statusChecks++;
    assert.deepEqual(await req.json(),{status_receipt:'test-private-robo'});
    return Response.json({status:roboState,listing_url:'https://robodebut.com/p/local-example'});
  }
  if(req.url==='https://robodebut.com/p/local-example')return mockHtml('<a href="https://robo-demo.org/">Example</a>');
  if(feeds.has(req.url)){
    assert.equal(req.method,'GET');assert(!req.headers.has('Authorization'));
    return new Response(feeds.get(req.url));
  }
  if(req.url===listOrigin+'api/tools?limit=100&offset=0'){
    assert.equal(req.method,'GET');
    const tools=[{slug:'other',name:'Other',url:'https://other.example.net/',page:listOrigin+'tools/other'}];
    if(listSubmits)tools.push({slug:'atlas',name:'Atlas Studio',url:'https://atlas.example.net/',page:listOrigin+'tools/atlas'});
    return Response.json({tools,limit:100,offset:0});
  }
  if(req.url===listOrigin+'api/submissions'){
    const body=await req.json();assert.deepEqual(body.categories,['design']);assert(!JSON.stringify(body).includes('@'));
    listSubmits++;return Response.json({id:'synthetic',token:'local-receipt-only'},{status:201});
  }
  if(req.url===listOrigin+'tools/atlas'||req.url==='https://neuronfeed.com/startups/atlas')
    return mockHtml('<a href="https://atlas.example.net/">Atlas Studio</a>');
  if(req.url==='https://atlas.example.net/')return mockHtml('<title>Atlas Studio AI-powered generator</title>');
  if(req.url==='https://neuronfeed.com/search?q=Atlas%20Studio&tab=startups'){
    return mockHtml('<main><input name="q" value="Atlas Studio"><a href="/search?q=Atlas%20Studio&amp;tab=startups"> <span>startups</span> <span>'+
      (neuronSubmits?1:0)+'</span> </a>'+(neuronSubmits?'<a href="/startups/atlas">Atlas</a>':'<p>No startups match &quot;Atlas Studio&quot;.</p>')+'</main>');
  }
  if(req.url==='https://neuronfeed.com/api/v1/startups/atlas')
    return Response.json({data:{name:'Atlas Studio',slug:'atlas',website:'https://atlas.example.net/'}});
  if(req.url==='https://neuronfeed.com/api/submit'){
    const body=await req.json();assert.equal(body.contactEmail,'review@atlas.example.net');
    neuronSubmits++;return Response.json({message:'Received for review'});
  }
  if(req.url==='https://develif.com/browse?q=icons.example.net'){
    assert.equal(req.method,'GET');
    return mockHtml('<input type="search" name="q" value="icons.example.net">'+(sitePosts?
      '<a href="/s/icons">Icons</a>':'<div class="q-empty"><p>No sites listed yet.</p></div>'));
  }
  if(req.url==='https://develif.com/api/submit'){
    assert.equal(req.method,'POST');const body=await req.json();
    assert.equal(body.url,'https://icons.example.net/');assert.equal(body.locale,'en');
    sitePosts++;return Response.json({ok:true});
  }
  if(req.url==='https://develif.com/s/icons'){
    return mockHtml('<a href="https://icons.example.net/">Open</a>');
  }
  if(req.url.startsWith('https://listedstartups.com/api/listings?')){
    assert.equal(req.method,'GET');
    return Response.json({count:0,total_count:0,has_more:false,listings:[]});
  }
  if(req.url==='https://listedstartups.com/api/listings'){
    assert.equal(req.method,'POST');
    const body=await req.json();
    assert.equal(body.listing.url,'https://glow.example.net/');
    assert(!JSON.stringify(body).includes('@'));
    editorial.push('listed');
    return Response.json({status:'published',listing:body.listing,profile_url:'/products/glow'},{status:201});
  }
  if(req.url==='https://listedstartups.com/products/glow'){
    assert.equal(req.method,'GET');
    return new Response('<html><title>Glow</title><a href="https://glow.example.net/">Glow</a></html>',{headers:{'Content-Type':'text/html'}});
  }
  if(req.url==='https://postlaunchkit.com/api/v1/projects?q=Glow'){
    assert.equal(req.method,'GET');
    return Response.json({count:0,next:null,results:[]});
  }
  if(req.url==='https://postlaunchkit.com/api/v1/submit'){
    assert.equal(req.method,'POST');
    const body=await req.json();
    assert.equal(body.contact,'review@glow.example.net');
    assert.equal(body.category,'design-media');
    editorial.push('kit');
    return Response.json({id:'2aac9e63-624d-4d82-8a2c-000000000001',status:'pending_review'},{status:202});
  }
  if(req.url.startsWith('https://launchsignal.ai/api/v1/products')){
    assert.equal(req.method,'POST');
    const body=await req.json();
    assert.equal(body.email,'contact@glow.example.net');
    if(req.url.endsWith('?dry_run=1')){
      assert.equal(body.dry_run,true);
      editorial.push('check');
      return Response.json({ok:true,dry_run:true,would_accept:true,would_flag:false});
    }
    assert(!('dry_run' in body));
    editorial.push('signal');
    return Response.json({ok:true,status:'pending',slug:'glow'},{status:201});
  }
  if(req.url==='https://built.indie.pit.world/api/v1/search?q=job.example.net&limit=5&facets=0'){
    assert.equal(req.method,'GET');
    return Response.json({query:{q:'job.example.net'},total:0,products:[]});
  }
  if(req.url==='https://built.indie.pit.world/api/v1/products'){
    assert.equal(req.method,'POST');
    assert.deepEqual(await req.json(),{url:'https://job.example.net/'});
    indiePosts++;
    return Response.json({product:{slug:'job',url:'https://job.example.net/'}},{status:201});
  }
  if(req.url==='https://built.indie.pit.world/p/job'){
    return new Response('<a href="https://job.example.net/">Job</a>',{headers:{'content-type':'text/html'}});
  }
  if(req.url==='https://curlship.com/api/listings?q=job.example.net&limit=10'){
    assert.equal(req.method,'GET');
    return Response.json({ok:true,listings:[]});
  }
  if(req.url==='https://curlship.com/api/submit'){
    assert.equal(req.method,'POST');
    assert.deepEqual(await req.json(),{url:'https://job.example.net/',email:'admin@job.example.net'});
    curlPosts++;
    return Response.json({ok:true,listing:{id:45,url:'https://job.example.net/',tier:'free'}},{status:201});
  }
  if(req.url==='https://curlship.com/l/45'){
    return new Response('<a href="https://job.example.net/?ref=curlship" rel="nofollow">Job</a>',{headers:{'content-type':'text/html'}});
  }
  if(req.url==='https://nothumansearch.ai/site/plan.example.net'){
    if(promotionPosts)return mockHtml('<a href="https://plan.example.net/">Company</a>');
    return new Response('',{status:404});
  }
  if(req.url==='https://nothumansearch.ai/api/v1/submit'&&(await req.clone().json()).url==='https://plan.example.net/'){
    promotionPosts++;
    return new Response('',{status:201});
  }
  if(req.url==='https://nothumansearch.ai/api/v1/submit'){
    assert.equal(req.method,'POST');
    assert.deepEqual(await req.json(),{url:'https://job.example.net/'});
    scheduledPosts++;
    return new Response('',{status:202});
  }
  if(req.url==='https://nothumansearch.ai/site/job.example.net')return new Response('',{status:404});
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
async function api(path,p,expected=200){
  const res=await fetch(new URL('api/'+path,instance.address),{
    method:p?'POST':'GET',headers:{Authorization:'Bearer '+instance.token,'Content-Type':'application/json'},
    body:p?JSON.stringify(p):undefined
  });
  const result=await res.json();
  assert.equal(res.status,expected,path+' '+JSON.stringify(result));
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
  assert.equal((await api('quality/list',catalog)).total,201);
  const pr=await api('projects',{url:'https://vendor.example.org/'});
  assert.equal(pr.title,'Indoor Playground');
  const project={project_id:pr.id};
  const inventoryScope={...project,target:'https://vendor.example.org/'};
  await api('industry/profile',{...inventoryScope,action:'save',confirm:true,revision:0,
    fields:{brand:'Play Co',tagline:'',description:'',products:'Playground',company:'',logo:''}});
  const inventoryRow=(await api('industry/list',inventoryScope)).rows[0];
  await api('industry/book',{...inventoryScope,action:'create',host:inventoryRow.host,entry:inventoryRow.entry,
    alias:'测试业务组',status:'ready',method:'company',policy:'unknown',confirm:true});
  assert.equal((await api('industry/list',inventoryScope)).book[0].action,'linked');
  const sync=await api('github/sync',{...project,target:'https://vendor.example.org/'});
  assert(!sync.error&&sync.items.some(x=>x.flags.includes('cross')));
  assert.equal(sync.sources.length,4);
  assert.equal(sync.items.filter(x=>x.guide).length,20);
  const manual=sync.items.find(x=>x.key==='inuidea.com');
  const handoff=await api('github/receipt',{project_id:1,target:'https://old.example.org/',
    url:manual.url,entry:manual.guide.entry,revision:sync.revision,reviewed:manual.guide.date,confirm:true,submitted:true});
  assert.equal(handoff.state,'pending');
  const recorded=await api('projects/1');
  assert.equal(recorded.resources.find(x=>x.url===manual.guide.entry).task_state,'pending');
  assert.equal(recorded.assets.length,0);
  const robo=sync.items.find(x=>x.key==='robodebut.com');
  const targetHome='https://robo-demo.org/';
  const roboId=(await api('projects',{url:targetHome})).id;
  const baseRobo={project_id:roboId,target:targetHome,revision:sync.revision,url:robo.url,entry:robo.guide.entry,
    reviewed:robo.guide.date,confirm:true};
  const applyRobo={...baseRobo,permission:true,ownMailbox:true,checkedDuplicate:true,badgeVisible:true,
    email:'contact@robo-demo.org',profile:{name:'Sample',tagline:'Simple example',description:'Test a proposed listing in the local suite.',category:'others'}};
  for(home of ['',badge.replace('href=', 'rel="nofollow" href='),'<template>'+badge+'</template>',
    '<div hidden>'+badge+'</div>',badge.replace('badge.svg','other.svg'),'<meta name="robots" content="none">'+badge]){
    assert.equal((await api('github/badge',baseRobo)).ready,false,home);
    await api('github/robodebut',applyRobo,400);
  }
  home=badge;
  assert.equal((await api('github/badge',baseRobo)).ready,true);
  for(const change of [{permission:false},{confirm:false},{checkedDuplicate:false},{ownMailbox:false},{badgeVisible:false},
      {entry:'https://robo-demo.org/'},{revision:'stale'},{target:'https://other.org/'},{email:''},{profile:{}}]){
    await api('github/robodebut',{...applyRobo,...change},400);
  }
  assert.equal(roboPosts,0);
  const set=await Promise.allSettled([api('github/robodebut',applyRobo),api('github/robodebut',applyRobo)]);
  assert.equal(set.filter(x=>x.status==='fulfilled').length,1,JSON.stringify(set.map(x=>x.reason?.message)));
  assert.equal(roboPosts,1);
  const rview=await api('projects/'+roboId);
  assert.equal(rview.assets.length,0);
  assert(!/contact@robo-demo|test-private-robo|ignore-me/.test(JSON.stringify([rview,set])));
  const rt=rview.resources.find(r=>r.name==='RoboDebut');
  assert.equal(rt.task_state,'pending');
  assert(JSON.parse(rt.outcome_json).hasReceipt);
  const statusBody={...baseRobo,task_id:rt.task_id};
  await api('github/robo-status',{...statusBody,project_id:1,target:'https://old.example.org/'},400);
  assert.equal(statusChecks,0);
  assert(!(await api('github/robo-status',statusBody)).listing);
  await api('github/robodebut',applyRobo,400);
  assert.equal(roboPosts,1);
  const collection=await api('quality/prospects',{...project,target:pr.url});
  assert.equal(collection.total,835);assert.equal(collection.items.length,835);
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
  assert.equal((await api('quality/list',catalog)).total,202);
  assert.equal((await api('industry/list',inventoryScope)).profile.fields.brand,'Play Co');
  assert.equal((await api('industry/list',inventoryScope)).book[0].alias,'测试业务组');
  roboState='approved';
  const approved=await api('github/robo-status',statusBody);
  assert.equal(approved.listing,'https://robodebut.com/p/local-example');
  assert.equal((await api('projects/'+roboId)).assets.length,0);
  assert.equal((await api('verify',{task_id:rt.task_id,live_url:approved.listing})).links.length,1);
  assert.equal(roboPosts,1);assert.equal(statusChecks,2);
  const retryTarget='https://robo-timeout.org/';
  const once={...applyRobo,project_id:(await api('projects',{url:retryTarget})).id,target:retryTarget};
  assert.equal((await api('github/robodebut',once)).outcome,'uncertain');
  await api('github/robodebut',once,400);
  await instance.tick();
  assert.equal(roboPosts,2);
  console.log('workerd + D1: RoboDebut badge, single-use grant, private receipt across restart, review and backlink proof passed');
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
  const scheduled=await api('projects',{url:'https://job.example.net/'});
  const taskParams={project_id:scheduled.id,target:scheduled.url,entry:'https://nothumansearch.ai/',confirm:true,permission:true};
  await api('import',{...taskParams,items:[{url:taskParams.entry,name:'Not Human Search',category:'directory',fee:'free'}]});
  const entry=(await api('projects/'+scheduled.id)).resources.find(row=>row.url===taskParams.entry);
  const task=await api('recommendations/task',{...taskParams,id:entry.id});
  const preview=await api('platform/preview',{...taskParams,task_id:task.task_id,transport:'api'});
  await api('automation/settings',{...taskParams,enabled:true});
  await api('submissions/queue',{...taskParams,task_id:task.task_id,preview_id:preview.preview_id});
  const grant={...taskParams,entry:'https://curlship.com/',email:'admin@job.example.net'};
  const queued=await api('curlship/queue',grant);
  await api('submissions/cancel',{project_id:scheduled.id,task_id:queued.task_id,confirm:true});
  const batch=await api('submissions/directories',{project_id:scheduled.id,target:scheduled.url,confirm:true,permission:true,
    items:[{entry:grant.entry,email:grant.email},{entry:'https://built.indie.pit.world/'}]});
  assert.equal(batch.count,2);
  assert.equal(indiePosts,0);
  await instance.close();instance=await start(options);
  assert.equal(curlPosts,0);
  assert.equal(scheduledPosts,0);
  await instance.tick();
  await instance.tick();
  assert.equal(scheduledPosts,1);
  const submitted=await api('projects/'+scheduled.id);
  assert.equal(submitted.automation.summary.submissions[0].state,'pending');
  assert.equal(curlPosts,1);
  assert.equal(submitted.automation.summary.submissions[1].state,'verified');
  assert.equal(indiePosts,1);
  assert.equal(submitted.automation.summary.submissions[2].state,'verified');
  assert.equal(submitted.automation.history[0].processed,3);
  assert.equal(submitted.automation.history[0].verified,2);
  assert.equal(submitted.assets.length,2);
  assert.equal(submitted.assets.find(a=>a.live_url==='https://curlship.com/l/45').attr,'nofollow');
  assert(!JSON.stringify(submitted).includes(grant.email));
  const glow=await api('projects',{url:'https://glow.example.net/'});
  const params={project_id:glow.id,target:glow.url,confirm:true,permission:true};
  await api('automation/settings',{...params,enabled:true});
  const product={name:'Glow',description:'Illustrate a holiday postcard in a web browser.'};
  await api('submissions/directories',{...params,items:[
    {entry:'https://postlaunchkit.com/directory/submit/',email:'review@glow.example.net',
      profile:{...product,category:'design-media',tagline:'Draw in a web browser'}},
    {entry:'https://launchsignal.ai/',email:'contact@glow.example.net',profile:{...product,category:'Design'}},
    {entry:'https://listedstartups.com/docs/agents',
      profile:{...product,slug:'glow',category:'Image Tools',tagline:'Draw in a web browser'}}
  ]});
  await instance.close();instance=await start(options);
  assert.equal(editorial.length,0);
  await instance.tick();await instance.tick();
  assert.deepEqual(editorial,['kit','check','signal','listed']);
  const pending=await api('projects/'+glow.id);
  assert.equal(pending.automation.history[0].accepted,3);
  assert.equal(pending.automation.history[0].verified,1);
  assert.deepEqual(pending.assets.map(x=>x.live_url),['https://listedstartups.com/products/glow']);
  assert(!JSON.stringify(pending).includes('@glow.example.net'));
  const icon=await api('projects',{url:'https://icons.example.net/'});
  const grantIcon={project_id:icon.id,target:icon.url,confirm:true,permission:true};
  await api('automation/settings',{...grantIcon,enabled:true});
  await api('develif/queue',{...grantIcon,entry:'https://develif.com/',email:'team@icons.example.net',
    profile:{name:'Icons',description:'Create icons in the browser for free.',category:'Design & Creative'}});
  await instance.close();instance=await start(options);
  assert.equal(sitePosts,0);await instance.tick();await instance.tick();
  const live=await api('projects/'+icon.id);
  assert.equal(sitePosts,1);
  assert.deepEqual(live.assets.map(a=>a.live_url),['https://develif.com/s/icons']);
  const atlas=await api('projects',{url:'https://atlas.example.net/'});
  const scope={project_id:atlas.id,target:atlas.url,permission:true,confirm:true};
  await api('automation/settings',{...scope,enabled:true});
  const profile={name:'Atlas Studio',tagline:'Build a map of your designs.',
    description:'Atlas Studio is an AI-powered tool for organizing design projects into a searchable digital map.'};
  const pair=await api('submissions/directories',{...scope,items:[
    {entry:listOrigin+'submit',profile:{...profile,category:'design'}},
    {entry:'https://neuronfeed.com/agents/submit',email:'review@atlas.example.net',profile}]});
  await instance.close();instance=await start(options);
  await instance.tick();await instance.tick();
  const results=await api('projects/'+atlas.id);
  assert.equal(listSubmits,1);assert.equal(neuronSubmits,1);
  assert(!JSON.stringify(results).includes('local-receipt-only'));
  assert.equal(results.assets[0].live_url,listOrigin+'tools/atlas');
  assert.equal((await api('neuronfeed/check',{...scope,profile})).public_url,'https://neuronfeed.com/startups/atlas');
  await instance.close();instance=await start(options);
  const receipt=await api('listicle/receipt',{...scope,task_id:pair.tasks.find(x=>x.entry===listOrigin+'submit').task_id});
  assert.equal(receipt.token,'local-receipt-only');
  const promo=await api('projects',{url:'https://plan.example.net/'});
  const grant37={project_id:promo.id,target:promo.url,confirm:true};
  await api('promotion/start',{...grant37,daily:1,permission:true,items:[{entry:'https://nothumansearch.ai/'}]});
  await api('automation/run',grant37);
  assert.equal(promotionPosts,0);
  await instance.close();instance=await start(options);
  await instance.tick();await instance.tick();
  assert.equal(promotionPosts,1);
  const summary37=(await api('projects/'+promo.id)).promotion;
  assert.equal(summary37.remaining,0);
  assert.equal(summary37.today.verified,1);
  await api('automation/settings',{...grant37,enabled:false});
  assert.equal((await api('projects/'+promo.id)).promotion.enabled,false);
  const rssProject=await api('projects',{url:'https://rss-demo.org/'});
  const scope40={project_id:rssProject.id,target:rssProject.url,confirm:true,permission:true};
  const {articles}=await api('rssamp/preview',{...scope40,links:[rssProject.url+'guide/']});
  const long40=await api('rssamp/preview',{...scope40,links:[rssProject.url+'long/']});
  const excerpt40=long40.articles[0].summary;
  assert(excerpt40.startsWith('A detailed')&&excerpt40.endsWith('.')&&excerpt40.length<=700&&excerpt40.length>500);
  assert.equal(articles[0].summary,articleText+' Test the seal before filling.');
  assert.equal(articles[0].title,'Coffee beans & valves');
  await api('promotion/start',{...scope40,daily:1,items:[{entry:'https://rssamp.com/submit',email:'editor@rss-demo.org',
    profile:{name:'Coffee bean packaging',description:articleText,articles,publishFeed:true}}]});
  await instance.tick();await instance.tick();
  const snapshot=await fetch(new URL(new URL(rssPayload.url).pathname,instance.address));
  assert.equal(snapshot.status,200);
  const rssXml=await snapshot.text();
  assert(rssXml.includes('Coffee beans &amp; valves')&&rssXml.includes('cover.webp')&&!rssXml.includes('editor@'));
  assert.equal((await api('projects/'+rssProject.id)).assets[0].attr,'follow');
  console.log('workerd + D1: RSSAmp production markup, feed XML and rich dofollow verification passed');
  console.log('workerd + D1: promotion survived restart, manual check preserved first run, verified once, revoked with timer');
  console.log('workerd + D1: real HTML parser, directory grants and encrypted receipt recovery across restart');
  console.log('workerd + D1: DevElif HTML search and evidence verified across restart');
  console.log('workerd + D1: three reviewed products, two pending receipts, one verified Listed Startups link passed');
  console.log('workerd + D1: authorized scheduled delivery survived restart and ran once');
  console.log('workerd + D1: upgrade from schema 0007, preserved tasks, HTML scan, approval, matching, checked project leads, project scheduling, cron, restart passed');
  const clean=migrations();
  clean.push({file:'factory-test',statements:[
    "INSERT INTO projects(id,url,title) VALUES(515,'https://mewepak.com/','Mewepak')",
    "INSERT INTO project_automation(project_id,enabled) VALUES(515,1)",
    "INSERT INTO factory_watch(project_id,target,enabled,revision,daily_override) VALUES(515,'https://mewepak.com/',1,'free',8)",
    ...Array.from({length:7},(_,i)=>"INSERT INTO promotion_log(reservation,project_id,revision,entry,kind) VALUES('old-"+i+"',515,'batch','https://earlier"+i+".org/','attempt')")
  ]});
  await instance.close();
  instance=await start({...options,files:clean});
  const watch=()=>api('promotion/factory-run',{target:'https://mewepak.com/',project_id:515,confirm:true,permission:true});
  for(const mode of ['nofollow','duplicate','blocked','ok','ok']){
    factoryMode=mode;
    const report=await watch();
    if(mode==='ok'&&!factoryBody)throw Error(JSON.stringify((await api('projects/515')).promotion.factory.snapshot));
    if(mode!=='ok')assert.equal(report.processed,0);
  }
  assert.equal(factoryPosts,1);
  const fields=new URLSearchParams(factoryBody);
  assert.equal(fields.get('website'),'https://mewepak.com/');
  assert(fields.get('description').length>500&&fields.get('image_url').endsWith('.webp'));
  const finish=(await api('projects/515')).promotion;
  assert.equal(finish.today.pending,1);
  assert.equal(finish.today.used,8);
  assert.equal(finish.factory.snapshot.rows.find(r=>r.key==='second-demo.org').state,'quota');
  console.log('workerd: discovery, rejection, two lookups, product photo, same-site POST and no replay passed');
}finally{
  await instance?.close();
  rmSync(dir,{recursive:true,force:true,maxRetries:5});
}
