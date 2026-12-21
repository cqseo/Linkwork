import {fixture,page} from './harness.mjs';
import {pushURL,sellerBrowser} from '../data/seller-cloud.mjs';
import assert from 'node:assert/strict';
const target='https://mewepak.com/',scope={project_id:1,target,confirm:true,permission:true},site='exporthub';
const login={site,mode:'login',policy:true,unique:true,publish:true,fields:{password:'demo-Only-Pass!123'}};
const registration={...login,mode:'register',terms:true,fields:{company:'Example Name',name:'Demo Person'}};
const id='test-session',targetId='test-tab';
const view='https://live.browser.run/ui/view?mode=tab&wss=live.browser.run/api/devtools/browser/session/page/target?jwt=fixture-only';
const verify={state:'verify',view,next:'afterRegister',kind:'email'};
async function setup(){
  const {env,app,api,db,urls,requests}=await fixture();
  urls.set(target,()=>page('Mewepak','Manufacturing',''));
  await api('projects',{url:target});
  db.exec("INSERT OR REPLACE INTO project_automation(project_id,enabled) VALUES(1,1);INSERT INTO factory_watch(project_id,target,revision,enabled,daily_override) VALUES(1,'https://mewepak.com/','factory',1,8)");
  const calls=[],closed=[],answers=[];
  env.BROWSER={
    script:async(code,options)=>{
      calls.push({code,options});
      const result=answers.shift();
      if(result instanceof Error)throw result;
      if(result instanceof Response)return result;
      return Response.json({success:true,result},{headers:{'cf-browser-session-id':id,'cf-browser-target-id':targetId}});
    },closeSession:async value=>closed.push(value)
  };
  const call=(op,p={},status=200)=>api('promotion/'+op,{...scope,...p},status);
  const home=()=>page('Mewepak','','<a href="tel:+8613800000001">Phone</a><a href="https://wa.me/8613800000001">Chat</a><a href="mailto:sales@mewepak.com">Mail</a>');
  urls.set(target,home);urls.set(target+'contact/',home);
  await call('cloud-sync');
  const row=()=>db.prepare("SELECT * FROM supplier_runs WHERE site='exporthub'").get();
  const tick=async()=>{
    const jobs=[];await app.scheduled({cron:'*/5 * * * *'},env,{waitUntil:x=>jobs.push(x)});await Promise.all(jobs);
  };
  return {env,call,db,urls,requests,api,calls,closed,answers,row,tick};
}
{
  const {call,db,urls,api,calls,closed,answers,row,tick,requests}=await setup();
  await call('cloud-start',{...registration,terms:false},400);
  await call('cloud-start',{...registration,fields:{...registration.fields,otp:'1234'}},400);
  await call('cloud-start',{...login,site:'unknown'},400);
  await call('cloud-start',{...login,publish:false},400);
  await call('push-on',{endpoint:'https://elsewhere.org/'}).then(r=>assert(!r.ok));
  assert((await call('push-key')).key.length>50);
  await call('push-on',{endpoint:'https://elsewhere.org/'},400);
  const endpoint='https://fcm.googleapis.com/fcm/send/dummy-credential';
  urls.set(endpoint,()=>new Response(null,{status:201}));
  assert((await call('push-on',{endpoint})).ok);
  db.exec("UPDATE browser_gate SET until_at=datetime('now','+2 hours')");
  assert.equal((await call('cloud-start',registration)).phase,'queued');
  assert(!row().vault.includes('Only-Pass'));
  await tick();assert.equal(calls.length,0);
  await call('cloud-start',registration,400);
  db.exec("UPDATE browser_gate SET until_at='2000-01-01'");
  answers.push(verify);
  await tick();
  assert.equal(row().phase,'verify');
  assert.equal(row().notice,'email-sent');
  assert.equal(requests.find(v=>v.u===endpoint).options.body.length,0);
  assert(!JSON.stringify(row()).includes('fixture-only'));
  const visible=JSON.stringify(await api('projects/1'));
  for(const privateData of ['Only-Pass',id,'fixture-only','dummy-credential','Demo Person','13800000000'])assert(!visible.includes(privateData));
  assert.equal(calls.length,1);assert.equal(closed.length,0);
  const job={site,revision:row().revision};
  await call('cloud-view',{...job,revision:'bad'},400);
  assert.equal((await call('cloud-view',job)).view,view);
  await call('seller-event',{...job,phase:'signed'},400);
  const url='https://www.exporthub.com/product/coffee-bag/';
  urls.set(url,()=>page('Pouches','','<a href="'+target+'">Company website</a>'));
  answers.push({state:'ready'},{state:'accepted',url});
  const resumed=await Promise.allSettled([call('cloud-resume',job),call('cloud-resume',job)]);
  assert(resumed.some(v=>v.value?.phase==='proof'),JSON.stringify(resumed));
  assert.equal(calls.length,3);
  assert.equal(calls[1].options.sessionId,id);assert.equal(calls[2].options.targetId,targetId);
  assert.equal(calls[1].options.keepAlive,undefined);
  assert(!calls[2].code.includes('Only-Pass'));
  assert.equal(row().vault,null);
  assert.equal(db.prepare("SELECT status FROM supplier_accounts WHERE site='exporthub'").get().status,'verified');
  assert.equal(db.prepare('SELECT count(*) n FROM promotion_log').get().n,1);
  assert.equal(db.prepare('SELECT attr FROM assets').get().attr,'follow');
  assert.deepEqual(closed,[id]);await tick();assert.equal(calls.length,3);
}
{
  const {call,answers,db,tick,calls,row,closed}=await setup();
  answers.push(new Response(null,{status:429,headers:{'Retry-After':'80'}}));
  assert.equal((await call('cloud-start',login)).phase,'queued');
  await tick();assert.equal(calls.length,1);
  db.exec("UPDATE browser_gate SET until_at='2000-01-01'");
  answers.push({...verify,next:'afterLogin',kind:'captcha'});
  await tick();
  await call('cloud-cancel',{site,revision:row().revision});
  assert.equal(row().vault,null);assert.deepEqual(closed,[id]);
  await call('cloud-view',{site,revision:row().revision},400);
}
{
  const {call,answers,db,tick,calls,row}=await setup();
  answers.push({...verify,view:'https://evil.org/ui/view?mode=tab&wss=live.browser.run/api'});
  assert.equal((await call('cloud-start',registration)).phase,'layout');
  assert.equal(row().vault,null);
  await call('cloud-start',registration,400);
  answers.push({...verify,kind:'captcha',next:'afterLogin'});
  await call('cloud-start',login);
  db.exec("UPDATE supplier_runs SET handoff_until='2000-01-01'");
  await tick();assert.equal(row().phase,'expired');assert.equal(row().vault,null);
  answers.push({state:'ready'},Error('connection closed during send'));
  await call('cloud-start',login);
  assert.equal(row().phase,'reserved');await tick();assert.equal(calls.length,4);
  await call('cloud-start',login,400);
}
{
  const {call,db,tick,calls,row}=await setup();
  db.exec("UPDATE browser_gate SET until_at=datetime('now','+2 hours')");
  await call('cloud-start',registration);
  db.exec('UPDATE project_automation SET enabled=0');
  await tick();assert.equal(row().vault,null);assert.equal(calls.length,0);
}
{
  const {call,db,tick,calls,answers,row,urls}=await setup();
  const getAccounts=()=>db.prepare('SELECT site,box,revision FROM supplier_accounts ORDER BY site').all();
  const accounts=getAccounts();
  assert.equal(accounts.length,2);
  assert.equal((await call('cloud-status')).info.mobile,'13800000001');
  await call('cloud-sync');
  await tick();assert.deepEqual(getAccounts(),accounts);assert.equal(calls.length,0);
  await call('cloud-start',{...registration,fields:{...registration.fields,password:'manual-test-123'}},400);
  await call('cloud-start',{...login,fields:{}},400);
  db.exec(`UPDATE browser_gate SET until_at=datetime('now','+2 hours');
    UPDATE supplier_setup SET contact='Test Rep',title='Ms',permission='both-v1',approved_at=CURRENT_TIMESTAMP,next_check=CURRENT_TIMESTAMP`);
  await tick();await tick();
  assert.equal(calls.length,0);
  assert.equal(db.prepare("SELECT count(*) n FROM supplier_runs WHERE phase='queued'").get().n,2);
  assert.equal(db.prepare('SELECT permission FROM supplier_setup').get().permission,null);
  db.exec("UPDATE browser_gate SET until_at='2000-01-01'");
  answers.push({state:'fields',authenticated:true},{state:'fields',authenticated:true});
  await tick();await tick();
  const readJob=({code})=>JSON.parse(code.slice(code.lastIndexOf('({page,context},')+16,-1));
  const jobs=calls.map(readJob);
  const ec=jobs.find(j=>j.site==='ec21').profile,ex=jobs.find(j=>j.site===site).profile;
  assert.equal(ec.area+ec.phone,ex.mobile);assert.equal(ec.member,'mewepak');
  assert.equal(ec.name,ex.name);assert.equal(ex.email,'sales@mewepak.com');
  assert.notEqual(ec.password,ex.password);assert.equal(ec.password.length,12);assert.equal(ex.password.length,16);
  for(const pass of [ec.password,ex.password]){
    assert(!JSON.stringify([getAccounts(),await call('cloud-status'),row()]).includes(pass));
  }
  answers.push({state:'loginFailed'});
  await call('cloud-start',{...login,fields:{}});
  assert.equal(readJob(calls.at(-1)).profile.password,ex.password);
  await tick();assert.equal(calls.length,3);
  db.exec("UPDATE supplier_accounts SET box=(SELECT box FROM supplier_accounts WHERE site='ec21') WHERE site='exporthub'");
  await call('cloud-start',{...login,fields:{}},400);
  assert.equal(calls.length,3);
}
{
  const {db,tick,urls,calls}=await setup();
  urls.set(target+'contact/',()=>page('Mewepak','','<script>sales@mewepak.com</script>'));
  db.exec("UPDATE supplier_setup SET permission='both-v1',contact='Test Rep',title='Mr',approved_at=CURRENT_TIMESTAMP,next_check=CURRENT_TIMESTAMP");
  await tick();assert.equal(calls.length,0);
  assert.equal(db.prepare('SELECT count(*) n FROM supplier_runs').get().n,0);
  db.exec('UPDATE project_automation SET enabled=0');
  assert.equal(db.prepare('SELECT permission FROM supplier_setup').get().permission,null);
}
{
  const {call,db,calls,tick}=await setup();
  const batch={...registration,both:true,fields:{name:'Test Rep',title:'Ms'}};
  await call('cloud-batch',{...batch,terms:false},400);
  await call('cloud-batch',{...batch,fields:{...batch.fields,password:'fake'}},400);
  await call('cloud-batch',{...batch,fields:{name:'Test Rep'}},400);
  assert.equal(db.prepare('SELECT count(*) n FROM supplier_runs').get().n,0);
  assert.equal((await call('cloud-batch',batch)).queued.length,2);
  await call('cloud-batch',batch,400);
  assert.equal(db.prepare("SELECT count(*) n FROM supplier_runs WHERE phase='queued'").get().n,2);
  db.exec('UPDATE project_automation SET enabled=0');
  await tick();assert.equal(calls.length,0);
}
{
  const {call,db,tick,calls,answers}=await setup();
  await call('cloud-batch',{...registration,both:true,fields:{name:'Mewepak Team',title:'Mr'}},400);
  db.exec(`UPDATE browser_gate SET until_at=datetime('now','+15 hours');
    UPDATE supplier_setup SET contact='Mewepak Team',title=NULL,permission='both-v1',approved_at=CURRENT_TIMESTAMP,next_check=CURRENT_TIMESTAMP`);
  await tick();await tick();
  assert.equal(calls.length,0);
  assert.equal(db.prepare("SELECT count(*) n FROM supplier_runs WHERE phase='queued' AND mode='register' AND vault IS NOT NULL").get().n,2);
  db.exec("UPDATE browser_gate SET until_at='2000-01-01'");
  answers.push({...verify,kind:'captcha'},{...verify,kind:'contact'});
  await tick();await tick();assert.equal(calls.length,1);
  const first=db.prepare("SELECT * FROM supplier_runs WHERE phase='verify'").get();
  await call('cloud-cancel',{site:first.site,revision:first.revision});
  await tick();assert.equal(calls.length,2);
  const jobs=calls.map(({code})=>JSON.parse(code.slice(code.lastIndexOf('({page,context},')+16,-1)));
  for(const job of jobs){
    assert.equal(job.profile.name,'Mewepak Team');assert.equal(job.profile.team,true);
    assert(!job.profile.title);assert.equal(job.step,'register');
  }
  assert.notEqual(jobs[0].site,jobs[1].site);
  assert.equal(db.prepare("SELECT notice FROM supplier_runs WHERE phase='verify'").get().notice,'contact');
}
{
  let cdp=false;
  const page={url:()=> 'https://www.exporthub.com/member/login',title:async()=> 'Just a moment...',setDefaultTimeout(){}};
  const context={newCDPSession:async p=>{assert.equal(p,page);return {send:async(name,opts)=>{assert.equal(name,'Cloudflare.getLiveView');assert.equal(opts.mode,'tab');cdp=true;return {devtoolsFrontendUrl:view}},detach:async()=>{}}}};
  const actual=await sellerBrowser({page,context},{site:'exporthub',cfg:{register:'https://www.exporthub.com/signup.html',login:page.url(),product:'https://www.exporthub.com/member/products/add'},step:'login'});
  assert(cdp&&actual.state==='verify'&&actual.next==='login');
  assert(!pushURL('https://fcm.googleapis.com.fake.test/fcm/send/bad'));
}
console.log('Cloud seller: encrypted queue, gate, push delivery, Live View isolation, same-tab resume, single POST, proof, expiry, cancellation and no replay passed');
