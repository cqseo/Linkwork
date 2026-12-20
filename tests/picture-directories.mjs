import assert from 'node:assert/strict';
import {fixture,page} from './harness.mjs';
const target='https://atlasstudio.org/',pr={project_id:1,target},grant={...pr,confirm:true,permission:true};
const brand={name:'Atlas Studio',tagline:'Compare layouts for a product catalog',
  description:'Atlas Studio helps small teams compare their photo layouts side by side before publishing a product catalog.'};
const logo=target+'brand.png';
const pi='https://promoteindex.com/',tech='https://techtools.cz/',az='https://azn8.com/';
const pPost=pi+'api/v1/projects',tPost=tech+'launchpad-api/tools',aPost=az+'api/v1/listings';
const pFind=pPost+'?q=atlasstudio.org&limit=20',mine=aPost+'?mine=1&limit=20&page=1',live=aPost+'?q=atlasstudio.org&limit=20';
const tFind=protocol=>tPost+'?url='+encodeURIComponent(protocol+'://atlasstudio.org/');
const approve=[
  {entry:pi+'agents',profile:{...brand,logo,category:'business',builder:'codex'}},
  {entry:tech+'tools/launchpad/',profile:{...brand,logo,category:'creative'}},
  {entry:az+'submit',profile:{...brand,category:'design'}}
];
const aRow={slug:'atlas-studio',status:'live',website_url:target,url:az+'listing/atlas-studio'};
const tRow={url:target,id:441,listing_url:tech+'launchpad-api/listing/441-atlas-studio'};
const pRow={slug:'atlas-studio',url:target};
const result=(body,status=200)=>()=>Response.json(body,{status});
const pageOf=(items=[])=>result({ok:true,offset:0,total:items.length,count:items.length,items,next:null});
const azPage=(listings=[])=>result({page:1,total:listings.length,listings});
async function setup(){
  const f=await fixture(),{api,urls,requests,db,app,env}=f;
  urls.set(target,()=>page('Atlas Studio','Catalog design tool for small companies'));
  urls.set(pFind,pageOf());urls.set(mine,azPage());urls.set(live,azPage());
  for(const v of ['http','https'])urls.set(tFind(v),result({success:true,data:[],meta:{total:0}}));
  urls.set(pPost,result({ok:true,project:pRow,editKey:'private-pi-key'},201));
  urls.set(tPost,result({success:true,data:tRow,manage_key:'private-tech-key'},201));
  urls.set(aPost,result(aRow,201));
  const proof=(rel='')=>()=>page('Atlas','','<a href="'+target+'" rel="'+rel+'">Website</a>');
  urls.set(pi+'p/atlas-studio',proof('nofollow ugc'));urls.set(tRow.listing_url,proof('nofollow ugc'));urls.set(aRow.url,proof());
  await api('projects',{url:target});await api('automation/settings',{...grant,enabled:true});
  const bind=()=>{env.AZN8_API_KEY='azn-private-test';env.AZN8_TARGET=target};
  const posts=()=>requests.filter(r=>r.method==='POST');
  const queue=(items,code=200)=>api('submissions/directories',{...grant,items},code);
  const tick=async()=>{
    db.exec("UPDATE project_automation SET next_run=CURRENT_TIMESTAMP;UPDATE execution_plans SET updated=datetime('now','-2 hours')");
    const jobs=[];await app.scheduled({},env,{waitUntil:p=>jobs.push(p)});await Promise.all(jobs);
  };
  return {...f,bind,posts,queue,tick,read:()=>api('projects/1')};
}
{
  const {api,bind,queue,read,env,posts,tick,requests,db}=await setup();
  await queue([{...approve[0],profile:{...approve[0].profile,pricing:'invalid'}}],400);
  await queue(approve,400);assert.equal((await read()).resources.length,0);
  bind();env.AZN8_TARGET='https://elsewhere.org/';await queue(approve,400);bind();
  for(const key of ['azn8','techtools','promoteindex'])assert.equal((await api(key+'/check',pr)).state,'absent');
  assert(!requests.some(r=>r.options?.headers?.Authorization));
  for(const patch of [{description:'short'},{logo:'https://elsewhere.org/image.jpg'},{builder:'unknown'},{tagline:'admin@atlasstudio.org'},{editKey:'reject'}])
    await queue([{...approve[0],profile:{...approve[0].profile,...patch}}],400);
  await queue([{...approve[1],email:'private@atlasstudio.org'}],400);
  await queue([{...approve[2],profile:{...approve[2].profile,logo}}],400);
  const email='sales@atlasstudio.org';
  for(const pricing of ['contact','paid','freemium'])await queue([{...approve[0],profile:{...approve[0].profile,pricing}}],400);
  for(const pricing of ['free','open-source'])await queue([{...approve[0],email,profile:{...approve[0].profile,pricing}}],400);
  const records=await queue([{...approve[0],email,profile:{...approve[0].profile,pricing:'contact'}},...approve.slice(1)]);assert.equal(posts().length,0);
  await tick();await tick();
  assert.equal(posts().length,3);
  const body=path=>JSON.parse(posts().find(x=>x.u===path).options.body);
  assert.deepEqual(body(pPost),{url:target,name:brand.name,tagline:brand.tagline,description:brand.description,category:'business',
    heardAbout:{source:'website'},builtWith:['codex'],pricing:'contact',contactEmail:email,selectiveEmails:false,logoUrl:logo});
  assert.deepEqual(body(tPost),{url:target,...brand,category:'creative',submitted_by:'Linkwork',logo_url:logo});
  assert.deepEqual(body(aPost),{website_url:target,...brand,categories:['design']});
  assert.deepEqual(requests.filter(r=>r.options?.headers?.Authorization).map(r=>r.u),[mine,aPost]);
  const view=await read();
  assert.equal(view.assets.length,3);assert.equal(view.assets.find(a=>a.live_url===aRow.url).attr,'follow');
  assert.equal(view.assets.filter(a=>a.attr==='nofollow ugc').length,2);
  assert(!/private-pi|private-tech|azn-private/.test(JSON.stringify([view,db.prepare('SELECT * FROM platform_attempts').all()])));
  const task_id=records.tasks.find(t=>t.entry===approve[1].entry).task_id;
  const scope={...pr,task_id,confirm:true};
  assert.equal((await api('techtools/receipt',scope)).token,'private-tech-key');
  await api('promoteindex/receipt',scope,400);await api('listicle/receipt',scope,400);
  await queue(approve,400);
}
{
  const {api,bind,urls,read,posts,tick}=await setup();bind();
  urls.set(pFind,pageOf([pRow]));
  urls.set(mine,azPage([{...aRow,status:'archived'}]));
  urls.set(tFind('https'),result({success:true,data:[{...tRow,listing_url:'https://elsewhere.org/441-atlas'}],meta:{total:1}}));
  await api('promotion/start',{...grant,daily:3,items:approve});await tick();await tick();
  assert.equal(posts().length,0);
  const view=await read();assert.equal(view.assets.length,1);
  assert.equal(view.promotion.today.existing,1);assert.equal(view.promotion.today.blocked,2);
}
{
  const {api,urls,posts,read,tick,requests}=await setup();
  urls.set(pPost,result({error:{code:'submission_queue',details:{queue:{ticketId:'secret-ticket'}}}},429));
  urls.set(tPost,result({success:true,data:{...tRow,url:'https://elsewhere.org/'},manage_key:'secret-test'},201));
  await api('promotion/start',{...grant,daily:2,items:approve.slice(0,2)});
  const initial=await read();await api('promotion/run',{...grant,revision:initial.promotion.revision});await tick();
  const view=await read();
  assert.equal(posts().length,2);assert.equal(view.assets.length,0);
  assert.equal(view.promotion.today.attention,1);assert.equal(view.promotion.today.pending,1);
  assert(!requests.some(r=>r.u.includes('elsewhere.org')));assert(!JSON.stringify(view).includes('secret-'));
}
console.log('Graphic directories: GET-only checks, grants, scoped credentials, no replay, receipts, direct links, queue and duplicate guards passed');

{
  const {db,queue,api,bind,read,posts,tick}=await setup();
  bind();await queue([approve[1]]);
  db.exec("UPDATE projects SET title='Flexible Packaging Manufacturer',description='Custom printed packaging' WHERE id=1");
  assert.equal((await read()).project.manufacturer,true);
  await api('promotion/start',{...grant,daily:1,items:[approve[2]]},400);
  await tick();assert.equal(posts().length,0);
  await queue([approve[2]],400);
  await queue([approve[0]]);await tick();
  assert.deepEqual(posts().map(r=>r.u),[pPost]);
}
