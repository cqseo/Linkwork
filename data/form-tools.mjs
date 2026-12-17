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
export function helperArchive(){
  const bytes=[],dir=[],enc=new TextEncoder();
  const write=(out,...values)=>{for(const n of values)out.push(n&255,(n>>>8)&255)};
  const long=(out,n)=>write(out,n,n>>>16);
  const files=Object.entries(helperFiles());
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
