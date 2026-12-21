// Shared by the Worker and the user-initiated local helper. Never inspect
// field values for matching, or send them to the recommendation engine.
export function classify(f,localHelper=false){
  const norm=s=>String(s||'').normalize('NFKC').toLowerCase().replace(/^(?:your|enter|please enter)\s+/,'')
    .replace(/\s*\(?(required|optional|必填|选填)\)?\s*\*?$/,'').replace(/[^\p{L}\p{N}]/gu,'');
  const raw=[f.label,f.aria,f.name,f.id,f.placeholder].map(norm);
  if(!['text','url','textarea'].includes(f.type)||f.locked||
    raw.some(x=>/email|mailbox|phone|mobile|firstname|lastname|fullname|username|contact|founder|author|captcha|secret|password|token|payment|honeypot|trap|referral|coupon|logo|twitter|linkedin|facebook|github|avatar|邮箱|联系人|姓名|密码|验证码|电话/.test(x)))return null;
  const aliases={
    website:'url website websiteurl webaddress siteurl homepage homepageurl link domain domainname officialwebsite officialwebsiteurl producturl productwebsite productwebsiteurl projecturl companywebsite companyurl toolurl toolwebsite appurl appwebsite businesswebsite startupurl weburl websiteaddress landingpage landingpageurl alternativesofficialwebsite 网址 网站网址 官方网址 官方网站 网站地址 产品网址 网址链接 官网链接 官网 ウェブサイト urlosoite verkkosivu sitoweb',
    name:'name title company companyname businessname sitename websitename productname appname projectname toolname startupname servicename producttitle product tool 名称 网站名称 公司名称 产品名 产品名称 工具名称 企業名 サイト名 nimi',
    tagline:'tagline slogan onelinepitch oneliner shortpitch producttagline onelinedescription 一句话简介 一句话介绍 标语',
    description:'description desc summary about companydescription productdescription appdescription projectdescription websitedescription longdescription tooldescription sitedescription startupdescription shortdescription describeit whatdoesitdo whatdoyouuseitfor 简介 产品介绍 网站介绍 网站简介 产品简介 介绍 描述 紹介 kuvaus'
  };
  if(localHelper)aliases.name+=' brandname 品牌名 品牌名称';
  const found=new Map();
  for(const [source,list] of Object.entries(aliases)){
    const words=list.split(' ');
    const ix=raw.findIndex(word=>words.includes(word));
    if(ix!==-1)found.set(source,['标签','无障碍标签','字段名','元素 ID','占位提示'][ix]);
  }
  if(found.size>1)return {ambiguous:true};
  if(!found.size)return {};
  const [source,basis]=[...found][0];
  // A directory's product name is not necessarily a person's name or
  // the registered business name. Require an explicit product/brand label.
  if(localHelper&&source==='name'){
    if(raw.some(x=>/company|businessname|legalname|公司|企业|企業|个人|姓名/.test(x)))return null;
    if(!raw.some(x=>/^(?:sitename|websitename|productname|appname|projectname|toolname|startupname|servicename|producttitle|product|tool|brandname|品牌名|品牌名称|网站名称|产品名|产品名称|工具名称|サイト名)$/.test(x)))return null;
  }
  return f.type==='url'&&source!=='website'?null:{source,basis};
}

export function describe(e){
  const label=Array.from(e.labels||[]).map(x=>x.innerText||x.textContent||'').join(' ').trim();
  return {name:e.name||'',id:e.id||'',type:e.type,label:label.slice(0,100),
    aria:(e.getAttribute('aria-label')||'').slice(0,100),placeholder:(e.placeholder||'').slice(0,90),
    required:e.required||e.getAttribute('aria-required')==='true',max:e.maxLength,
    locked:e.disabled||e.readOnly||!!e.closest('[hidden],[inert],[aria-hidden=true]')||
      !e.getClientRects().length||getComputedStyle(e).visibility!=='visible'||getComputedStyle(e).opacity==='0'};
}

export function matchForm(forms,entry,prior,draft={}){
  const stop=reason=>({recipe:null,reason});
  if(!Array.isArray(forms))return stop('未识别到表单');
  const origin=new URL(entry).origin;
  const candidates=forms.filter(f=>{
    try{return f.method==='post'&&(!f.target||f.target==='_self')&&new URL(f.action).origin===origin&&
      Array.isArray(f.fields)&&f.fields.some(x=>classify(x)?.source==='website'||prior?.action===f.action&&
        prior.fields.some(v=>v.name===x.name&&v.source==='website'))}catch{return false}
  });
  if(candidates.length!==1)return stop(candidates.length?'多个产品表单均可能匹配，请手动选择':'未找到含明确网址字段的同源 POST 表单');
  const form=candidates[0];
  if(form.flags?.length)return stop('包含登录、验证码、付款或上传等限制，请本人处理');
  const fields=[],reasons=[],unmatched=[],seen=new Set();
  for(const f of form.fields){
    const hit=classify(f);
    const saved=prior?.action===form.action&&prior.fields.find(v=>v.name===f.name);
    if(hit?.ambiguous||saved&&hit?.source&&hit.source!==saved.source)return stop('字段含义冲突，请检查 '+f.name);
    const source=hit&&(hit.source||saved?.source);
    const usable=hit&&/^[a-zA-Z0-9_.:-]{1,80}$/.test(f.name)&&!f.locked;
    if(!source||!usable||source==='tagline'&&!draft.tagline){
      if(f.required)unmatched.push(f.label||f.name||f.type);
      continue;
    }
    if(seen.has(source)||form.fields.filter(v=>v.name===f.name).length!==1)return stop('多个字段匹配同一项，请人工确认 '+f.name);
    if(f.max>=0&&draft[source]?.length>f.max)return stop(f.name+' 最多 '+f.max+' 个字符，请缩短后再试');
    seen.add(source);fields.push({source,name:f.name});
    reasons.push({source,name:f.name,basis:saved?'核验成功的配置':hit.basis,max:f.max});
  }
  if(unmatched.length)return stop('仍需本人填写或补充资料的必填项 '+unmatched.join('、').slice(0,125));
  if(!seen.has('website'))return stop('未找到安全的网址字段');
  return {recipe:{action:form.action,fields},matches:reasons,reason:'识别了 '+fields.length+' 项，请核对映射和资料'};
}

// Optional local browser helper. Runs only in the active tab on explicit click.
// Only public fields, no storage permission, background process or submit button.
// Keep the exact entry, exposed fields, and minimum checks in the downloaded
// helper identical to the preview. A feed cannot add destinations.
export function helperRule(entry){
  const basic=['website','name','description'];
  switch(entry){
    case 'https://freeinstead.app/submit/':return {fields:basic,required:['website']};
    case 'https://www.realrank.lol/submit':return {fields:[...basic,'tagline'],required:[...basic,'tagline'],limits:{description:[100]},checked:'2026-12-17'};
    case 'https://saasolution.io/submit/':return {fields:['website','description'],required:['website']};
    case 'https://zearches.com/':return {fields:basic,required:['website']};
    case 'https://www.businesstoolvault.com/submit/':return {fields:basic,required:basic,limits:{description:[40,1200]},checked:'2026-12-17',representative:true};
    default:return null;
  }
}
function fillHere(packet,undo){
  const key='__linkworkChanges27';
  const edit=(node,value)=>{
    const proto=node.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto,'value').set.call(node,value);
    node.dispatchEvent(new Event('input',{bubbles:true}));
    node.dispatchEvent(new Event('change',{bubbles:true}));
  };
  if(undo){
    let count=0;
    for(const {node,after} of window[key]||[]){
      if(node.isConnected&&node.value===after){edit(node,'');count++}
    }
    window[key]=[];
    return '已撤销 '+count+' 项。手动更改的内容已保留。';
  }
  const rule=helperRule(packet?.entry);
  if(packet?.kind!=='Linkwork/1'||!rule||location.href!==packet.entry)
    return '页面与申请资料不一致，请打开工作台指定的申请页。';
  if(rule.representative&&packet.representative!==true)return '请本人先在工作台核对产品代表资格。';
  for(const key of rule.required){
    const value=packet.fields?.[key],range=rule.limits?.[key];
    if(typeof value!=='string'||!value.trim()||range&&(value.trim().length<range[0]||value.trim().length>range[1]))
      return '请在工作台补全公开资料并核对长度。';
  }
  const inputs=Array.from(document.querySelectorAll('input,textarea')).filter(e=>!describe(e).locked);
  const candidates=inputs.map(node=>{
    const field=describe(node),hit=classify(field,true);
    let source=hit?.source;
    if(rule.representative&&hit&&!source&&!hit.ambiguous&&field.type==='textarea'&&
        /^what it does and who it is for[ *]*$/i.test(field.label))source='description';
    return {node,source};
  }).filter(v=>rule.fields.includes(v.source));
  const urls=candidates.filter(v=>v.source==='website');
  if(urls.length!==1)return '没有唯一的网址字段，请手动填写。';
  const scope=urls[0].node.form||document;
  if(!/^https?:\/\//i.test(packet.fields?.website||''))return '请先确认产品网址。';
  if(scope.querySelector('input[type=password],input[type=file],iframe[data-sitekey],[data-sitekey],.cf-turnstile,.g-recaptcha,.h-captcha'))
    return '表单含验证、登录或上传，请本人处理。';
  const same=candidates.filter(v=>(v.node.form||document)===scope);
  if(rule.representative&&(!urls[0].node.form||!same.some(v=>v.source==='name')))return '未找到对应的工具申请表。';
  const changes=[],skipped=[];
  for(const {node,source} of same){
    const value=packet.fields?.[source];
    if(!value||typeof value!=='string'||node.value!==''||!node.isConnected||describe(node).locked||
      same.filter(v=>v.source===source).length!==1||value.length>1600||node.maxLength>=0&&value.length>node.maxLength){
      skipped.push(source);continue;
    }
    edit(node,value);
    if(node.value===value)changes.push({node,after:value});
  }
  if(changes.length)window[key]=changes;
  return '填入 '+changes.length+' 项，跳过 '+skipped.length+' 项。未提交。请核对并补充必填项。';
}
export function helperFiles(){
  const js='function apply(packet,undo){'+helperRule.toString()+'\n'+describe.toString()+'\n'+classify.toString()+'\nreturn ('+fillHere.toString()+')(packet,undo)}\n'+
    ('('+popup.toString()+')();');
  return {
    'manifest.json':JSON.stringify({manifest_version:3,name:'Linkwork 填表助手',version:'0.34.0',permissions:['activeTab','scripting'],action:{default_popup:'popup.html'}},null,2),
    'popup.js':js,
    'popup.html':'<!doctype html><html lang="zh"><meta charset="utf-8"><style>body{font:14px/1.6 system-ui;width:320px;padding:12px;color:#15362d}textarea{width:100%;box-sizing:border-box;border:1px solid #b7cec7;border-radius:8px;padding:8px}button{font:inherit;border:none;background:#12614c;color:white;border-radius:8px;padding:7px 14px;margin:10px 6px 0 0}button+button{background:#e8f2ed;color:#164737}</style><body><strong>Linkwork · 仅填公开资料</strong><p>在申请页粘贴工作台复制的资料。只填空白字段，不填写邮箱、不勾选条款、不提交。网页可能自动保存。</p><textarea aria-label="申请资料" rows="5" placeholder="粘贴本次填表资料"></textarea><button id="apply">填入当前页</button><button id="undo">撤销上次填写</button><p id="status" role="status"></p><script src="popup.js"></script></body></html>'
  };
}
function popup(){
  async function run(undo){
    const out=document.querySelector('#status');
    try{
      const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
      const packet=undo?null:JSON.parse(document.querySelector('textarea').value);
      const [reply]=await chrome.scripting.executeScript({target:{tabId:tab.id},func:apply,args:[packet,undo]});
      out.textContent=reply.result;
    }catch{out.textContent='请确认位于申请页，并粘贴完整的工作台资料。'}
  }
  document.querySelector('#apply').onclick=()=>run(false);
  document.querySelector('#undo').onclick=()=>run(true);
}

// Three small UTF-8 files, ZIP store mode. No package downloads at runtime.
export function helperArchive(bundle=helperFiles()){
  const bytes=[],dir=[],enc=new TextEncoder();
  const write=(out,...values)=>{for(const n of values)out.push(n&255,(n>>>8)&255)};
  const long=(out,n)=>write(out,n,n>>>16);
  const files=Object.entries(bundle);
  for(const [name,text] of files){
    const data=enc.encode(text),path=enc.encode(name),offset=bytes.length;
    let crc=-1;
    for(const b of data){crc^=b;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)}
    for(const out of [bytes,dir]){
      if(out===bytes)long(out,0x04034b50);
      else{long(out,0x02014b50);write(out,20)}
      write(out,20,2048,0,0,0x21);
      for(const n of [~crc,data.length,data.length])long(out,n);
      write(out,path.length,0);
      if(out===dir){write(dir,0,0,0,0,0);long(dir,offset)}
      out.push(...path);
    }
    bytes.push(...data);
  }
  const size=bytes.length;
  bytes.push(...dir);long(bytes,0x06054b50);write(bytes,0,0,files.length,files.length);
  long(bytes,dir.length);long(bytes,size);write(bytes,0);
  return new Uint8Array(bytes);
}

// Run only on the administrator's workbench and the three fixed seller hosts.
// No cookies permission, no arbitrary URL navigation, no password/OTP transport.
export function sellerFiles(){
  const app='https://linkwork.cqseo.workers.dev';
  const hosts=['https://www.ec21.com','https://login.ec21.com','https://www.exporthub.com'];
  const manifest={manifest_version:3,version:'0.45.0',name:'Linkwork · Mewepak 卖家助手',
    permissions:['storage'],host_permissions:['https://mewepak.com/*'],
    background:{service_worker:'worker.js'},content_scripts:[
      {matches:[app+'/*'],js:['bridge.js']},
      {matches:hosts.map(h=>h+'/*'),js:['seller.js']}
    ]};
  return {'manifest.json':JSON.stringify(manifest,null,2),'worker.js':'('+sellerBackground.toString()+')('+JSON.stringify(app)+')',
    'bridge.js':'('+sellerBridge.toString()+')()','seller.js':'('+sellerPage.toString()+')()'};
}
function sellerBridge(){
  const pending=new Map();
  window.addEventListener('message',async e=>{
    const m=e.data;
    if(e.origin!==location.origin||e.source!==window||m?.channel!=='lw-seller-request')return;
    if(m.type==='ping'){window.postMessage({channel:'lw-seller-connected'},location.origin);return}
    if(m.type==='reply'){pending.get(m.id)?.(m.ok===true);return}
    if(m.type!=='start')return;
    try{await chrome.runtime.sendMessage({type:'start',job:m.job})}
    catch{window.postMessage({channel:'lw-seller-error',site:m.job.site},location.origin)}
  });
  chrome.runtime.onMessage.addListener((m,s,reply)=>{
    if(s.id!==chrome.runtime.id||m.type!=='report')return;
    const id=crypto.randomUUID();
    const done=ok=>{if(pending.delete(id))reply({ok})};
    pending.set(id,done);
    setTimeout(()=>done(false),14000);
    window.postMessage({...m,id,channel:'lw-seller-event'},location.origin);
    return true;
  });
}
function sellerBackground(app){
  const pages={
    ec21:{register:'https://www.ec21.com/global/member/MyRegist.jsp',login:'https://login.ec21.com/global/login/Login.jsp',product:'https://www.ec21.com/global/basic/MyProductEdit.jsp'},
    exporthub:{register:'https://www.exporthub.com/signup.html',login:'https://www.exporthub.com/member/login',product:'https://www.exporthub.com/member/products/add'}
  };
  const store=chrome.storage.session;
  const key=tab=>'job-'+tab;
  const busy=new Set();
  chrome.tabs.onRemoved.addListener(tab=>store.remove(key(tab)));
  async function route(m,s){
    if(s.frameId!==0||!s.tab||s.id!==chrome.runtime.id)return;
    const tab=s.tab.id,url=new URL(s.url);
    if(m.type==='start'){
      const job=m.job;
      if(url.origin!==app||url.pathname!=='/'||!Object.hasOwn(pages,job.site)||!Object.hasOwn(pages[job.site],job.mode))return;
      const dest=pages[job.site][job.mode];
      const t=await chrome.tabs.create({url:'about:blank'});
      await store.set({[key(t.id)]:{...job,owner:tab,until:Date.now()+1800000}});
      await chrome.tabs.update(t.id,{url:dest});
      return {ok:true};
    }
    const k=key(tab),job=(await store.get(k))[k];
    if(!job)return;
    if(Date.now()>job.until){await store.remove(k);return}
    const cfg=pages[job.site],path=url.origin+url.pathname;
    if(!Object.values(cfg).some(p=>new URL(p).origin===url.origin))return;
    const page=Object.keys(cfg).find(p=>cfg[p]===path);
    const report=phase=>chrome.tabs.sendMessage(job.owner,{type:'report',site:job.site,revision:job.revision,phase});
    if(m.type==='load'){
      if(job.done)return {page:'receipt',site:job.site};
      if(job.mode==='register'&&page!=='register'){
        await report('verification');await store.remove(k);return;
      }
      if(page==='register'&&job.mode==='register'&&!job.filled){
        if(!(await report('register'))?.ok)return;
        const fields=job.fields;
        delete job.fields;job.filled=true;await store.set({[k]:job});
        return {page,site:job.site,fields};
      }
      if(job.mode==='register')return;
      if(page==='login'&&!job.logged){
        if(!(await report('login'))?.ok)return;
        job.logged=true;await store.set({[k]:job});
        return {page,site:job.site,email:'sales@mewepak.com'};
      }
      if(page==='login'){await report('challenge');return}
      if(page==='product'){
        if(url.search||url.hash){await report('layout');return}
        if(!(await report('signed'))?.ok)return;
        return {page,site:job.site,copy:job.copy};
      }
      return {page:'check'};
    }
    if(m.type==='proof'&&job.done&&typeof m.url==='string'){
      const ok=await chrome.tabs.sendMessage(job.owner,{type:'report',site:job.site,revision:job.revision,phase:'proof',url:m.url});
      if(ok?.ok)await store.remove(k);
      return ok;
    }
    if(m.type==='signed'&&job.mode!=='register'&&!job.forwarded&&page!=='product'){
      job.forwarded=true;await store.set({[k]:job});
      if((await report('signed'))?.ok)await chrome.tabs.update(tab,{url:cfg.product});
      return;
    }
    if(m.type==='status'&&['verification','challenge','layout','fields','fee','identity','existing'].includes(m.phase))return report(m.phase);
    if(page!=='product'||job.mode==='register'||job.done||url.search||url.hash)return;
    if(m.type==='photo'){
      const r=await fetch('https://mewepak.com/assets/media/2026/11/client-products/stand-up-pouch/roasted-coffee-beans-blend.webp',
        {redirect:'error',credentials:'omit',signal:AbortSignal.timeout(12000)});
      if(!r.ok||!/^image\/webp/.test(r.headers.get('content-type')||'')||Number(r.headers.get('content-length'))>3000000)return;
      const b=new Uint8Array(await r.arrayBuffer());
      if(b.length>3000000||String.fromCharCode(...b.slice(8,12))!=='WEBP')return;
      let data='';
      for(let i=0;i<b.length;i+=16384)data+=String.fromCharCode(...b.slice(i,i+16384));
      return {data:btoa(data)};
    }
    if(m.type==='claim'&&!busy.has(tab)){
      busy.add(tab);
      try{
        job.done=true;await store.set({[k]:job});
        return await report('claim');
      }finally{busy.delete(tab)}
    }
  }
  chrome.runtime.onMessage.addListener((m,s,reply)=>{
    route(m,s).then(v=>reply(v||null),()=>reply(null));return true;
  });
}
async function sellerPage(){
  const send=(type,phase)=>chrome.runtime.sendMessage({type,phase});
  if(/just a moment|performing security verification|access denied|attention required/i.test(document.title))return;
  const job=await send('load').catch(()=>null);
  if(!job)return;
  const ec=job.site==='ec21',q=sel=>document.querySelector(sel);
  const note=document.createElement('div');
  note.style.cssText='position:relative;z-index:10000;padding:14px;background:#e8f6ed;color:#164738;font:15px/1.6 system-ui;overflow-wrap:anywhere';
  document.body.prepend(note);
  const show=t=>note.textContent='Linkwork · '+t;
  const stop=(phase,t)=>{show(t);return send('status',phase).catch(()=>{})};
  const safe=f=>{
    if(!f||f.target&&!['_self',''].includes(f.target)||f.querySelector('[formaction],[formtarget]'))return false;
    const dest=new URL(f.action||location.href,location.href);
    return !dest.username&&!dest.password&&dest.origin===location.origin&&f.method.toLowerCase()==='post';
  };
  const set=(node,value)=>{
    if(!node||!value||node.disabled||node.readOnly||node.type==='password'||!node.getClientRects().length||
      (node.value&&node.value!==value)||node.maxLength>0&&value.length>node.maxLength)return false;
    if(node.value===value)return true;
    node.value=value;
    for(const evt of ['input','change'])node.dispatchEvent(new Event(evt,{bubbles:true}));
    return node.value===value;
  };
  const challenge=()=>!!q('[data-sitekey],.cf-turnstile,.g-recaptcha,iframe[src*="captcha"],input[name*="captcha"],input[autocomplete="one-time-code"]');
  const signed=()=>Array.from(document.links).some(a=>/^(sign out|log ?out)$/i.test(a.innerText.trim()));
  try{
    if(job.page==='receipt'){
      if(!/product (?:has been )?(?:submitted|added|posted|published)|successfully (?:submitted|added|posted|published)/i.test(document.body.innerText)){
        note.remove();return;
      }
      const views=[...document.links].filter(a=>/^(?:view|see) (?:published |my )?product$/i.test(a.innerText.trim())&&
        !a.search&&!a.hash&&!a.username&&!a.password&&!a.port&&a.protocol==='https:'&&
        (ec?/^[a-z0-9-]+\.en\.ec21\.com$/.test(a.hostname):a.hostname==='www.exporthub.com'&&a.pathname.startsWith('/product/')));
      if(views.length!==1){show('核对审核状态，获得公开页后回工作台登记。');return}
      const result=await chrome.runtime.sendMessage({type:'proof',url:views[0].href});
      show(result?.ok?'已登记公开页，请在工作台查看直链核验结果。':'请回工作台手动登记公开页。');return;
    }
    if(job.page==='check'){
      if(signed())return send('signed');
      return stop('identity','请核实当前账号。已登录时请从工作台打开产品发布。');
    }
    if(job.page==='register'){
      const d=job.fields,f=q(ec?'#changeCountry':'#fs_country')?.form;
      if(!safe(f)||!f.querySelector(ec?'#bigBT2':'#spform_btn'))return stop('layout','注册表单发生变化，未提交。');
      const get=s=>f.querySelector(s);
      const country=get('select[name=country]'),china=Array.from(country.options).find(o=>o.text.trim()==='China');
      if(!china||!get(ec?'#gubunsS':'#iamseller')||get(ec?'#gubunsB':'#iambuyer')?.checked)return stop('layout','请先核对企业所在国家和卖家身份。');
      country.value=china.value;country.dispatchEvent(new Event('change',{bubbles:true}));
      if(country.selectedOptions[0]?.text.trim()!=='China')return stop('layout','请在官网核对中国企业注册要求。');
      const role=get(ec?'#gubunsS':'#iamseller');if(!role.checked)role.click();
      if(!role.checked)return stop('layout','请确认卖家身份。');
      const pairs=ec?[['contact_nm',d.name],['comp_nm',d.company],['tel2_no',d.area],['tel3_no',d.phone],['member_id',d.member],['email',d.email]]:
        [['name',d.name],['company_name',d.company],['mobile',d.mobile],['selling_buying_products','Custom printed coffee bags and stand-up pouches'],['email',d.email]];
      const count=pairs.filter(([k,v])=>set(get('[name="'+k+'"]'),v)).length;
      const code=get(ec?'[name=tel1_no]':'[name=mobile1_c]');
      if(code&&!code.value)set(code,'86');
      f.addEventListener('submit',()=>send('status','verification').catch(()=>{}),{once:true});
      show('卖家资料已填写 '+count+' / '+pairs.length+' 项。请核对中国区号、姓名及公司全称，在官网设置密码、完成验证、阅读条款并确认创建。激活后回工作台点「登录并发布」。');
      return;
    }
    if(job.page==='login'){
      const email=q(ec?'#user_id':'#normal_login_form #email'),f=email?.form;
      const pass=f?.querySelector(ec?'#user_pw':'input[type=password]'),button=f?.querySelector('[type=submit]');
      if(!safe(f)||!pass||!button||!set(email,job.email))return stop('identity','请本人确认当前登录账号，切勿使用其他公司的会话。');
      if(challenge())return stop('challenge','请在官网完成验证，再从工作台继续。');
      show('等待浏览器密码管理器填入专用密码。未自动填入时，请直接在官网登录。');
      // Check browser autofill state only. Never read the password field value.
      let submitted=false;
      f.addEventListener('submit',()=>{submitted=true},{once:true});
      const end=Date.now()+30000;
      const login=()=>{
        if(submitted||!f.isConnected||Date.now()>end||!safe(f)||challenge()||email.value!==job.email)return;
        if(pass.matches(':-webkit-autofill')&&button.form===f&&!button.disabled){
          submitted=true;f.requestSubmit(button);
        }
      };
      pass.addEventListener('change',login,{once:true});
      setTimeout(login,650);
      return;
    }
    if(job.page!=='product')return;
    const copy=job.copy;
    const block=()=>stop('fields','已暂停。请核对产品类目、图片、必填项和独立官网字段。未提交。');
    if(!signed()||!/(?:\bmewepak\b|sales@mewepak\.com)/i.test(document.body.innerText))
      return stop('identity','无法从页面核实 Mewepak 登录身份，未填入资料。');
    const unique=sel=>{
      const list=[...document.querySelectorAll(sel)].filter(x=>x.getClientRects().length&&!x.disabled);
      return list.length===1?list[0]:null;
    };
    const title=unique('input[name=product_name],input[name=prod_nm],input[name=product_nm],input[name=product_title]'),
      desc=unique('textarea[name=description],textarea[name=product_description],textarea[name=prod_desc],textarea[name=product_desc]'),
      web=unique('input[name=website],input[name=company_website],input[name=company_url],input[name=homepage]'),
      photo=unique('input[type=file][accept*="image"],input[type=file][name*="image"]'),
      button=unique('button[type=submit],input[type=submit]'),f=title?.form;
    if(!safe(f)||![desc,web,photo,button].every(x=>x&&x.form===f)||!f.isConnected||f.querySelector('input[type=password]')||
      !/^(post product|submit product|add product|publish product)$/i.test((button.innerText||button.value).trim()))return block();
    if(challenge())return stop('challenge','发布页需要本人验证，未提交。');
    const terms=()=>/upgrade|checkout|paid plan|buy credits|premium only|membership fee|advertising fee|\$\s*\d|i agree|prohibited|no external links/i.test(f.innerText);
    if(terms())return stop('fee','页面含费用或额外条款，未提交。');
    if(title.value||desc.value||photo.files.length||web.value&&web.value!==copy.website)return stop('existing','检测到原有资料，不覆盖或重发。');
    if(!set(title,copy.title)||!set(desc,copy.description)||!set(web,copy.website))return block();
    const image=await send('photo');
    if(!image?.data)return block();
    const transfer=new DataTransfer();
    transfer.items.add(new File([Uint8Array.from(atob(image.data),x=>x.charCodeAt(0))],'mewepak-coffee-pouch.webp',{type:'image/webp'}));
    if(photo.accept&&!/webp|image\/\*/i.test(photo.accept))return block();
    photo.files=transfer.files;photo.dispatchEvent(new Event('change',{bubbles:true}));
    const valid=()=>f.isConnected&&safe(f)&&!terms()&&!challenge()&&f.checkValidity()&&photo.files.length===1&&
      web.value===copy.website&&title.value===copy.title&&desc.value===copy.description&&!button.disabled&&button.form===f;
    if(!valid())return block();
    if(!(await send('claim'))?.ok||!valid())return stop('fields','未取得一次性额度或表单变化，未提交。请查工作台。');
    show('正在发送一次。请保留公开详情页地址，回工作台核验。');
    f.requestSubmit(button);
  }catch{await stop('layout','页面未符合预期，请核对。不会自动重试。')}
}
