// Runs inside Browser Run. Every invocation is bound to a specific page.
// No challenge answers, credentials, arbitrary HTML or cookies in results.
export async function sellerBrowser({page,context},job){
  const {cfg,site,step,profile,copy}=job,ec=site==='ec21';
  const allowed=new Set([cfg.register,cfg.login,cfg.product].map(u=>new URL(u).origin));
  const exact=url=>page.url()===url;
  const own=()=>{try{return allowed.has(new URL(page.url()).origin)}catch{return false}};
  let authenticated=false;
  const finish=state=>authenticated?{state,authenticated}:{state};
  const wait=async(kind,next)=>{
    if(!own())return finish('origin');
    const cdp=await context.newCDPSession(page);
    try{
      const {devtoolsFrontendUrl}=await cdp.send('Cloudflare.getLiveView',{mode:'tab',expiresInMs:240000});
      return {state:'verify',kind,next,authenticated,view:devtoolsFrontendUrl};
    }finally{await cdp.detach()}
  };
  const go=async url=>{
    if(![cfg.register,cfg.login,cfg.product].includes(url))throw Error('scope');
    await page.goto(url,{waitUntil:'domcontentloaded',timeout:11000});
    if(!own())throw Error('destination');
  };
  const q=selector=>page.locator(selector);
  const visible=async sel=>await q(sel).first().isVisible();
  const gate=async()=>/just a moment|security verification|attention required|checking your browser/i.test(await page.title())||
    await visible('iframe[src*="challenges.cloudflare.com"],.cf-turnstile');
  const challenge=async()=>await gate()||await visible('iframe[src*="captcha"],.g-recaptcha,.h-captcha,[data-sitekey],input[autocomplete=one-time-code]')||
    !!await q('input[name*=captcha],input[name*=verification_code]').count();
  const signed=async()=>await page.getByRole('link',{name:/^(?:sign out|log ?out|退出登录|安全退出|退出)$/i}).first().isVisible()||
    await page.getByRole('button',{name:/^(?:sign out|log ?out|退出登录|安全退出|退出)$/i}).first().isVisible();
  const safe=async locator=>await locator.evaluate(e=>{
    const f=e.form||e.closest('form');
    if(!f||f.method.toLowerCase()!=='post'||f.target&&f.target!=='_self'||f.querySelector('[formaction],[formtarget]'))return false;
    const a=new URL(f.action||location.href,location.href);
    return a.origin===location.origin&&!a.username&&!a.password&&!/pay|checkout|billing/i.test(a.pathname);
  });
  const pause=()=>page.waitForLoadState('domcontentloaded',{timeout:3500}).catch(()=>{});
  const sg=site==='suppliergo',tw=site==='tradewheel';
  const duplicate=()=>page.getByText(/already (?:registered|exists|in use|been taken)|手机号已注册|该手机号码?已被使用|账号已存在/i).first().isVisible();
  async function sms(){
    const mobile=q('input[name=mobile]:visible'),sending=page.getByRole('button',{name:'获取验证码',exact:true});
    if(await mobile.count()!==1||await sending.count()!==1||!await safe(mobile)||!await safe(sending)||
      !await mobile.evaluate(n=>n.form.action===location.href&&n.form.querySelector('input[name=smsCode]')&&
        !/付费|收费|支付|试用期/.test(n.form.innerText)&&!!n.form.querySelector('input[type=checkbox]')))return finish('layout');
    const urls=await page.evaluate(()=>[...document.links].map(a=>a.href));
    if(!urls.includes(cfg.terms)||!urls.includes(cfg.privacy))return finish('policy');
    const agree=mobile.locator('xpath=ancestor::form[1]').locator('input[type=checkbox]');
    if(await agree.count()!==1||!await agree.evaluate(n=>n.labels?.[0]?.innerText.includes('供应商服务条款')))return finish('policy');
    if(!await agree.isChecked())await agree.check();
    if(await mobile.inputValue()||!/^(?:1[3-9]\d{9})$/.test(profile.mobile))return finish('existing');
    await mobile.fill(profile.mobile);
    await mobile.blur();
    if(await duplicate())return finish('existing');
    if(!exact(cfg.register)||!await safe(sending)||await mobile.inputValue()!==profile.mobile||!await agree.isChecked())return finish('layout');
    if(await sending.isEnabled())await sending.click({timeout:2500});
    if(await duplicate())return finish('existing');
    return wait('sms','afterRegister');
  }
  async function tradeRegister(){
    const form=q('form[action*="/ajax/register-free"]');
    const get=s=>form.locator(s),btn=get('button[type=submit]');
    const correct=async()=>exact(cfg.register)&&await btn.count()===1&&await safe(btn)&&
      await form.evaluate(f=>f.action===location.origin+'/ajax/register-free'&&
        /terms of use, privacy policy, IPR and agree to receive emails related to our services/i.test(f.innerText)&&
        !/credit card|trial period|paid membership|billing address|upgrade|subscription|\$\s*\d/i.test(f.innerText)&&
        !f.querySelector('[type=checkbox]:checked')&&/^join now$/i.test(f.querySelector('button[type=submit]').innerText.trim()));
    if(!await correct())return finish('policy');
    const role=get('input[name=type][value=seller]'),country=get('select[name=country_id]'),chat=get('select[name=messenger_type]');
    if(!await role.isChecked())await form.getByText('Supplier',{exact:true}).click();
    await country.selectOption({label:'China'},{force:true});
    await chat.selectOption({label:'WhatsApp'});
    const choices=async()=>await role.isChecked()&&!await get('input[name=type][value=buyer]').isChecked()&&
      await country.evaluate(n=>n.selectedOptions[0]?.text.trim()==='China')&&
      await chat.evaluate(n=>n.selectedOptions[0]?.text.trim()==='WhatsApp');
    if(!await choices())return finish('identity');
    const fields={name:profile.name,company_name:profile.company,email:profile.email,
      phone_number:'+86'+profile.mobile,key_products:'Custom printed coffee bags, stand-up coffee pouches',
      password:profile.password};
    const split=get('input[placeholder*="WhatsApp" i]:visible');
    const separate=await split.count()===1;
    const whatsapp=separate?split:get('input[name=messenger_id]:visible');
    const validDial=()=>form.evaluate(f=>/\+86\b/.test(f.innerText));
    if(await whatsapp.count()!==1||!await correct()||await whatsapp.inputValue()||!await safe(whatsapp))return finish('layout');
    if(separate!==await validDial())return finish('identity');
    const number=separate?profile.mobile:'+86'+profile.mobile;
    await whatsapp.fill(number);
    for(const [name,value] of Object.entries(fields)){
      const input=get('input[name="'+name+'"]');
      if(!exact(cfg.register)||await input.count()!==1||!await safe(input)||await input.inputValue()||
        name==='password'&&await input.getAttribute('type')!=='password')return finish('layout');
      await input.fill(value);await input.blur();
      if(await input.inputValue()!==value)return finish('fields');
      if(await duplicate())return finish('existing');
    }
    if(!await correct()||!await choices()||separate!==await validDial()||await whatsapp.inputValue()!==number)return finish('identity');
    if(await challenge())return wait('captcha','afterRegister');
    if(!await form.evaluate(f=>f.checkValidity()))return finish('fields');
    await btn.click({timeout:3000});await pause();
    await page.getByText(/verify your email|activation link|email already|already registered|sign out|log ?out/i).first()
      .waitFor({state:'visible',timeout:2800}).catch(()=>{});
    if(!own())return finish('origin');
    if(await duplicate())return finish('existing');
    if(await signed())return product();
    if(await challenge())return wait('captcha','afterRegister');
    return wait('email','afterRegister');
  }
  async function tradeLogin(){
    const pass=q('input[type=password]:visible');
    if(await pass.count()!==1||!await safe(pass))return finish('layout');
    const form=pass.locator('xpath=ancestor::form[1]'),user=form.locator('input[placeholder="Email"]');
    const button=form.getByRole('button',{name:/^login$/i});
    if(await button.count()!==1||!await safe(button)||await user.count()!==1||await user.inputValue()||await pass.inputValue())return finish('layout');
    await user.fill(profile.email);
    if(!exact(cfg.login)||!await safe(pass))return finish('origin');
    await pass.fill(profile.password);
    if(await challenge())return wait('captcha','afterLogin');
    if(!exact(cfg.login)||!await safe(button)||!await form.evaluate(f=>f.checkValidity()))return finish('layout');
    await button.click({timeout:3000});await pause();
    if(!own())return finish('origin');
    if(await signed())return product();
    if(await challenge())return wait('captcha','afterLogin');
    return finish('loginFailed');
  }
  async function login(){
    if(!exact(cfg.login))await go(cfg.login);
    if(await gate())return wait('gate','login');
    if(await signed())return product();
    if(!exact(cfg.login))return finish('origin');
    if(tw)return tradeLogin();
    if(sg)return wait('sms','afterLogin');
    const user=q(ec?'#user_id':'#normal_login_form #email'),pass=q(ec?'#user_pw':'#normal_login_form #password');
    if(await user.count()!==1||await pass.count()!==1||!await safe(pass)||
      !await pass.evaluate(n=>n.type==='password'&&n.form===document.querySelector('#user_id,#normal_login_form #email')?.form))return finish('layout');
    await user.fill(ec&&profile.member?profile.member:profile.email);
    if(!exact(cfg.login)||!await safe(pass))return finish('origin');
    await pass.fill(profile.password);
    if(await challenge())return wait('captcha','afterLogin');
    const button=pass.locator('xpath=ancestor::form[1]').locator('[type=submit]');
    if(!exact(cfg.login)||await button.count()!==1||!await safe(button))return finish('layout');
    await button.click({timeout:3000});await pause();
    if(!own())return finish('origin');
    if(await signed())return product();
    if(await challenge())return wait('captcha','afterLogin');
    if(await page.getByText(/incorrect password|invalid credentials|wrong password|login failed/i).first().isVisible())return finish('loginFailed');
    return wait('identity','afterLogin');
  }
  async function register(){
    if(job.resume&&!exact(cfg.register))return finish('existing');
    if(!exact(cfg.register))await go(cfg.register);
    if(await gate())return wait('gate','register');
    if(!exact(cfg.register)||await signed())return finish('existing');
    if(sg)return sms();
    if(tw)return tradeRegister();
    const btn=q(ec?'#bigBT2':'#spform_btn');
    if(await btn.count()!==1||!await safe(btn))return finish('layout');
    const form=btn.locator('xpath=ancestor::form[1]');
    const get=sel=>form.locator(sel);
    const country=get(ec?'#changeCountry':'#fs_country');
    const policy=await page.evaluate(()=>[...document.links].map(a=>a.href));
    if(![cfg.terms,cfg.privacy,...(ec?[]:['https://www.exporthub.com/ot/dmca-disclaimer'])].every(url=>policy.includes(url)))return finish('policy');
    if(!await form.evaluate(f=>!/credit card|trial period|paid membership|billing address/i.test(f.innerText)))return finish('fee');
    const role=get(ec?'#gubunsS':'#iamseller');
    if(await get(ec?'#gubunsB':'#iambuyer').isChecked())return finish('identity');
    await country.selectOption({label:'China'},{force:true});
    await role.check({force:true});
    if(!await role.isChecked()||!await country.evaluate(n=>n.selectedOptions[0]?.text.trim()==='China'))return finish('identity');
    const fields=ec?{contact_nm:profile.name,comp_nm:profile.company,tel2_no:profile.area,tel3_no:profile.phone,member_id:profile.member}:
      {name:profile.name,company_name:profile.company,mobile:profile.mobile,selling_buying_products:'Custom printed coffee bags and stand-up pouches'};
    const personal=profile.team&&(ec||await form.evaluate(f=>
      /\b(?:personal name|legal name|first name|surname|last name|real name|individual name|no team names)\b/i.test(f.innerText)));
    if(personal){
      delete fields[ec?'contact_nm':'name'];
      if(ec&&(await get('#contact_sex1').isChecked()||await get('#contact_sex2').isChecked()))return wait('identity','register');
    }else if(ec){
      if(!['Mr','Ms'].includes(profile.title))return finish('identity');
      await get(profile.title==='Mr'?'#contact_sex1':'#contact_sex2').check();
    }
    const dial=get(ec?'[name=tel1_no]':'#mobile1_c');
    if(!await dial.inputValue()&&await dial.isEditable()&&await safe(dial))await dial.fill('86');
    if(!/^\+?86$/.test((await dial.inputValue()).trim()))return wait('identity','register');
    for(const [k,v] of Object.entries({...fields,email:profile.email})){
      const input=get('input[name="'+k+'"]');
      if(!exact(cfg.register)||!await safe(input)||await input.inputValue()&&await input.inputValue()!==v)return finish('layout');
      await input.fill(v);
      if(await input.inputValue()!==v)return finish('layout');
    }
    for(const name of ec?['passwd','re_passwd']:['password']){
      const field=get('input[type=password][name="'+name+'"]');
      if(!exact(cfg.register)||!await safe(field))return finish('origin');
      await field.fill(profile.password);
      if(await field.inputValue()!==profile.password||!await field.evaluate(n=>n.checkValidity()))return finish('layout');
    }
    if(await page.getByText(/already registered|email already exists|account already exists/i).first().isVisible())return finish('existing');
    if(ec){
      const send=get('#sendVerificationCodeBtn');
      if(await send.isVisible()){
        if(await send.isEnabled()&&exact(cfg.register)&&await safe(send))await send.click({timeout:2500});
        return wait(personal?'contact':'email','afterRegister');
      }
    }
    if(personal)return wait('contact','afterRegister');
    // The operator completes any verification directly on the provider's page.
    if(await challenge())return wait('captcha','afterRegister');
    if(ec||!exact(cfg.register)||!await safe(btn)||!await form.evaluate(f=>f.checkValidity()))return wait('identity','afterRegister');
    if(!/^create account$/i.test((await btn.innerText()).trim()))return finish('layout');
    await btn.click();await pause();
    if(await signed())return product();
    return wait('email','afterRegister');
  }
  async function product(){
    if(step==='publish'&&!exact(cfg.product))return finish('uncertain');
    if(!exact(cfg.product))await go(cfg.product);
    if(!own())return finish('origin');
    if(await gate())return wait('gate','product');
    if(!exact(cfg.product)||!await signed())return wait('identity','afterLogin');
    if(!await page.evaluate(()=>/\bmewepak\b|sales@mewepak\.com/i.test(document.body.innerText)))return finish('identity');
    authenticated=true;
    // No confirmed port for this campaign. Stop before opening or submitting a product form.
    if(tw)return finish('port');
    if(await challenge())return wait('captcha','product');
    const title=q('input[name=product_name],input[name=prod_nm],input[name=product_nm],input[name=product_title],input[name=productName],input[name=proName]');
    if(await title.count()!==1||!await safe(title))return finish('fields');
    const form=title.locator('xpath=ancestor::form[1]'),get=s=>form.locator(s);
    const desc=get('textarea[name=description],textarea[name=product_description],textarea[name=prod_desc],textarea[name=product_desc],textarea[name=productDescription]');
    const web=get('input[name=website],input[name=company_website],input[name=company_url],input[name=homepage],input[name=companyWebsite]');
    const file=get('input[type=file][name*=image],input[type=file][accept*=image]');
    const button=get('button[type=submit],input[type=submit]');
    for(const field of [desc,web,file,button])if(await field.count()!==1)return finish('fields');
    const valid=()=>form.evaluate(f=>{
      const b=f.querySelector('[type=submit]');
      return !/付费|支付|会员费|升级|禁止外链|同意协议|upgrade|checkout|paid plan|buy credits|premium only|membership fee|advertising fee|\$\s*\d|i agree|prohibited|no external links/i.test(f.innerText)&&
        !f.querySelector('[type=password],[formaction],[formtarget]')&&b&&!b.disabled&&/^(?:(?:post|submit|add|publish) product|发布产品|提交产品)$/i.test((b.innerText||b.value).trim());
    });
    if(!await valid())return finish('fee');
    if(step!=='publish'){
      if(await title.inputValue()||await desc.inputValue()||await web.inputValue()&&await web.inputValue()!==copy.website||await file.evaluate(n=>n.files.length))return finish('existing');
      if(!await file.evaluate(n=>!n.accept||/webp|image\/\*/i.test(n.accept)))return finish('fields');
      const img=await context.request.get(copy.image,{maxRedirects:0,timeout:7000});
      if(!img.ok()||!/^image\/webp/.test(img.headers()['content-type']||''))return finish('image');
      const bytes=await img.body();
      if(!bytes.length||bytes.length>3000000)return finish('image');
      await title.fill(copy.title);await desc.fill(copy.description);await web.fill(copy.website);
      await file.setInputFiles({name:'mewepak-coffee-pouch.webp',mimeType:'image/webp',buffer:bytes});
    }
    if(!exact(cfg.product)||!await safe(button)||!await valid()||!await form.evaluate(f=>f.checkValidity())||
      await web.inputValue()!==copy.website||await title.inputValue()!==copy.title||await desc.inputValue()!==copy.description||
      !await file.evaluate(n=>n.files.length===1&&n.files[0].name==='mewepak-coffee-pouch.webp'))return finish('fields');
    if(step!=='publish')return finish('ready');
    await button.click({timeout:3000});await pause();
    if(!own())return finish('uncertain');
    const success=page.getByText(/发布成功|提交成功|等待审核|product (?:has been )?(?:submitted|added|posted|published)|successfully (?:submitted|added|posted|published)/i).first();
    if(!await success.waitFor({state:'visible',timeout:4000}).then(()=>true,()=>false))return finish('uncertain');
    const views=page.getByRole('link',{name:/^(?:view|see) (?:published |my )?product$/i});
    const url=await views.count()===1?await views.evaluate(n=>n.href):null;
    return {state:'accepted',url};
  }
  page.setDefaultTimeout(3200);
  if(step==='register')return register();
  if(step==='login')return login();
  if(!own())return finish('origin');
  if(step==='afterRegister'||step==='afterLogin'){
    if((sg||tw)&&await duplicate())return finish('existing');
    if(await signed())return product();
    if(sg)return wait(exact(cfg.register)?'sms':'identity',step);
    if(step==='afterRegister'&&exact(cfg.login)&&!await gate())return login();
    if(step==='afterRegister'&&await page.getByText(/verification email has been sent|activate your account via email/i).first().isVisible())return wait('activation','login');
    if(step==='afterRegister'&&await page.getByText(/signup successful|account has been activated|registration (?:is )?complete/i).first().isVisible())return login();
    return wait('identity',step);
  }
  if(step==='product'||step==='publish')return product();
  return finish('layout');
}

// Empty push messages. No contact details, session links or site credentials.
const b64=bytes=>btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const utf8=s=>new TextEncoder().encode(s);
const alg={name:'ECDSA',namedCurve:'P-256'};
export function pushURL(value){
  if(typeof value!=='string'||value.length>3000)return false;
  try{
    const u=new URL(value);
    return u.href===value&&!u.port&&!u.username&&!u.password&&u.protocol==='https:'&&!u.hash&&!u.search&&
      ((u.hostname==='fcm.googleapis.com'&&/^\/(?:fcm|wp)\/send\/[\w:-]+$/.test(u.pathname))||
       (u.hostname==='updates.push.services.mozilla.com'&&/^\/wpush\/v[12]\/[\w-]+$/.test(u.pathname))||
       (u.hostname==='web.push.apple.com'&&/^\/[\w-]+$/.test(u.pathname))||
       (/^(?:[a-z0-9-]+\.)?notify\.windows\.com$/.test(u.hostname)&&/^\/w\/\S+$/.test(u.pathname)));
  }catch{return false}
}
export async function pushKeys(){
  const keys=await crypto.subtle.generateKey(alg,true,['sign','verify']);
  return {publicKey:b64(await crypto.subtle.exportKey('raw',keys.publicKey)),privateKey:await crypto.subtle.exportKey('jwk',keys.privateKey)};
}
export async function sendNotice(endpoint,privateKey,publicKey){
  if(!pushURL(endpoint))return false;
  const key=await crypto.subtle.importKey('jwk',privateKey,alg,false,['sign']);
  const token=b64(utf8(JSON.stringify({typ:'JWT',alg:'ES256'})))+'.'+b64(utf8(JSON.stringify({
    aud:new URL(endpoint).origin,exp:Math.floor(Date.now()/1000)+600,sub:'https://linkwork.cqseo.workers.dev/'
  })));
  const sig=await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},key,utf8(token));
  const r=await fetch(endpoint,{method:'POST',redirect:'manual',signal:AbortSignal.timeout(6500),
    headers:{Authorization:'vapid t='+token+'.'+b64(sig)+', k='+publicKey,TTL:'180',Urgency:'high'},body:new Uint8Array(0)});
  await r.body?.cancel();
  return r.ok;
}
export function pushWorker(){
  self.addEventListener('push',e=>e.waitUntil(self.registration.showNotification('Linkwork · 需要你验证',{
    body:'云浏览器正在等待。请尽快打开工作台处理。',tag:'linkwork-verification',requireInteraction:true
  })));
  self.addEventListener('notificationclick',e=>{
    e.notification.close();
    e.waitUntil((async()=>{
      const dest='/#promotion/3';
      for(const client of await self.clients.matchAll({type:'window',includeUncontrolled:true})){
        if(new URL(client.url).hash==='#promotion/3'){client.postMessage('cloud-check');return client.focus()}
      }
      return self.clients.openWindow(dest);
    })());
  });
}
