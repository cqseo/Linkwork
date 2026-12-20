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
  ['TradersCity','https://www.traderscity.com/board/profile.php?mode=register','home','B2B 产品目录','register','需授权的企业代表注册。确认公开联系方式后再填写产品图片、规格和公司网址。平底袋样例有官网直链，图片仅宽 300 像素。','https://www.traderscity.com/board/products-1/offers-to-sell-and-export-1/custom-brown-kraft-paper-flat-bottom-pouch-570693/','free'],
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
// Keep editorial, portfolio and generic software listings out of the
// supplier view. Hosts refer to existing guides and tagged catalog records.
const supplierHosts=new Set(['ensun.io','traderscity.com','europages.com','factodex.com','industorya.com','openfirmlist.com',
  'packagingstrategies.com','help.thomasnet.com','us.kompass.com','localsuppliers.eu','unitemfg.com',
  'prosource.org','roastmagazine.com']);
const design=/pentawards|dieline|premedia/i;
// Planning only. Match the project's own phrases, not the suggestions generated
// from another vertical. No new domains are fetched or added to the catalog here.
const sectors=[
  ['pack','包装与印刷','品牌采购与包装设计团队','packaging|stand up pouch|stand up pouches|包装|自立袋',
    'packaging|flexible packaging|packaging design|packaging printing|food packaging|包装|包装印刷',
    '按食品、饮料或日化场景选落地页，备好样袋照片、材料说明与可公开的测试结果。','如何比较包装样品的封口效果|印前检查如何减少打样返工',''],
  ['factory','制造与供应','采购方与分销商','manufacturing|manufacturer|manufacturers|industrial supplier|oem factory|cnc factory|cnc machining|machining factory|contract manufacturer|制造业|制造商|工厂|工业供应商',
    'manufacturing|industrial supplier|manufacturer|制造业|工业供应商',
    '核对工厂所在地、企业名称和产品类别，优先整理可验证的生产能力与样品资料。','采购商如何核对打样条件|询价前需要准备的产品规格',''],
  ['store','电商独立站','线上购物者与商品评测者','online store|online shop|ecommerce store|e commerce store|shop online|shopify store|网店|网上商城|电商独立站|在线商店',
    'ecommerce|e commerce|online store|网店|website design',
    '先确认网站可下单，核对配送地区、退换政策和商品图片授权。线上店铺要单独确认实体商家资格。','不同配送地区的收货流程|如何按使用场景选择产品','ecomm.design'],
  ['ai','AI 应用','寻找具体工作流程的团队','ai tool|ai tools|ai generator|ai assistant|ai agent|ai agents|ai powered|ai application|ai 工具|ai工具|智能体|人工智能工具',
    'ai tools|ai tool|ai agent|ai application|ai generator|人工智能工具',
    '备好可复现示例、模型能力边界、数据使用说明与价格，先核对收录范围。','如何用同一组输入比较输出质量|处理用户资料前要检查什么','toolscout.ai aidirectori.es aivalley.ai makerhunt.io launchboosts.com'],
  ['tool','软件与在线工具','软件用户与开发者','online tool|online tools|web tool|web app|online converter|online calculator|saas|software as a service|developer tools|devtools|在线工具|線上工具|开发工具|在线转换器',
    'web tool|online tool|online tools|web app|在线工具',
    '准备可访问的功能页、真实演示、免费范围及收费说明。确认是否要求创作者本人提交。','第一次使用时如何完成核心任务|免费方案有哪些使用限制','10015.io nextgentools.me awesomeindie.com hunt0.com arcapush.com realrank.lol zearches.com'],
  ['app','移动应用','手机用户与应用评测者','ios app|android app|mobile app|iphone app|安卓应用|移动应用|手机应用',
    'ios app|android app|iphone app|安卓应用',
    '确认应用已上架及可用地区，整理商店链接、版本说明、开发者信息与截图。','新版本解决了哪些使用问题|离线场景和跨设备使用说明','appagg.com dealmyapp.com'],
  ['plugin','插件与扩展','软件用户和集成开发者','wordpress plugin|wordpress plugins|chrome extension|chrome 插件|chrome 扩展|browser extension|firefox extension|firefox 插件|edge extension|edge 插件|shopify app|wordpress插件|wordpress 插件|浏览器扩展|浏览器插件|shopify 插件',
    '',
    '按实际支持的宿主平台筛选，备好兼容版本、权限说明、安装包和变更记录。','安装前怎样核对兼容版本|各项扩展权限的用途',''],
  ['design','设计与创意工具','设计师与创意团队','design tool|design tools|web design tool|design resources|ui kit|设计工具|设计素材',
    'design tool|design resources|ui kit|设计工具',
    '准备原创样张，说明素材授权范围、使用场景和定价，区分工具推荐与作品评奖。','从原始素材到成品的工作流程|如何选择适合团队的授权方式','toools.design bestwebdesigntools.com'],
  ['game','独立游戏','玩家与游戏发行方','browser game|web game|html5 game|indie game|puzzle game|网页游戏|小游戏|独立游戏|益智游戏',
    'web game|indie game|html5 game|网页游戏',
    '核对试玩条件、支持设备、分发协议和素材权属，重点准备可玩的版本。','新玩家的第一局体验|不同设备上的操作差异',''],
  ['learn','教育资源','教师、学生与家长','education|teaching|learning resources|educational resources|教学资源|教育资源|在线教育',
    'education|teaching|learning resources|教育',
    '标明适用年龄、学习目标和使用许可，准备公开样课，避免包含学生个人资料。','教师如何安排一次课堂练习|用一个实例说明学习效果',''],
  ['local','本地服务','所在地区的消费者','local business|salon|restaurant|head spa|本地商家|餐厅|门店|美容院|头疗',
    'local business|本地商家',
    '先核对地区资格和已有门店，统一真实店名、营业时间与服务范围。','初次到店的预约流程|如何选择合适的服务项目','brownbook.net addonbiz.com'],
  ['agency','数字服务机构','项目采购人与品牌团队','digital agency|marketing agency|software agency|design agency|web development agency|数字营销机构|网站开发公司|设计公司',
    'digital agency|marketing agency|software agency|design agency|web development agency',
    '按业务类别准备有权公开的客户案例、服务范围与交付说明，核实评价授权。','一个项目怎样从需求变成验收清单|如何比较不同交付方案',''],
  ['open','开源与开发者项目','开发者和维护者','open source|open source software|开源项目|开源软件|开源工具',
    'open source|开源项目|开源软件|developer tools',
    '核对代码仓库、许可证、维护状态和最小运行示例，区分开源软件与托管服务。','从安装到第一次运行|如何选择自托管或托管服务',''],
  ['play','游乐设备','乐园运营商和设施采购方','indoor playground|outdoor playground|playground equipment|trampoline park|室内乐园|游乐设备|蹦床公园',
    'playground equipment|amusement equipment|游乐设备',
    '区分场地运营方和设备供应商，核对协会会员地区要求、项目图库授权与适用标准。','如何按场地尺寸整理询价清单|定制项目前期需要哪些现场资料',''],
  ['creator','内容创作与贴图','创作者与社交应用用户','stickers|sticker maker|sticker pack|gif maker|贴图|貼圖|表情包|动图制作',
    'stickers|sticker|贴图|表情包',
    '核对作品与字体版权、文件规格和平台授权，区分作品分发与可点击的网页链接。','不同聊天应用的图片规格对比|透明背景贴图的导出检查','']
];
function strategies(profile,own,containsTopic){
  const matched=[];
  for(const [key,title,audience,terms,tags,material,ideas,sources] of sectors){
    const term=terms.split('|').find(word=>containsTopic(profile.primary,word));
    if(key==='store'&&/(?:saas|plugin|integration|software|extension|app) for (?:an? |your )?(?:online |shopify |e commerce )?(?:store|shop)|网店管理软件/.test(profile.primary))continue;
    if(!term&&!(key==='pack'&&own==='mewepackaging.com'))continue;
    const labels=tags?tags.split('|'):[];
    if(key==='plugin'){
      if(profile.primary.includes('wordpress'))labels.push('wordpress plugin','wordpress 插件');
      if(profile.primary.includes('shopify'))labels.push('shopify app','shopify 插件');
      const browsers=['chrome','firefox','edge'].filter(b=>containsTopic(profile.primary,b));
      for(const b of browsers.length?browsers:/浏览器|browser/.test(profile.primary)?['chrome','firefox','edge']:[])labels.push(b+' extension');
    }
    matched.push({key,title,audience,term:term||own,tags:labels,material,ideas:ideas.split('|'),sources:sources.split(' ').filter(Boolean)});
  }
  return matched.slice(0,4);
}

// Distinguish a platform requirement from the operator's own account status.
// Only fixed labels are persisted from HTML checks. Ignore menus, form fields,
// free pricing, and generic login links as proof of a registration requirement.
const notices={login:'公开说明提示提交需登录',none:'公开说明提示提交免注册',email:'公开说明提示需验证邮箱',conflict:'公开说明中的账号要求不一致'};
export function publicRequirement(copy){
  const s=String(copy).toLowerCase().replace(/\s+/g,' ');
  const no=/\b(?:no (?:account|registration|login) (?:is )?(?:required|needed) to (?:submit|list|apply)|submit (?:without (?:an? )?(?:account|registration|login)|as a guest))\b|(?:免注册|无需(?:登录|注册))(?:即可|可直接|就能)?(?:提交|投稿|申请)/.test(s);
  const yes=/\b(?:(?:you must|you need to|please) (?:log in|sign in|register|create an account) (?:first )?(?:to|before you) (?:submit|list|apply)|(?:login|registration) (?:is )?required to (?:submit|list|apply))\b|(?:请先登录后|登录后才[可能]|注册后才[可能])(?:提交|申请|投稿)/.test(s.replace(/\bno (?:account|registration|login) (?:is )?required/g,''));
  const email=/\b(?:verify|confirm) your email (?:address )?(?:to|before you) (?:submit|list|apply)\b|验证邮箱后才[可能](?:提交|投稿|申请)/.test(s);
  if(no&&yes)return notices.conflict;
  return yes?notices.login:email?notices.email:no?notices.none:null;
}
function requirement(row){
  const text=['catalog','guide','review'].includes(row.origin)?row.note:'';
  const flags=row.flags||[];
  let kind='unknown';
  if(row.initial==='register'||flags.includes('login'))kind='login';
  if(flags.includes('accountless'))kind='none';
  if(/需注册并验证邮箱|须验证邮箱|需验证邮箱/.test(text))kind='email';
  else if(/先认领已有|注册后认领|认领企业|创建或认领|本人认证|本人验证|需要商业账号/.test(text)||row.kind==='认领企业')kind='claim';
  else if(/免注册|无需注册|无须注册|无需登录|无须登录/.test(text))kind='none';
  else if(/需登录|需要登录|需注册|须注册|登录后|本人登录|并登录投稿|需账号|需创作者账号|使用开发者账号|需开发者账号|用本人账号|用创始人账号|创建账号后|注册创作者|需要免费会员注册|入口注册供应商|通过登录页进入/.test(text))kind='login';
  const observed=Object.keys(notices).find(k=>row.observed===notices[k]);
  const origin={guide:'行业指南',catalog:'资源库说明',review:'渠道规则记录',project:'本项目',history:'历史记录'}[row.origin];
  const prior=kind;
  if(observed==='conflict'||(observed==='none'&&['login','claim'].includes(kind))||
     (kind==='none'&&observed==='login'))kind='conflict';
  else if(kind==='unknown'&&observed)kind=observed;
  return {kind,origin,date:row.date||'',prior,observed:observed||'',checked:row.observed?row.quality?.checked:null,
    flags:[...new Set([...flags.filter(k=>['email','badge','editorial','maker','specific'].includes(k)),
      ...(/需联系邮箱|需要联系邮箱|验证邮箱/.test(text)?['email']:[])])]};
}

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
  const pages=await all("SELECT source_url,state,checked,CASE WHEN state='found' THEN evidence END evidence "+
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
    if(page.state!=='found'||!page.checked||!page.evidence)continue;
    let evidence;
    try{evidence=JSON.parse(page.evidence)}catch{continue}
    if(!Array.isArray(evidence?.refs))continue;
    const refs=evidence.refs.filter(r=>r&&typeof r.peer==='string'&&r.peer);
    const peers=[...new Set(refs.map(r=>r.peer))];
    if(!peers.length)continue;
    found++;
    const pageNoFollow=/\b(?:nofollow|none)\b/i.test(evidence.robots||'');
    group.sources.push({url,peers,checked:page.checked,attrs:[...new Set(refs.map(r=>linkAttrs(pageNoFollow?'nofollow '+r.rel:r.rel)))],
      noindex:/\b(?:noindex|none)\b/i.test(evidence.robots||''),myLink:evidence.myLink===true});
    group.peers=[...new Set([...group.peers,...peers])];
  }
  for(const row of rows)row.research=groups.get(row.host)||null;
  const details=[...groups].map(([host,g])=>({host,pending:g.pending,found:g.sources.length,peers:g.peers}))
    .sort((a,b)=>b.found-a.found||b.pending-a.pending||a.host.localeCompare(b.host));
  return {pages:pages.length,hosts:groups.size,pending,found,details};
}
// One current step per platform. Reading a plan never writes a task or contacts a platform.
export function registrationStep(row,accounts=[]){
  const req=row.requirement,flags=req.flags;
  const linked=accounts.find(a=>a.action==='linked');
  const reuse=accounts.some(a=>a.action==='available');
  const cautions=[];
  if(row.fee==='paid')cautions.push('涉及付费，先确认预算');
  if(row.region!=='global'||row.kind==='地区待核')cautions.push('核对注册地与服务地区');
  if(row.review==='print')cautions.push('确认是否提供线上收录');
  if(flags.includes('badge'))cautions.push('核对徽章和展示期限');
  if(flags.includes('specific')||flags.includes('maker'))cautions.push('核对申请人资格');
  if(row.fee==='unknown')cautions.push('费用待确认');
  const step=(kind,hint)=>({kind,hint,cautions});
  if(row.review==='hold')return step('paused',row.next);
  if(row.live||['sent','listed'].includes(row.stage))return step('tracked','已进入发布跟进，避免重复申请。');
  if(row.disagreement||req.kind==='conflict'||row.origin==='history')
    return step('rules','核对官网最新要求与原记录，暂不建议新建账号。');
  if(linked?.needs_review||linked?.status==='blocked')
    return step('book','已关联的账号受限或超出使用规则，先核对台账。');
  if(row.account==='verify'||linked?.status==='verify')
    return step('verify','由本人核实邮箱或企业身份，完成后更新对应记录。');
  if(row.account==='expired'||linked?.status==='expired')
    return step('expired','由本人检查原账号的访问权限，避免重复注册。');
  if(row.account==='ready'||linked?.status==='ready')
    return step('ready',linked?'台账已关联可用账号，单站进度仍独立。':'已记录账号可用，无需重复注册。');
  if(row.priority==='conditions'||flags.includes('maker'))
    return step('conditions','先确认申请条件，符合要求后再处理账号。');
  if(req.kind==='email'||req.observed==='email')
    return step('email','平台提示需要验证邮箱，先核对邮箱归属，尚未发起验证。');
  if(row.account==='none'||req.kind==='none')return step('exempt','有免注册记录，仍需核实当前规则。');
  if(reuse)return step('reuse','已有可关联的账号，确认企业授权与名额后可复用。');
  if(accounts.length)return step('book','同平台有账号记录，需核对状态、多站规则或名额。');
  if(req.kind==='claim')return step('claim','先查找现有企业资料，核实认领资格与授权人。');
  if(req.kind==='login'||row.account==='register')
    return step('register','先核对已有账号和登录方式，确认需要后再由本人注册。');
  return step('rules','查看平台申请说明，确认是否要求注册、登录或验证。');
}
function registrationPlan(rows,book){
  const byHost=new Map();
  for(const item of book||[]){
    if(item.status==='archived')continue;
    if(!byHost.has(item.host))byHost.set(item.host,[]);
    byHost.get(item.host).push(item);
  }
  for(const row of rows)row.setup=registrationStep(row,byHost.get(row.host));
}

// A project-specific order for manual research, never a submission decision.
// Only direct observations contribute link points. Keep directory hints separate.
function linkAttrs(value){
  const tokens=String(value||'').toLowerCase().split(/\s+/);
  const marks=['nofollow','sponsored','ugc'].filter(k=>tokens.includes(k));
  return marks.length?marks.join(' '):tokens.length===1&&tokens[0]==='follow'?'follow':'unknown';
}
function recent(stamp,days,now){
  if(!stamp)return false;
  const t=Date.parse(/^\d{4}-\d\d-\d\d /.test(stamp)?stamp.replace(' ','T')+'Z':stamp);
  return t<=now&&t>=now-days*86400000;
}
export function assessChannel(r,tasks=[],otherLinks=[],form=null,now=Date.now()){
  const sources=r.research?.sources||[],flags=r.requirement.flags;
  const eligible=sources.filter(s=>!s.noindex&&recent(s.checked,90,now));
  const peers=new Set(eligible.flatMap(s=>s.peers));
  const rels=[...new Set(eligible.flatMap(s=>s.attrs))];
  const observed=rels.filter(k=>k!=='unknown');
  const own=[...new Set(r.links.filter(a=>a.state==='live'&&a.status==='live').map(a=>linkAttrs(a.attr)))];
  const checked=r.quality?.state==='good'&&recent(r.quality.checked,30,now);
  const fit=r.origin==='guide'?(r.rank===1?30:22):r.origin==='review'?22:
    r.origin==='catalog'?15+3*Math.min(5,r.hits?.length||0):r.origin==='project'?8:0;
  const peerPoints=peers.size>1?14:peers.size?10:0;
  const attrPoints=!observed.length?0:observed.every(k=>k==='follow')?10:
    observed.some(k=>k.includes('sponsored')||k.includes('ugc'))?2:5;
  const proof=(checked?6:0)+peerPoints+attrPoints;
  const cost=r.fee==='free'?15:r.fee==='paid'?0:4;
  const editorial=flags.includes('editorial')||['编辑投稿','编辑联系','本人撰稿','作品投稿','新闻线索','行业媒体'].includes(r.kind);
  const identity=r.requirement.kind==='claim'||flags.includes('maker');
  const known=r.requirement.kind!=='unknown'||['ready','none','verify','expired'].includes(r.account)||['ready','verify','expired'].includes(r.setup.kind);
  const hard=editorial||identity||flags.includes('badge');
  const ready=['ready','exempt'].includes(r.setup.kind);
  const effort=hard?3:ready?10:!known?4:['verify','expired','email'].includes(r.setup.kind)?5:7;
  const difficulty=hard?'high':ready?'low':known?'medium':'unknown';
  const blockers=[];
  if(r.fee==='paid')blockers.push('仅有收费记录，先确认预算');
  if(r.region!=='global'||r.kind==='地区待核')blockers.push('核对企业所在地是否符合要求');
  if(r.review==='print')blockers.push('年刊收录，网页链接待确认');
  if(r.disagreement||r.requirement.kind==='conflict')blockers.push('账号要求存在分歧');
  if(flags.includes('specific')||flags.includes('maker'))blockers.push('需要特定身份或资质');
  if(flags.includes('badge'))blockers.push('核对徽章及展示要求');
  if(form?.warning)blockers.push(form.review);
  if(r.origin==='history')blockers.push('旧入口需要重新核实');
  if(r.kind==='规则待核')blockers.push('需要核对最新投稿条件');
  if(r.setup.kind==='book')blockers.push('已有账号需核实使用范围或状态');
  const access=blockers.length?0:!known?8:['verify','expired'].includes(r.setup.kind)?9:15;
  const summary=[];
  if(checked)summary.push('近期入口检查 +6');
  if(peers.size){
    summary.push(peers.size+' 家同行 +'+peerPoints);
    summary.push('链接属性 +'+attrPoints);
  }
  if(sources.length>eligible.length)summary.push('过期或限制索引的来源未加分');
  if(r.research?.pending)summary.push(r.research.pending+' 页待核验，未加分');
  const parts=[
    [fit,30,r.why],
    [proof,30,summary.join(' · ')||'缺少近期入口或同行链接证据'],
    [cost,15,r.fee==='free'?'有免费途径，仍需核对当前方案':r.fee==='paid'?'记录为收费':'费用待核实'],
    [access,15,blockers.join('。')||(!known?'账号要求待核实':r.setup.hint)],
    [effort,10,editorial?'需准备作品或编辑材料':identity?'涉及企业认领或身份核实':hard?'需要核对徽章条件':
      ready?'已记录可用账号或免注册途径':!known?'审核步骤尚不明确':'需要登录、注册或本人验证']
  ];
  const score=fit+proof+cost+access+effort;
  let group='check',next;
  const active=tasks.filter(t=>t!=='skipped');
  if(r.live){group='live';next='已有目标页直链，定期复核即可'}
  else if(active.length||['sent','listed'].includes(r.stage)||r.links.length||otherLinks.length||sources.some(s=>s.myLink)){
    group='track';
    next=active.includes('scheduled')?'已有排期，请勿重复提交':r.links.length?'目标页有历史链接，请复查当前状态':
      otherLinks.length?'本站其他落地页已有直链，请先核对':sources.some(s=>s.myLink)?'同行来源页也提及本站，请先核验目标网址':
      active.length?'已有发布任务，请先查看原任务':'已提交或已收录，请核对公开链接';
  }else if(r.review==='hold'||tasks.includes('skipped')){
    group='hold';next=r.review==='hold'?r.next:'已有跳过记录，请先复核原任务';
  }else if(blockers.length){group='restricted';next=blockers[0]}
  else if(score>=60&&fit>=20&&r.fee==='free'&&known&&!['verify','expired'].includes(r.setup.kind)){
    group='first';next=editorial?'核对作品授权、投稿要求和链接政策':identity?'核对认领资格及官网链接显示条件':'核实当期免费收录和链接规则';
  }else next=r.fee!=='free'?'先核对费用与免费收录范围':!known?'先核对账号和申请条件':
    ['verify','expired'].includes(r.setup.kind)?r.setup.hint:'补充相关性或公开链接证据';
  const candidate=['first','check','restricted'].includes(group);
  return {group,next,score:candidate?score:null,parts:candidate?parts:[],difficulty,rels,own,
    hint:linkAttrs(r.attrHint),otherLinks,tasks:[...new Set(tasks)],eligible:eligible.length,
    blockers,checked,peerCount:peers.size};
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
  if(row.account==='verify'||row.account==='expired')return ['account','由本人核实账号状态'];
  if(row.account!=='ready'&&(row.account==='register'||['login','claim','email'].includes(row.requirement.kind)))return ['account','核对账号要求与企业授权'];
  if(row.fee==='unknown')return ['fee','先确认是否收费'];
  return ['rules','核对内容要求与链接规则'];
}

// Only explicit public copy. Never seed a legal name from a page title, import
// account identifiers or fetch a supplied logo.
const profileLimits={company:160,brand:100,tagline:160,description:1500,products:600,logo:500};
async function publicProfile(db,pr){
  try{
    const row=await db.prepare('SELECT fields,revision,updated FROM company_profiles WHERE project_id=?').bind(pr.id).first();
    return {fields:row?JSON.parse(row.fields):{},revision:row?.revision||0,updated:row?.updated||null,limits:profileLimits};
  }catch(e){
    if(/no such table: (?:main\.)?company_profiles/.test(e.message))return null;
    throw e;
  }
}
async function updateProfile(db,pr,p){
  const {fields,revision}=p;
  if(p.confirm!==true||!Number.isSafeInteger(revision)||revision<0||!fields||typeof fields!=='object'||
     Array.isArray(fields)||Object.keys(fields).some(k=>!Object.hasOwn(profileLimits,k)))
    throw Error('请核对网站及公开资料字段。');
  const clean={};
  for(const [k,max] of Object.entries(profileLimits)){
    const v=fields[k];
    if(typeof v!=='string'||v.length>max||/[\x00-\x08\x0b-\x1f\x7f]/.test(v.replace(/\r\n/g,'\n'))||
       (!['description','products'].includes(k)&&/[\r\n]/.test(v)))throw Error('请检查各项内容的长度和格式。');
    if(/[^\s@]+@[^\s@]+|(?:password|api[_ -]?key|bearer|验证码|密码)\s*[:：= ]\s*\S/i.test(v))
      throw Error('请移除邮箱、密码或其他登录信息，只保存公开介绍。');
    clean[k]=v.trim();
  }
  if(clean.logo){
    let u;
    try{u=new URL(clean.logo)}catch{}
    if(!u||u.protocol!=='https:'||u.origin!==new URL(pr.url).origin||u.username||u.password||
      /[?#\\]/.test(clean.logo)||!/^https:\/\//i.test(clean.logo)||!/[.](png|jpe?g|webp|svg|gif|avif|ico)$/i.test(u.pathname))
      throw Error('Logo 请用官网同源的 HTTPS 图片网址，去掉参数和片段。');
  }
  const payload=JSON.stringify(clean);
  const result=revision?await db.prepare('UPDATE company_profiles SET fields=?,revision=revision+1,updated=CURRENT_TIMESTAMP WHERE project_id=? AND revision=?')
    .bind(payload,pr.id,revision).run():await db.prepare('INSERT OR IGNORE INTO company_profiles(project_id,fields) VALUES(?,?)')
    .bind(pr.id,payload).run();
  if(!result.meta.changes)throw Error('资料已在其他窗口更新，请重新读取后再保存。');
  return {saved:true,revision:revision+1};
}
// A preview rule never authorizes a channel or changes a submission payload.
// Ranges below describe the existing Linkwork connectors, not a live form scan.
const connectorCopy={
  sitesontop:[{},'只发送域名，由平台读取简介并分类。'],
  rssamp:[{brand:[3,90],description:[150,1500]},'需另选 1–3 篇官网技术文章，核验封面、摘要并授权公开托管，通知邮箱单独填写。','plain'],
  azn8:[{brand:[2,80],tagline:[10,160],description:[80,4000]},'绑定验证账号后选择分类，仅限软件、工具与初创项目。','plain'],
  promoteindex:[{brand:[2,60],tagline:[10,120],description:[80,2000]},'选择分类及建站工具，可附官网品牌图。','plain'],
  techtools:[{brand:[2,100],tagline:[10,150],description:[80,2000]},'核对工具或创业项目资格，可附正方形品牌图。','plain'],
  listicle:[{brand:[2,60],tagline:[10,120],description:[80,1500]},'选择工具分类。','plain'],
  neuronfeed:[{brand:[2,100],tagline:[5,160],description:[50,2000]},'仅限符合条件的 AI 项目，需管理邮箱。','english'],
  develif:[{brand:[2,100],description:[20,500]},'选择分类并确认管理邮箱。','latin'],
  listedstartups:[{brand:[2,120],tagline:[5,160],description:[20,4000]},'核对分类及公开路径。','text'],
  postlaunchkit:[{brand:[2,100],tagline:[5,240],description:[20,500]},'核对分类及管理邮箱。','text'],
  launchsignal:[{brand:[2,120],description:[20,2000]},'核对分类及管理邮箱。','text'],
  makeroo:[{brand:[2,60],tagline:[5,100],description:[20,2000]},'仅限免费网页产品，需分类和管理邮箱。','line'],
  curlship:[{},'另需本人确认管理邮箱。'],
  builtindie:[{},'仅使用网站首页。'],
  seventhfeed:[{},'先核对项目资格。']
};
const specialistForms=[
  {name:'ensun',entry:'https://app.ensun.io/provider/claim',proof:'https://help.ensun.io/en/articles/4-how-to-claim-your-company',
    fields:['company','website','description'],required:['company','website','description'],limits:{description:[100]},format:'secure',
    account:'企业认领，同一邮箱不能认领多家企业。',review:'确认有权管理该企业，核对已有档案。',
    manual:'所在地、成立年份、员工人数、行业和标签。Logo 可选，JPG 或 PNG，最大 2 MB。'},
  {name:'Factodex',entry:'https://factodex.com/pages/for-manufacturers',proof:'https://factodex.com/pages/apply',
    fields:['company','website','products'],required:[],account:'制造企业申请，各公司需单独提供资料。',
    review:'平台可直接发布后再修改。Checked 级别起展示官网链接，Checked 链接带 nofollow。',warning:true,
    manual:'本人核对国家、登记号、工作邮箱、联系人和电话，确认生产商身份、材料权利及发布授权。'},
  {name:'Packaging of the World',entry:'https://packagingoftheworld.com/faq',fields:['brand','website'],required:[],
    account:'账号登录，提交本人有权展示的包装作品。',review:'由编辑筛选设计作品，企业简介不能代替项目说明。',
    manual:'准备项目说明、设计署名和作品图。最多 10 张 JPG、PNG 或 GIF，每张小于 3 MB。'}
];
export function formLibrary(officialGuides,listingSites,helperRule){
  const forms=specialistForms.map(s=>({source:'官网说明',date:'2026-12-17',...s}));
  for(const [host,g] of officialGuides){
    if(!g.fields?.length||g.fee==='paid')continue;
    const helper=helperRule(g.entry);
    const fields=g.fields.map(k=>k==='name'?'brand':k);
    const conversion=host==='conversiongems.com';
    const account=g.flags.includes('login')?'需要登录或授权':g.mode==='quicklist'?'邮件验证':
      g.flags.includes('accountless')||host==='businesstoolvault.com'?'有免注册途径':'账号要求待核';
    forms.push({name:g.name,entry:g.entry,proof:g.proof,fields,account,
      required:helper?.required.map(k=>k==='name'?'brand':k)|| (conversion?['brand','website']:[]),
      limits:helper?.limits,helper:!!helper,source:'渠道指南',date:helper?.checked|| (conversion?'2026-12-17':g.date),
      review:g.flags.includes('editorial')?'编辑审核':g.mode==='quicklist'?'验证邮箱后由平台审核':'审核方式待核',
      manual:g.next,notice:g.note});
  }
  for(const site of listingSites){
    const spec=connectorCopy[site.key];
    if(!spec)continue;
    const [limits,manual,format]=spec,fields=['website',...Object.keys(limits)];
    forms.push({name:site.name,entry:site.entry,fields,required:fields,limits,format:format||'home',source:'工作台接口',
      account:site.key==='azn8'?'验证邮箱后绑定 API 密钥':'当前接口不填写登录凭据',review:'收录以平台回执和公开页核验为准。',manual});
  }
  return forms;
}

function profileTemplate(row,guide){
  if(guide?.entry===row.entry&&guide.fields?.length){
    return {source:'渠道指南',fields:guide.fields.map(k=>k==='name'?'brand':k).filter(k=>k==='website'||Object.hasOwn(profileLimits,k))};
  }
  if(row.requirement.kind==='claim'||row.kind==='认领企业')
    return {source:'企业认领建议',fields:['company','website','brand','description','products','logo']};
  if(row.kind==='作品投稿'||row.requirement.flags.includes('editorial'))
    return {source:'投稿资料建议',fields:['brand','website','tagline','description','logo']};
  return {source:'通用资料建议',fields:['brand','website','tagline','description','products','logo']};
}

export async function industryAction(db,op,p,{id,businessProfile,sourcePage,scan,auditExisting,qualityMap,hold,officialGuides,prospects,reviews,containsTopic,readBook,changeBook,listingSites,helperRule}){
  const pid=id(p.project_id);
  const all=async(q,...args)=>(await db.prepare(q).bind(...args).all()).results;
  const pr=await db.prepare('SELECT * FROM projects WHERE id=?').bind(pid).first();
  if(!pr||pr.url!==p.target)throw Error('项目已切换，请刷新推广计划');
  if(op==='profile'){
    if(p.action==='read')return {profile:await publicProfile(db,pr)};
    if(p.action==='save')return updateProfile(db,pr,p);
    throw Error('未知的资料操作。');
  }
  const origin=new URL(pr.url).origin,own=site(pr.url);
  const profile=businessProfile(pr,null,[]);
  const plans=strategies(profile,own,containsTopic);
  const packaging=plans.some(x=>x.key==='pack')||profile.tags.includes('packaging')||own==='mewepackaging.com';
  const factory=packaging||plans.some(x=>x.key==='factory')||profile.tags.includes('manufacturing');
  const tags=[...new Set([...(packaging?['packaging','flexible packaging','packaging design','packaging printing','packaging machinery','food packaging','包装','包装印刷']:[]),
    ...(factory?['manufacturing','industrial supplier','manufacturer','制造业']:[]),...plans.flatMap(x=>x.tags),...profile.tags])].slice(0,150);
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
  else pages[0].ideas=plans.flatMap(x=>x.ideas);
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
  function add(name,entry,key,kind,account,note,proof,fee,rank,region='global',meta={}){
    const host=platform(entry);
    if(related(host,own)||opportunities.has(host)||!entry.startsWith('https://'))return;
    const page=pages.find(r=>r.key===key)||pages[0];
    opportunities.set(host,{host,name,entry,kind,account:'unknown',note,proof:proof||entry,fee:fee||'unknown',rank,region,
      initial:account,origin:'guide',...meta,landing:page.url,method:'unknown',stage:'review',revision:0,idea:'',updated:null});
  }
  const selected=packaging?guides:factory?guides.slice(0,2):[];
  for(const [name,entry,key,kind,account,note,proof,fee] of selected)
    add(name,entry,key,kind,account,note,proof,fee,kind.includes('待核')?2:1);
  const pool=await all("SELECT c.name,c.url,c.category,c.fee,c.attr,c.notes,c.reason,c.region,c.source_url,c.checked,group_concat(DISTINCT t.tag) hits FROM catalog c "+
    "JOIN catalog_tags t ON t.url=c.url WHERE t.tag IN (SELECT value FROM json_each(?)) GROUP BY c.url ORDER BY count(*) DESC,c.name LIMIT 80",JSON.stringify(tags));
  for(const row of pool){
    const local=row.region!=='global';
    const rank=row.fee==='paid'||local?3:2;
    const designOnly=plans.some(x=>x.key==='store')&&row.hits==='website design';
    const key=packaging?(design.test(row.name)?'design':/packaging|packworld/i.test(row.name)?'stand':/prosource/i.test(row.name)?'film':'home'):'home';
    add(row.name,row.url,key,designOnly?'店铺设计展示':local?'地区待核':row.category==='media'?'行业媒体':'资源库候选','unknown',
      (designOnly?'仅评估店铺的网页设计，先确认作品归属。':'')+(local?'先确认企业地区资格。':'')+(row.notes||row.reason||'请先核对准入规则。'),row.source_url,row.fee,rank,row.region,
      {origin:'catalog',attrHint:row.attr,date:row.checked,hits:row.hits.split(',').sort().slice(0,5)});
  }
  for(const row of await all("SELECT name,url,fee,attr,notes,reason FROM resources WHERE project_id=? ORDER BY id DESC LIMIT 100",pid)){
    add(row.name,row.url,'home','项目资源','unknown',row.notes||row.reason||'请核对参与条件',row.url,row.fee,2,'global',{origin:'project',attrHint:row.attr});
  }
  // Reuse only individually reviewed records. Feed rows alone cannot establish
  // fees or access rules. Keep previously selected URLs ahead of suggestions.
  const relevant=new Map(plans.flatMap(plan=>plan.sources.map(host=>[host,plan])));
  if(relevant.size){
    const byUrl=new Map(prospects.map(([entry,name])=>[entry,name]));
    for(const [entry,review] of Object.entries(reviews)){
      const plan=relevant.get(site(entry));
      if(!plan||!byUrl.has(entry))continue;
      const fee=review.flags.includes('paid')?'paid':review.flags.includes('free')?'free':'unknown';
      add(byUrl.get(entry),entry,'home','专题候选','unknown',review.note,review.source,fee,2,'global',
        {origin:'review',hits:[plan.term],flags:review.flags,date:review.checked});
    }
    for(const [host,guide] of officialGuides){
      const plan=relevant.get(host);
      if(!plan||guide.aiOnly&&plan.key!=='ai')continue;
      add(guide.name,guide.entry,'home','专题候选','unknown',guide.note,guide.proof,guide.fee,2,'global',
        {origin:'review',hits:[plan.term],flags:guide.flags,date:guide.date});
    }
  }
  const saved=await all('SELECT * FROM outreach_work WHERE project_id=?',pid);
  for(const work of saved){
    let row=opportunities.get(work.host);
    if(!row||row.entry!==work.entry){
      opportunities.delete(work.host);
      add(work.name,work.entry,'home','历史任务','unknown','入口已不在推荐中，使用前请重新核对。',work.entry,'unknown',3,'global',{origin:'history'});
      row=opportunities.get(work.host);
    }
    if(row)Object.assign(row,work);
  }
  if(op==='book')return changeBook(db,pr,p,opportunities);
  const rows=[...opportunities.values()];
  const assets=await all("SELECT a.live_url,a.target_url,a.attr,a.state,a.checked,c.status FROM assets a LEFT JOIN asset_checks c ON c.asset_id=a.id WHERE a.project_id=?",pid);
  for(const row of rows){
    row.links=assets.filter(a=>platform(a.live_url)===row.host&&samePath(a.target_url,row.landing));
    row.live=row.links.some(a=>a.state==='live'&&a.status==='live');
  }
  if(op==='list'){
    const forms=formLibrary(officialGuides,listingSites,helperRule);
    const byEntry=new Map(forms.map(f=>[f.entry,f]));
    const checks=await qualityMap(db,rows.map(r=>({url:r.entry})),pid);
    const research=await researchSignals(all,pid,rows,sourcePage);
    const latest=await all("SELECT url,json_extract(facts,'$[#-1]') hint FROM channel_checks WHERE checked IS NOT NULL "+
      "AND state IN ('good','review') AND json_valid(facts) AND url IN (SELECT value FROM json_each(?))",JSON.stringify(rows.map(r=>r.entry)));
    const hints=new Map(latest.filter(r=>Object.values(notices).includes(r.hint)).map(r=>[r.url,r.hint]));
    for(const row of rows){
      row.supplier=factory&&supplierHosts.has(row.host)&&['guide','catalog'].includes(row.origin);
      row.observed=hints.get(row.entry)||null;
      row.checkable=row.origin==='catalog'&&!officialGuides.get(row.host)?.noCheck&&!!sourcePage(row.entry);
      row.quality=checks.get(row.entry)||null;
      row.requirement=requirement(row);
      const form=byEntry.get(row.entry);
      row.template=form?{source:form.name==='ensun'?'企业认领建议':form.source,fields:form.fields}:profileTemplate(row,officialGuides.get(row.host));
      row.disagreement=(row.account==='none'&&['login','claim'].includes(row.requirement.kind))||
        (row.account==='register'&&row.requirement.kind==='none');
      [row.review,row.next]=reviewNext(row,hold(row.quality)||row.quality?.dismissed);
      const restricted=['paid','region','print'].includes(row.review)||row.fee==='paid'||row.region!=='global'||
        row.disagreement||row.requirement.kind==='conflict'||row.requirement.flags.some(k=>['badge','specific'].includes(k));
      row.priority=row.review==='hold'?'hold':row.live?'live':row.review==='verify'?'verify':restricted?'conditions':
        row.research?.sources.length?'peer':row.quality?.state==='good'?'entry':row.rank===1?'guide':'review';
      if(row.priority==='conditions'&&(row.disagreement||row.requirement.kind==='conflict'))row.next='账号规则有分歧，请到官网复核';
      if(row.priority==='conditions'&&row.requirement.flags.includes('badge'))row.next='核对徽章要求与展示期限';
      row.why=row.hits?.length?'匹配主题 · '+row.hits.join(' / '):
        row.origin==='guide'?'行业指南 · '+(packaging?'包装与印刷':'制造与供应'):row.origin==='project'?'来自项目资源':'保留原入口，规则需复查';
      delete row.initial;delete row.flags;delete row.date;

    }
    const book=await readBook(db,pid,opportunities);
    registrationPlan(rows,book);
    const tasks=await all('SELECT r.url,t.state FROM resources r JOIN tasks t ON t.resource_id=r.id WHERE r.project_id=?',pid);
    const states=new Map(),now=Date.now();
    for(const t of tasks){
      const host=platform(t.url);
      if(!states.has(host))states.set(host,[]);
      states.get(host).push(t.state);
    }
    for(const row of rows){
      const other=assets.filter(a=>a.state==='live'&&a.status==='live'&&platform(a.live_url)===row.host&&!samePath(a.target_url,row.landing));
      row.assessment=assessChannel(row,states.get(row.host)||[],other,byEntry.get(row.entry),now);
      delete row.attrHint;
    }
    return {forms,profile:await publicProfile(db,pr),book,project_id:pid,target:pr.url,industry:plans.length?plans.slice(0,2).map(x=>x.title).join(' / '):profile.industry,
      audience:plans[0]?.audience||profile.audience,pages,rows,research,
      strategies:plans.map(({title,audience,material,term})=>({title,audience,material,term})),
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
