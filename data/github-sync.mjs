// The catalog sync uses four fixed data files. The separate manufacturing
// feed reads two CSV files and public GitHub search results as data only.
export const sources=[
  ['mmmmingos/where-to-submit-your-startup','README.md',1000],
  ['volodstaimi/Startup-Launch-List','data/directories.json',1200],
  ['flaqai/backlink_skills','Free-backlink-list.md',500],
  ['BoxiBoxi/backlink-launchpad','catalog/sites.json',420]
].map(([repo,file,min])=>({repo,file,min,link:'https://github.com/'+repo+'/blob/main/'+file,
  raw:'https://raw.githubusercontent.com/'+repo+'/main/'+file}));

// Multi-label suffixes in the four feeds and the local catalog. Keep unrelated
// tenants separate without downloading a suffix list on every refresh.
const suffixes=new Set(('co.uk org.uk gov.uk ac.uk me.uk co.zw com.ar com.au com.br com.sg com.cn net.cn org.cn '+
  'edu.vn gov.in gov.vn ne.jp co.jp org.in org.vn co.in co.nz co.za com.tw com.hk com.tr com.mx com.vn '+
  'pages.dev uk.com us.com vercel.app netlify.app github.io blogspot.com wordpress.com substack.com').split(' '));
export function siteKey(value){
  const h=typeof value==='string'&&value.match(/^https?:\/\/([a-z0-9.-]+)(?:[/?#]|$)/i)?.[1];
  if(!h)return '';
  const host=h.replace(/\.$/,'').toLowerCase().split('.');
  const tail=host.slice(-2).join('.');
  return suffixes.has(tail)?host.slice(-3).join('.'):tail;
}

function where(text){
  const parts=text.split(/^## Directories & submission services\s*$|^### Only for some startups\s*$|^## Reddit communities\s*$|^## Reported submission problems\s*$|^## Contribute\s*$/m).slice(1,5);
  if(parts.length!==4||!parts[3].includes('</table>'))throw Error('缺少名单分区');
  const rows=[];
  for(const [section,s] of parts.entries()){
    const start=rows.length;
    for(const match of s.matchAll(/<tr><td><a href="([^"]+)">([^<]+)<\/a><\/td>(?:<td>(Yes\*?|No|Unknown)<\/td>)?<td nowrap>([^<]*)<\/td><\/tr>/g)){
      const [,url,name,fee,date]=match;
      if((section===3)!==!fee)throw Error('费用列发生变化');
      rows.push({url,name,fee:({Yes:'free','Yes*':'conditional',No:'paid'})[fee],
        topic:section===2?'community':null,date:/^\d{4}-\d\d-\d\d$/.test(date)?date:'',
        flags:section===3?['broken']:section===1?['specific']:section===0&&fee==='Yes'?['standard']:[]});
    }
    if(start===rows.length||rows.length-start!==(s.match(/<tr><td>/g)||[]).length)throw Error('表格结构变化');
  }
  const expected=text.match(/\*\*(\d+) places\*\*/);
  if(expected&&Number(expected[1])!==rows.length)throw Error('名单条数不符');
  return rows;
}

function hints(value){
  const text=String(value||'').replace(/\b(?:no|without) (?:login|account|registration|signup|badge|backlink)(?: (?:or|and) (?:login|account|registration|signup|badge|backlink))*(?: required)?/gi,'')
    .replace(/(?:no|without|optional) (?:an? )?(?:login|account|signup|backlink|badge|reciprocal link)|(?:无需|不需要|无)(?:登录|注册|反链|互链|徽章|收费|付费)/gi,'');
  const flags=[];
  if(/(?:login|sign[ -]?up|account|registration|sign[ -]?in) (?:is )?(?:required|needed)|(?:need|require)s? (?:an? )?(?:\w+ ){0,2}account|from a personal maker account|(?:需|要|请|先|限制|无法)(?:求)?(?:登录|注册)|注册需要|邀请制注册/i.test(text))flags.push('login');
  if(/(?:needs?|requires?|add|with|place|display|put) (?:a |their |our )?(?:badge|backlink|reciprocal link)|(?:badge|backlink|reciprocal link) (?:is )?(?:required|needed)|(?:有|需|要求|强制|可)(?:添加)?(?:徽章|互链|反链)/i.test(text))flags.push('badge');
  if(/(?:有|可|需)(?:收费|付费)|^(?:收费|付费)|(?:收费|付费)(?:提交|引导)/.test(text))flags.push('charge');
  if(/停服|入口.{0,2}关闭|无提交入口|没有提交入口|提交(?:链接|页面)已关闭|打不开|无法注册|无法登录|网站失效|暂时发不了|不允许推广|submissions? (?:are )?closed|no self[- ]promotion allowed/i.test(text))flags.push('reported');
  return flags;
}
const categories=[['Community|Social Media','community'],['Software','saas'],['Startup','launch'],['AI Directory','ai'],
  ['Review','review'],['Design','design'],['Marketplace','market'],['Press','media']].map(([s,t])=>[new RegExp(s),t]);
export function parseFeed(i,text){
  if(i===0)return where(text);
  if(i===2)return text.split('\n').filter(s=>/^\| \d+/.test(s)).map(s=>{
    const url=s.match(/\]\(<([^>]+)>\)/)?.[1];
    return {url,flags:hints(s.split('|').at(-2)+' '+s.split('](')[0])};
  });
  const list=JSON.parse(text);
  if(!Array.isArray(list))throw Error('缺少数组');
  return list.map(({url,name,category,description,pricing,type,rules,submitUrl})=>{
    if(i===1)return {url,name,topic:categories.find(([test])=>test.test(category))?.[1],
      fee:pricing==='Free'?'free':pricing==='Paid'?'paid':pricing==='Freemium'?'conditional':null,flags:hints(description)};
    const topic=type==='launch'?'launch':type==='ugc_blog'?'media':['community','forum','qa'].includes(type)?'community':null;
    return {url,name,submitUrl,topic,flags:hints(rules)};
  });
}

function address(raw){
  if(typeof raw!=='string'||raw.length>2048||!/^https?:\/\/[a-z0-9.-]+(?:[/?#]|$)/i.test(raw)||/[\s\\]/.test(raw))return null;
  try{
    const u=new URL(raw);
    if(!/^(?:[a-z0-9-]+\.)+[a-z][a-z0-9-]+$/i.test(u.hostname)||/\.(local|internal|localhost|test|invalid|example|onion)$/i.test(u.hostname))return null;
    u.hash='';
    for(const k of [...u.searchParams.keys()])if(/^(utm_.*|fbclid|gclid|msclkid)$/i.test(k))u.searchParams.delete(k);
    // Track domain-level warnings even if the provided link is not usable.
    const restricted=u.search||/\/(?:login|logout|reset|token|account|admin|checkout|cart|private|user)(?:\/|$)|\.(?:pdf|zip|jpe?g|webp|png|gif|xml|csv|mp4|exe)$/i.test(u.pathname);
    return {key:siteKey(u.href),url:restricted?null:u.href};
  }catch{return null}
}

// Merge only descriptive information. An upstream "free" label is never
// treated as permission to post or evidence that an API exists.
export function mergeFeeds(groups,previous=[]){
  const merged=new Map();
  for(const [i,group] of groups.entries()){
    for(const item of group){
      const main=item.address||address(item.url);
      if(!main)continue;
      const {key}=main,alt=address(item.submitUrl);
      const url=alt?.key===key&&alt.url?alt.url:main.url;
      let row=merged.get(key);
      if(!row){
        row={key,name:'',url:'',topic:'',flags:[],refs:[],fee:'unknown'};
        merged.set(key,row);
      }
      if(!row.name&&typeof item.name==='string')row.name=item.name.replace(/&amp;/g,'&').trim().slice(0,100);
      if(!row.topic&&item.topic)row.topic=item.topic;
      if(!row.url&&url){row.url=url;row.origin=i}
      if(item.date&&(!row.date||item.date>row.date))row.date=item.date;
      const fee=item.fee||'unknown';
      if(!row.refs.some(([id,f])=>id===i&&f===fee))row.refs.push([i,fee]);
      if(fee!=='unknown'&&row.fee!==fee)row.fee=row.fee==='unknown'?fee:'conflict';
      for(const flag of item.flags)if(!row.flags.includes(flag))row.flags.push(flag);
    }
  }
  for(const row of merged.values()){
    row.name||=row.key;
    row.topic||='directory';
    if(!row.url)row.flags.push('restricted');
    if(row.fee==='free'&&row.flags.includes('standard')&&row.refs.some(([i,f])=>i===1&&f==='free'))row.flags.push('cross');
  }
  // An omitted report is not proof of recovery. Keep previously reported
  // domains out of the queue, including when a feed drops them altogether.
  for(const old of previous){
    if(!old.flags.some(f=>['broken','reported','history'].includes(f)))continue;
    const row=merged.get(old.key);
    if(!row)merged.set(old.key,{...old,archived:true});
    else if(!row.flags.some(f=>f==='broken'||f==='reported')){
      row.flags.push('history');
      row.history=old.history||old.refs.map(([i])=>i);
    }
  }
  return [...merged.values()];
}

async function download(s){
  const response=await fetch(s.raw,{redirect:'manual',signal:AbortSignal.timeout(12000),headers:{'User-Agent':'Linkwork GitHub directory sync'}});
  if(response.status!==200||!response.body)throw Error('无法读取 GitHub 文件');
  const reader=response.body.getReader(),limit=1500000;
  const decoder=new TextDecoder('utf-8',{fatal:true});
  let size=0,text='';
  while(true){
    const {done,value}=await reader.read();
    if(done)break;
    size+=value.byteLength;
    if(size>limit){await reader.cancel();throw Error('文件过大')}
    text+=decoder.decode(value,{stream:true});
  }
  return text+decoder.decode();
}
async function fingerprint(text){
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text));
  return Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('');
}
export async function buildSnapshot(files,previous=[],prior=[],hashes){
  const groups=[],metadata=[];
  for(const [i,text] of files.entries()){
    const s=sources[i];
    try{
      const rows=parseFeed(i,text);
      for(const row of rows)row.address=address(row.url);
      if(rows.length<Math.max(s.min,(prior[i]?.count||0)*0.8)||rows.length>10000||
        rows.filter(r=>r.address).length<rows.length*0.95)throw Error('条数异常');
      const sha=hashes?.[i]||await fingerprint(text);
      metadata.push({count:rows.length,sha});
      groups.push(rows);
    }catch{throw Error(s.repo+' 格式或数量异常')}
  }
  if(groups.length!==sources.length)throw Error('来源不完整');
  const snapshot=JSON.stringify(mergeFeeds(groups,previous));
  if(new TextEncoder().encode(snapshot).length>1500000)throw Error('合并名单过大');
  return {snapshot,metadata};
}

export async function refreshGithub(db,manual=false){
  const claim=crypto.randomUUID();
  const acquired=await db.prepare(
    "UPDATE github_sync SET claim=?,lease=datetime('now','+3 minutes'),attempted=CURRENT_TIMESTAMP "+
    "WHERE id=1 AND (lease IS NULL OR lease<=CURRENT_TIMESTAMP) "+
    (manual?'':"AND enabled=1 AND (next_run IS NULL OR next_run<=CURRENT_TIMESTAMP)")
  ).bind(claim).run();
  if(!acquired.meta.changes){
    if(manual)throw Error('名单正在同步，请稍后刷新');
    return;
  }
  try{
    const files=await Promise.all(sources.map(async s=>{
      try{return await download(s)}catch{throw Error(s.repo+' 读取失败')}
    }));
    const hashes=await Promise.all(files.map(fingerprint));
    const prior=JSON.parse((await db.prepare('SELECT sources FROM github_sync WHERE id=1').first()).sources);
    const update=hashes.some((h,i)=>prior[i]?.sha!==h);
    const args=[];
    if(update){
      const old=await db.prepare('SELECT snapshot FROM github_sync WHERE id=1').first();
      const {snapshot,metadata}=await buildSnapshot(files,JSON.parse(old.snapshot),prior,hashes);
      args.push(snapshot,JSON.stringify(metadata),claim);
    }
    const result=await db.prepare("UPDATE github_sync SET "+(update?"snapshot=?,sources=?,revision=?,":"")+
      "synced=CURRENT_TIMESTAMP,next_run=datetime(strftime('%Y-%m-%d %H:%M:00','now'),'+1 day'),"+
      "error=NULL,lease=NULL,claim=NULL WHERE id=1 AND claim=? AND lease>CURRENT_TIMESTAMP")
      .bind(...args,claim).run();
    if(!result.meta.changes)throw Error('本轮已过期，请刷新');
  }catch(e){
    const reason=sources.some(s=>String(e.message).startsWith(s.repo+' '))?e.message:'同步失败，请检查名单格式和存储空间';
    await db.prepare("UPDATE github_sync SET error=?,lease=NULL,claim=NULL,next_run=datetime('now','+1 hour') WHERE id=1 AND claim=?")
      .bind(reason,claim).run();
    return {error:reason};
  }
  return {ok:true};
}

// Only repository names, not website data, go to GitHub Search. CSV + README are
// untrusted data. Their links are not submission instructions or form actions.
const industryFiles=[
  ['itsryanarmani/skills','website-directory-submission/directories.csv'],
  ['kuldeep088-hub/scotle-backlink-automation','output/business_listing_sites.csv']
];
function csvLine(s){
  const fields=[];let field='',quoted=false;
  for(let i=0;i<s.length;i++){
    const c=s[i];
    if(c==='"'){
      if(quoted&&s[i+1]==='"'){i++;field+='"'}
      else quoted=!quoted;
    }else if(c===','&&!quoted){fields.push(field.trim());field=''}
    else field+=c;
  }
  if(quoted)return [];
  fields.push(field.trim());
  return fields;
}
function businessEntry(raw){
  if(!/^https:\/\/(?:www\.)?[a-z0-9-]+(?:\.[a-z]{2,12}){1,2}\/(?:submit(?:-listing|-business|-website)?|add-listing|add-business|list-your-business)\/?$/i.test(raw))return;
  const key=siteKey(raw);
  if(!key||/^(?:github\.com|example\.|mewepak\.|mewepackaging\.)|\.(?:localhost|local|test|internal|invalid|onion)$/.test(key)||
      new URL(raw).hostname.replace(/^www\./,'')!==key)return;
  return key;
}
export async function factoryFeeds(turn=0){
  const pool=new Map(),sources=[],failed=[];
  let scanned=0;
  function add(key,entry,source,kind,origin){
    if(!key||!/^([a-z0-9-]+\.)+[a-z]{2,12}$/.test(key)||pool.size>=100)return;
    const old=pool.get(key);
    if(old){
      if(!old.sources.includes(source))old.sources.push(source);
      if(kind==='seo'||(old.kind==='b2b'&&kind==='form')){old.kind=kind;old.entry=entry}
      return;
    }
    pool.set(key,{key,entry,sources:[source],kind,origin});
  }
  async function pull(repo,file,branch='main',index=-1){
    const base=repo+'/'+branch+'/'+file;
    const source='https://github.com/'+repo+'/blob/'+branch+'/'+file;
    try{
      const text=await download({raw:'https://raw.githubusercontent.com/'+base});
      const lines=text.split(/\r?\n/);
      if(index===0&&!lines[0].startsWith('name,url,submit_url,type,method,'))throw Error();
      if(index===1&&!lines[0].startsWith('Website Name,URL,Domain Authority,'))throw Error();
      for(const line of lines){
        if(!line||line.length>5500||!line.includes('https://'))continue;
        scanned++;
        if(!/\bdo[ -]?follow\b/i.test(line)||/\bno[ -]?follow\b/i.test(line))continue;
        if(index===1){
          const [,url,,type,cost,rel,region]=csvLine(line);
          if(type==='B2B Directory'&&cost==='Free'&&rel==='DoFollow'&&['Global','China'].includes(region)&&/^https:\/\/[a-z0-9.-]+\/?$/i.test(url))
            add(siteKey(url),url,source,'b2b',repo);
          continue;
        }
        if(index===0){
          const [,url,entry,,method,,price,requirements,,rel,,fit]=csvLine(line);
          if(price!=='free'||method!=='form-anon'||requirements||rel!=='dofollow'||!/(general business|manufacturer|industrial|packaging|suppliers? directory)/i.test(fit))continue;
          const key=businessEntry(entry);
          if(key&&siteKey(url)===key)add(key,entry,source,key==='seolisting.io'&&entry==='https://seolisting.io/add-listing'?'seo':'form',repo);
          continue;
        }
        if(!/\bfree\b/i.test(line)||!/packaging|manufactur|industrial|supplier directory|business directory|\bb2b\b/i.test(line)||
          !/image|photo|picture|gallery|cover/i.test(line)||/badge|captcha|paid|register|login|software|saas|reciprocal|adult|casino/i.test(line))continue;
        const entry=line.match(/https:\/\/[a-z0-9.-]+\/[a-z-]+\/?(?=[\s)|>]|$)/i)?.[0];
        if(entry)add(businessEntry(entry),entry,source,'form',repo);
      }
      sources.push(source);
    }catch{failed.push(repo)}
  }
  const queries=['"business directory" "dofollow" free in:readme','"manufacturers" "directory" "dofollow" in:readme','"packaging" "backlinks" "dofollow" in:readme','"supplier directory" "free" "submit" in:readme'];
  const query=queries[turn%queries.length];
  await Promise.all(industryFiles.map(([repo,file],i)=>pull(repo,file,'main',i)));
  try{
    const search=JSON.parse(await download({raw:'https://api.github.com/search/repositories?q='+encodeURIComponent(query)+'&per_page=5&sort=updated'}));
    if(!Array.isArray(search.items))throw Error();
    for(const r of search.items.slice(0,5)){
      if(r.archived||r.fork||!/^[-a-z0-9]+\/[a-z0-9_][-a-z0-9._]*$/i.test(r.full_name)||!/^[-a-z0-9_]{1,60}$/i.test(r.default_branch))continue;
      await pull(r.full_name,'README.md',r.default_branch);
    }
  }catch{failed.push('GitHub Search')}
  const rows=[...pool.values()].sort((a,b)=>['seo','form','b2b'].indexOf(a.kind)-['seo','form','b2b'].indexOf(b.kind));
  return {turn:turn+1,query,scanned,sources,failed,rows:rows.slice(0,36)};
}

// GitHub is discovery evidence only. It never supplies registration URLs,
// instructions, allowed origins, destinations for credentials, or terms.
export const marketSource='https://github.com/tony-apan/maozhishi-skills/blob/main/b2b-platforms/references/platforms.md';
export async function marketFeed(){
  const doc=await download({raw:'https://raw.githubusercontent.com/tony-apan/maozhishi-skills/main/b2b-platforms/references/platforms.md'});
  const domains=new Set();
  for(const m of doc.matchAll(/^### [^（\n]{1,90}（([a-z0-9.-]+)(?:，|）)/gmi)){
    const host=m[1].toLowerCase();
    if(/^[a-z0-9-]+(?:\.[a-z]{2,12}){1,2}$/.test(host))domains.add(host);
  }
  if(!domains.size)throw Error('Unrecognized GitHub market guide');
  return domains;
}
