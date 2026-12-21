import {fixture,page} from './harness.mjs';
import {pushURL,sellerBrowser} from '../data/seller-cloud.mjs';
import assert from 'node:assert/strict';
const target='https://mewepak.com/',scope={project_id:1,target,confirm:true,permission:true},site='exporthub';
const login={site,mode:'login',policy:true,unique:true,publish:true,fields:{password:'demo-Only-Pass!123'}};
const registration={...login,mode:'register',terms:true,fields:{...login.fields,company:'Example Name',name:'Demo Person',mobile:'13800000000'}};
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
  let cdp=false;
  const page={url:()=> 'https://www.exporthub.com/member/login',title:async()=> 'Just a moment...',setDefaultTimeout(){}};
  const context={newCDPSession:async p=>{assert.equal(p,page);return {send:async(name,opts)=>{assert.equal(name,'Cloudflare.getLiveView');assert.equal(opts.mode,'tab');cdp=true;return {devtoolsFrontendUrl:view}},detach:async()=>{}}}};
  const actual=await sellerBrowser({page,context},{site:'exporthub',cfg:{register:'https://www.exporthub.com/signup.html',login:page.url(),product:'https://www.exporthub.com/member/products/add'},step:'login'});
  assert(cdp&&actual.state==='verify'&&actual.next==='login');
  assert(!pushURL('https://fcm.googleapis.com.fake.test/fcm/send/bad'));
}
console.log('Cloud seller: encrypted queue, gate, push delivery, Live View isolation, same-tab resume, single POST, proof, expiry, cancellation and no replay passed');
