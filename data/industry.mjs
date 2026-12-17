// These are planning suggestions only. No entry in this module enables a
// submission adapter, creates a platform account or schedules a request.
const routes=[
  ['coffee','咖啡烘焙商','/markets/coffee-tea/',[
    '新鲜烘焙咖啡豆装袋前如何安排排气阀测试','咖啡粉和整豆需要同一种阻隔膜吗','用实装对比平底袋和自立袋的货架表现']],
  ['pet','宠物食品品牌','/markets/pet-food/',[
    '高油宠粮包装怎样检查封口污染','大容量宠粮袋反复开合后的使用体验']],
  ['snacks','零食与糖果品牌','/markets/snacks-sweets/',[
    '脆片袋的充气余量怎样影响外箱装载','坚果包装开窗与避光之间的取舍']],
  ['drink','饮料灌装厂','/products/spout-pouch/',[
    '吸嘴内径与灌装头如何试配','果汁袋运输前应该检查哪些渗漏点']],
  ['frozen','冷冻食品工厂','/markets/frozen-food/',[
    '冷冻后袋材折角的实测方法','如何模拟冷链运输中的穿刺风险']],
  ['film','包装设备与代工厂','/products/roll-stock-films/',[
    '换卷前核对卷芯、卷径和放卷方向','印刷光标与自动包装机定位的配合']],
  ['stand','食品品牌采购','/products/stand-up-pouch/',[
    '净重相同为何需要不同袋型尺寸','底褶展开尺寸怎样影响站立稳定性']],
  ['design','包装设计师','/3d-preview/',[
    '如何用立体预览排查折边遮挡','包装图稿中拉链与关键信息的距离','从平面稿到样袋如何复核色彩与表面处理']],
  ['sample','采购与品控团队','/solutions/sample-kit/',[
    '采购初筛该索取哪几种样袋','从空袋到灌装线试机的收样检查表']]
];
// Source roles differ. In particular, editorial coverage and a PDF directory
// are not evidence of an HTML backlink.
const brief={
  home:'Mewepak manufactures custom printed flexible packaging in Shenzhen, China. Its product range includes stand-up pouches, flat-bottom bags, spouted pouches and printed roll stock for food, beverage and pet care brands.',
  coffee:'Mewepak supplies custom printed coffee bags and roll stock for whole beans and ground coffee. Roasters can compare flat-bottom and stand-up formats and discuss barrier films, degassing valves and closures before sampling.',
  pet:'Mewepak offers custom printed pouches for pet food and treats. Buyers can share their fill weight, closure preferences and packing method to discuss a suitable format.',
  snacks:'Mewepak supplies custom pouches and printed films for snacks and confectionery. Share product dimensions, fill weight and display requirements to compare packaging options.',
  drink:'Mewepak produces printed spout pouches. Beverage teams can review pouch dimensions, spout placement and filling requirements before requesting samples.',
  frozen:'Mewepak offers flexible packaging for frozen food brands. Share your product, storage conditions and filling process to discuss a suitable format.',
  film:'Mewepak supplies printed roll stock for packaging lines. Buyers can specify web width, repeat length, core diameter and unwind direction for review.',
  stand:'Mewepak supplies custom printed stand-up pouches. Compare formats and discuss size, finish and closure requirements for your product.',
  design:'Preview pouch artwork in 3D with Mewepak. Choose a format and rotate the mock-up to review artwork placement before sampling.',
  sample:'Compare Mewepak packaging samples for your product. Share the format and application to confirm sample availability, costs and delivery arrangements.'
};
const guides=[
  ['ensun','https://app.ensun.io/provider/claim','home','认领企业','register','先查公司是否已收录，再由有权限的同事认领。核对网址和企业身份。','https://help.ensun.io/en/articles/4-how-to-claim-your-company'],
  ['Packaging of the World','https://packagingoftheworld.com/faq','design','作品投稿','register','免费账号。仅提交拥有展示权的设计，注明实际设计、印刷与生产分工。','', 'free'],
  ['Roast Magazine','https://www.roastmagazine.com/industrydirectory','coffee','采购目录','none','2028 年刊可选 Bags & Packaging，2027-08-10 截止。年刊展示单独统计，不当作网页外链。','', 'free'],
  ['Daily Coffee News','https://dailycoffeenews.com/contact/','coffee','新闻线索','unknown','有真实咖啡包装新品、测试数据或行业消息时再联系编辑。'],
  ['Packaging Europe','https://www.packagingeurope.com/submissions/','film','本人撰稿','none','仅收人工撰写的文章。由技术人员独立撰稿，提供有权使用的图片，不发送 AI 文章或广告。','', 'free'],
  ['BeverageDaily','https://www.beveragedaily.com/Info/Press-Releases-Guidelines/','drink','编辑投稿','none','优先提供对饮料灌装行业有价值的测试结果，避免推销。'],
  ['Packaging Insights','https://www.packaginginsights.com/contactus.html','sample','编辑联系','none','按编辑部指引提供有出处的行业动态或研发信息。'],
  ['Petfood Industry','https://www.petfoodindustry.com/pet-food-market/article/15467890/press-releases-published-on-petfoodindustrycom-for-free','pet','规则待核','unknown','历史投稿说明。先核对当前联系人及宠物食品包装选题范围。'],
  ['FOOD ENGINEERING','https://www.foodengineeringmag.com/ext/resources/files/Documents/Contributed-Byline-Article-Guidelines_DT_SR.pdf','frozen','规则待核','unknown','阅读署名文章指南，先核实当期征稿安排，按编辑要求准备技术材料。'],
  ['Europages','https://help.europages.com/en/supplier/faqs','home','地区待核','unknown','先查重并确认公司注册地是否符合供应商资格，免费建档不保证通过审核。','https://help.europages.com/en/supplier/faqs']
];
const design=/pentawards|dieline|premedia/i;
const accounts=['unknown','none','register','verify','ready','expired','blocked'];
const methods=['unknown','email','google','company','other'];
const stages=['review','prepare','sent','listed','revise','skip'];
const related=(a,b)=>a===b||a.endsWith('.'+b)||b.endsWith('.'+a);
const samePath=(a,b)=>a.replace(/\/$/,'')===b.replace(/\/$/,'');
const site=u=>new URL(u).hostname.toLowerCase().replace(/^www\./,'');
// Some suppliers use separate application and public profile domains.
function platform(url){
  const host=site(url);
  if(host==='app.ensun.io')return 'ensun.io';
  if(host==='help.europages.com')return 'europages.com';
  return host;
}
function audienceFor(url){
  const path=new URL(url).pathname;
  return routes.find(([, ,suffix])=>samePath(path,suffix))?.[0]||'custom';
}

// Reuse only the most recent run for this project. A queued URL or a peer
// citation is never proof of a backlink to the project, nor an approved entry.
async function researchSignals(all,pid,rows,sourcePage){
  const pages=await all("SELECT source_url,state,checked,CASE WHEN state='found' THEN json_extract(evidence,'$.refs') END refs "+
    "FROM competitor_pages WHERE run_id=(SELECT id FROM competitor_runs WHERE project_id=? ORDER BY created DESC,rowid DESC LIMIT 1) ORDER BY id",pid);
  const groups=new Map();
  let pending=0,found=0;
  for(const page of pages){
    const url=sourcePage(page.source_url);
    if(!url)continue;
    const host=platform(url);
    if(!groups.has(host))groups.set(host,{pending:0,sources:[],peers:[]});
    const group=groups.get(host);
    if(['queued','reading'].includes(page.state)){pending++;group.pending++;continue}
    if(page.state!=='found'||!page.checked||!page.refs)continue;
    const peers=[...new Set(JSON.parse(page.refs).map(r=>r.peer).filter(Boolean))];
    if(!peers.length)continue;
    found++;
    group.sources.push({url,peers,checked:page.checked});
    group.peers=[...new Set([...group.peers,...peers])];
  }
  for(const row of rows)row.research=groups.get(row.host)||null;
  const details=[...groups].map(([host,g])=>({host,pending:g.pending,found:g.sources.length,peers:g.peers}))
    .sort((a,b)=>b.found-a.found||b.pending-a.pending||a.host.localeCompare(b.host));
  return {pages:pages.length,hosts:groups.size,pending,found,details};
}
function reviewNext(row,held){
  if(held)return ['hold','入口暂停或不可用，先复查渠道'];
  if(row.stage==='skip'||row.account==='blocked')return ['hold','已暂缓或资格受限'];
  if(row.live)return ['live','已核验目标页直链'];
  if(['sent','listed'].includes(row.stage))return ['verify','核对公开发布页及目标网址'];
  if(row.fee==='paid')return ['paid','收费渠道，先了解费用'];
  if(row.region!=='global'||row.kind==='地区待核')return ['region','核对企业注册地与准入条件'];
  if(row.kind==='采购目录'&&row.note.includes('年刊'))return ['print','确认是否提供网页版目录'];
  if(row.research?.sources.length)return ['peer','查看同行出处，核对申请规则'];
  if(row.research?.pending)return ['pending','先核验同行来源页'];
  if(row.account==='register'||row.account==='verify'||row.account==='expired')return ['account','核对账号要求与企业授权'];
  if(row.fee==='unknown')return ['fee','先确认是否收费'];
  return ['rules','核对内容要求与链接规则'];
}

export async function industryAction(db,op,p,{id,businessProfile,sourcePage,scan,auditExisting,qualityMap,hold}){
  const pid=id(p.project_id);
  const all=async(q,...args)=>(await db.prepare(q).bind(...args).all()).results;
  const pr=await db.prepare('SELECT * FROM projects WHERE id=?').bind(pid).first();
  if(!pr||pr.url!==p.target)throw Error('项目已切换，请刷新推广计划');
  const origin=new URL(pr.url).origin,own=site(pr.url);
  const profile=businessProfile(pr,null,[]);
  const packaging=profile.tags.includes('packaging')||own==='mewepackaging.com';
  const factory=packaging||profile.tags.includes('manufacturing');
  const tags=[...new Set([...(packaging?['packaging','flexible packaging','packaging design','packaging printing','packaging machinery','food packaging','包装','包装印刷']:[]),
    ...(factory?['manufacturing','industrial supplier','manufacturer','制造业']:[]),...profile.tags])].slice(0,100);
  if(op==='page'){
    if(p.confirm!==true||typeof p.landing!=='string'||!p.landing.startsWith(origin+'/')||/[?#\\]/.test(p.landing)||
        sourcePage(p.landing)!==p.landing||new URL(p.landing).origin!==origin||p.landing===pr.url)
      throw Error('请输入当前项目同源的公开子页面完整网址，去掉参数和片段');
    const page=await scan(p.landing,false,false);
    if(page.u!==p.landing||/\b(noindex|none)\b/i.test(page.robots))throw Error('页面跳转或设置了禁止索引，请先核对');
    const change=await db.prepare('INSERT INTO outreach_pages(project_id,url,title) VALUES(?,?,?) ON CONFLICT(project_id,url) DO UPDATE SET title=excluded.title,checked=CURRENT_TIMESTAMP')
      .bind(pid,page.u,page.title).run();
    return {saved:change.meta.changes===1};
  }
  const pages=[{key:'home',title:'项目主页',url:pr.url,ideas:[]}];
  if(own==='mewepackaging.com'&&pr.url===origin+'/'){
    pages[0].draft=brief.home;
    for(const [key,title,path,ideas] of routes)pages.push({key,title,url:origin+path,ideas,draft:brief[key]});
  }
  for(const page of await all('SELECT url,title,checked FROM outreach_pages WHERE project_id=? ORDER BY checked DESC,url',pid)){
    if(new URL(page.url).origin!==origin)continue;
    const prior=pages.find(a=>a.url===page.url);
    if(prior)prior.checked=page.checked;
    else{
      const key=packaging?audienceFor(page.url):'custom';
      pages.push({...page,key,ideas:routes.find(r=>r[0]===key)?.[3]||[]});
    }
  }
  const opportunities=new Map();
  function add(name,entry,key,kind,account,note,proof,fee,rank,region='global'){
    const host=platform(entry);
    if(related(host,own)||opportunities.has(host)||!entry.startsWith('https://'))return;
    const page=pages.find(r=>r.key===key)||pages[0];
    opportunities.set(host,{host,name,entry,kind,account,note,proof:proof||entry,fee:fee||'unknown',rank,region,
      landing:page.url,method:'unknown',stage:'review',revision:0,idea:'',updated:null});
  }
  const selected=packaging?guides:factory?guides.slice(0,1):[];
  for(const [name,entry,key,kind,account,note,proof,fee] of selected)
    add(name,entry,key,kind,account,note,proof,fee,kind.includes('待核')?2:1);
  const pool=await all("SELECT c.name,c.url,c.category,c.fee,c.notes,c.reason,c.region,c.source_url FROM catalog c "+
    "JOIN catalog_tags t ON t.url=c.url WHERE t.tag IN (SELECT value FROM json_each(?)) GROUP BY c.url ORDER BY count(*) DESC,c.name LIMIT 80",JSON.stringify(tags));
  for(const row of pool){
    const local=row.region!=='global';
    const rank=row.fee==='paid'||local?3:2;
    const key=packaging?(design.test(row.name)?'design':/packaging|packworld/i.test(row.name)?'stand':/prosource/i.test(row.name)?'film':'home'):'home';
    add(row.name,row.url,key,local?'地区待核':row.category==='media'?'行业媒体':'资源库候选','unknown',
      (local?'先确认企业地区资格。':'')+(row.notes||row.reason||'请先核对准入规则。'),row.source_url,row.fee,rank,row.region);
  }
  for(const row of await all("SELECT name,url,fee,notes,reason FROM resources WHERE project_id=? ORDER BY id DESC LIMIT 100",pid)){
    add(row.name,row.url,'home','项目资源','unknown',row.notes||row.reason||'请核对参与条件',row.url,row.fee,2);
  }
  const saved=await all('SELECT * FROM outreach_work WHERE project_id=?',pid);
  for(const work of saved){
    let row=opportunities.get(work.host);
    if(!row){
      add(work.name,work.entry,'home','历史任务','unknown','入口已不在推荐中，使用前请重新核对。',work.entry,'unknown',3);
      row=opportunities.get(work.host);
    }
    if(row)Object.assign(row,work);
  }
  const rows=[...opportunities.values()];
  const assets=await all("SELECT a.live_url,a.target_url,a.attr,a.state,a.checked,c.status FROM assets a LEFT JOIN asset_checks c ON c.asset_id=a.id WHERE a.project_id=?",pid);
  for(const row of rows){
    row.links=assets.filter(a=>platform(a.live_url)===row.host&&samePath(a.target_url,row.landing));
    row.live=row.links.some(a=>a.state==='live'&&a.status==='live');
  }
  if(op==='list'){
    const checks=await qualityMap(db,rows.map(r=>({url:r.entry})),pid);
    const research=await researchSignals(all,pid,rows,sourcePage);
    for(const row of rows){
      row.quality=checks.get(row.entry)||null;
      [row.review,row.next]=reviewNext(row,hold(row.quality)||row.quality?.dismissed);
    }
    return {project_id:pid,target:pr.url,industry:profile.industry,audience:profile.audience,pages,rows,research,
      peers:packaging?['packiro.com','epacflexibles.com','roastar.com']:[]};
  }
  const row=opportunities.get(p.host);
  if(!row||row.entry!==p.entry||row.revision!==p.revision)throw Error('渠道或进度已变更，请刷新列表');
  const page=pages.find(a=>a.url===p.landing);
  if(!page)throw Error('请选择本项目的落地页');
  if(op==='verify'){
    const source=sourcePage(p.source);
    if(!source||platform(source)!==row.host||p.confirm!==true||page.url!==row.landing)throw Error('请先保存落地页，并使用本渠道域名下的公开发布页');
    // Only the server-selected project page is accepted. The general audit
    // endpoint never accepts an override supplied via JSON by the client.
    return auditExisting(db,{project_id:pid,target:pr.url,confirm:true,sources:[source]},page.url);
  }
  if(op!=='save'||!accounts.includes(p.account)||!methods.includes(p.method)||!stages.includes(p.stage)||
    typeof p.idea!=='string'||p.idea&&!page.ideas.includes(p.idea))throw Error('请选择有效的账号状态、进度和选题');
  const fields=[page.url,p.account,p.method,p.stage,p.idea];
  const changed=row.revision?
    await db.prepare("UPDATE outreach_work SET landing=?,account=?,method=?,stage=?,idea=?,revision=revision+1,updated=CURRENT_TIMESTAMP WHERE project_id=? AND host=? AND revision=?")
      .bind(...fields,pid,row.host,row.revision).run():
    await db.prepare("INSERT OR IGNORE INTO outreach_work(project_id,host,entry,name,landing,account,method,stage,idea) VALUES(?,?,?,?,?,?,?,?,?)")
      .bind(pid,row.host,row.entry,row.name,...fields).run();
  if(!changed.meta.changes)throw Error('其他窗口已经更新，请刷新后再试');
  return {saved:true,revision:row.revision+1};
}
