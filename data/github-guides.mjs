// Human review of selected GitHub candidates, kept separate from the feeds.
// A feed cannot set endpoints, make a channel eligible or grant permission.
export const reviewedOn='2026-12-16';
const guides=[
  {
    name:'RoboDebut',source:'https://robodebut.com/submit-with-a-coding-agent',proof:'https://robodebut.com/llms.txt',
    terms:'https://robodebut.com/terms',mode:'robodebut',noCheck:true,flags:['badge','email','editorial','accountless'],
    fields:['website','name','tagline','description'],
    note:'免费、免注册，有官方提交接口。首页必须长期展示可见的 RoboDebut 徽章，平台人工审核。联系邮箱仅供平台管理使用。',
    next:'仅适用于已经主动展示徽章的网站。先确认首页实际可见，并在官网查重。工作台只读取首页，不会安装徽章、换链或购买推广。'
  },
  {
    name:'Free Instead',source:'https://freeinstead.app/submit/',flags:['accountless','editorial'],
    fields:['website','name','description'],
    note:'免注册，可推荐有免费方案的工具。只需官网网址，无须提供邮箱或猜测替代的付费产品。',
    next:'选择 Suggest an alternative，填写网址。名称和用途可选，平台会检查免费方案和替代关系。'
  },
  {
    name:'RealRank',source:'https://www.realrank.lol/submit',terms:'https://www.realrank.lol/terms',
    flags:['accountless'],fields:['website','name','tagline','description'],
    note:'普通展示免费且免注册，邮箱可选。徽章认证和连接 Search Console 排名是额外选项。',
    next:'使用唯一名称，填写一句话介绍和至少 100 个字符的说明。仅普通展示时不用添加徽章或连接搜索账号。'
  },
  {
    name:'Zearches',source:'https://zearches.com/',terms:'https://zearches.com/listing-policy.php',
    flags:['accountless','email','editorial'],fields:['name','website','description'],
    note:'免注册、免费，无须互链。每个域名只提交一次，联系邮箱仅用于管理。平台会筛查重复内容。',
    next:'核对名称、直达官网的网址、分类和原创介绍。请本人填写邮箱并阅读提交条款。'
  },
  {
    name:'SaaSolution',source:'https://saasolution.io/submit/',flags:['accountless','email','editorial'],
    fields:['website','description'],
    note:'免费，无须账号，网址与联系邮箱必填。只收录真实、持续维护的独立软件，不接收专为获取外链制作的页面。',
    next:'请说明软件的实际用途，简介可选。提交后保留参考编号。平台只在收录后发邮件。'
  },
  {
    name:'Arcapush',source:'https://arcapush.com/submit',flags:['login','agentAuth'],fields:['website','name','tagline','description'],
    note:'最多三项免费。支持 CLI 和 MCP 提交，需本人登录授权并批准。',
    next:'使用官网表单或自己已授权的客户端。只选择免费展示，避免重复提交。'
  },
  {
    name:'saasuji',source:'https://www.saasuji.com/',entry:'https://www.saasuji.com/submit',
    proof:'https://www.saasuji.com/agent-guide',flags:['login','agentAuth'],fields:['website','name','tagline','description'],
    note:'提交免费。写入接口需登录后授权，匿名接口只可读取。付费优先展示为可选项。',
    next:'在官网登录并核对产品信息，选择免费排期。不要在工作台粘贴令牌。'
  },
  {
    name:'WhatAreYouBuilding.AI',source:'https://whatareyoubuilding.ai/submit',proof:'https://whatareyoubuilding.ai/mcp',
    flags:['login','maker','agentAuth','editorial'],fields:['website','name','tagline','description'],
    note:'免费审核。公开查询免登录，接口提交需本人账号授权。产品不能使用共享部署域名。',
    next:'在官网填写网址，确认开发者姓名、地区、分类和融资阶段，未披露的信息请保留未披露。'
  },
  {
    name:'DealMyApp',source:'https://dealmyapp.com/list',entry:'https://dealmyapp.com/quicklist',
    proof:'https://dealmyapp.com/how-it-works',terms:'https://dealmyapp.com/terms',flags:['email','editorial','accountless'],
    mode:'quicklist',noCheck:true,fields:['website'],
    note:'Quick List 免注册。输入邮箱和首页，点邮件里的链接后，平台按网站生成资料并审核。普通列表入口需要账号。新申请不保证获得可传递权重的链接。',
    next:'请先在官网确认没有同一产品。只做产品展示，核对平台的账号、所有权和内容要求。不要在工作台粘贴邮件里的验证链接。'
  },
  {
    name:'Inuidea Hunt',source:'https://inuidea.com/hunt/submit',proof:'https://inuidea.com/hunt/guidelines',
    flags:['editorial','logo','email'],fields:['name','website','tagline','description'],
    note:'接受实用网页工具。免费申请，由编辑审核，付费推广可选。仅限产品所有者或代表。',
    next:'填写联系邮箱，选择 Tool 等至多 3 个类别，准备方形标志或图片网址。建议 240 × 240 像素。自行核对邮件选项后提交。'
  },
  {
    name:'SaaS Wall',source:'https://saaswall.co/',proof:'https://saaswall.co/terms',
    flags:['charge'],fields:['website','name','description'],
    note:'首页提供免费入口。平台先根据网址读取标志、名称与描述。Featured 另收费，免费展示的链接属性待核实。',
    next:'在首页点 Submit SaaS，填写首页网址。下一步核对抓取结果和免费选项，不选付费推广。'
  },
  {
    name:'OpenUpvote',source:'https://openupvote.com/submit',proof:'https://openupvote.com/terms',
    flags:['login'],fields:['name','website','tagline','description'],
    note:'基础提交和产品页免费，实际提交入口先跳转到登录页。请勿重复创建账号或干预投票。',
    next:'登录自己的账号后，选择 Submit Project 并核对产品介绍。'
  },
  {
    name:'Indiehacker Tools',source:'https://www.indiehacker.tools/list-indie-tool',
    flags:['maker'],fields:['name','website','description'],
    note:'工具可免费列出。首次提交使用分步表单，先填写开发者信息，包括公开姓名、联系方式和国家。',
    next:'按是否已有开发者档案选择入口。开发者姓名会公开，个人资料请本人填写。'
  },
  {
    name:'Open Makers',source:'https://openmakers.io/add-product',proof:'https://openmakers.io/start',
    flags:['login','maker'],fee:'unknown',fields:['name','website','tagline','description'],
    note:'个人开发者社区免费，添加产品需先登录。没有单独核实产品页的费用及链接属性。',
    next:'用个人身份加入，不能用产品名称冒充开发者。登录后再添加自己的产品。'
  },
  {
    name:'StarTap',source:'https://startap.cc/play',proof:'https://startap.cc/faq',terms:'https://startap.cc/terms',
    flags:['login','badge'],fields:['website','name','tagline'],
    note:'免费添加网站需要登录。获得 followed 链接还需首页验证横幅，平台禁止自动点击。',
    next:'仅考虑普通展示时保持未验证状态。工作台不会安装横幅、参与游戏或代投票。'
  },
  {
    name:'Business Tool Vault',source:'https://www.businesstoolvault.com/',entry:'https://www.businesstoolvault.com/submit/',
    flags:['specific','editorial','email','maker'],fields:['name','website','description'],
    note:'免费、免注册，限真实在营的商用软件。需要联系邮箱以及提供者或代表的身份确认。',
    next:'确认有真实商业使用场景后，用 40–1200 个字符说明工具用途与适用企业。本人核对声明，不要把个人工具包装成商业软件。'
  },
  {
    name:'TechDirectory',source:'https://www.techdirectory.io/get-listed',
    flags:['specific','charge'],fields:['website'],
    note:'Basic 公司名录免费，含网站链接，可选至多 3 类。Verified 和 Featured 另收费。',
    next:'仅在有真实科技公司资料时选择 Basic 的 Create free listing。请核对实际企业信息，不能把产品名当作公司名。'
  },
  {
    name:'Conversion Gems',source:'https://www.conversiongems.com/submit-your-tool',terms:'https://www.conversiongems.com/terms-of-service',
    flags:['editorial','email'],fee:'unknown',noCheck:true,fields:['name','website','description'],
    note:'官网要求工具名、网址与邮箱，编辑审核。表单没有明确列出免费收录承诺，条款限制抓取。',
    next:'在官网确认费用并自行填写。分类、定价描述的是你的产品，营销邮件选项由你决定。'
  },
  {
    name:'LaunchBoosts',source:'https://launchboosts.com/submit',proof:'https://launchboosts.com/how-it-works',
    flags:['login','specific','editorial'],aiOnly:true,fields:['name','website','tagline','description'],
    note:'AI 工具目录，免费申请需要登录和审核，无须徽章。基础链接通常为 nofollow。',
    next:'仅适用于有实际 AI 功能的产品。不能把普通下载或分享功能标成 AI。'
  },
  {
    name:'IndieLogs',source:'https://www.indielogs.com/',fee:'paid',flags:['login','charge'],fields:[],
    note:'当前 Starter 方案一次性 9 美元起，Pro 另行收费。用途是公开开发日志，和两份名单的免费标注冲突。',
    next:'已从免费推荐与提交操作中排除。'
  }
];
export const officialGuides=new Map(guides.map(g=>[new URL(g.source).hostname.replace(/^www\./,''),{
  date:reviewedOn,entry:g.source,proof:g.entry||g.source,fee:'free',mode:'manual',...g
}]));

export function applyGuide(row,ai){
  const g=officialGuides.get(row.key);
  if(!g)return;
  let unavailable='';
  if(g.source!==row.url)unavailable='名单入口已变化，请重新核对。';
  else if(g.fee==='paid')unavailable='官网显示收费，不发起免费申请。';
  else if(g.aiOnly&&!ai)unavailable='当前项目资料未显示 AI 功能，暂不推荐。';
  else if(g.mode==='robodebut'){
    if(row.fee!=='conflict'||row.flags.length||JSON.stringify(row.refs)!=='[[0,"conditional"],[1,"free"]]')
      unavailable='来源的费用或徽章要求已变化，请重新核对。';
  }
  else if(row.fee!=='free'||row.flags.some(f=>['charge','badge','login','specific'].includes(f)))
    unavailable='来源的价格或附加要求发生变化，请重新核对。';
  row.guide={...g,unavailable};
  row.listFee=row.fee;
  row.fee=g.fee==='paid'?'paid':unavailable&&row.fee!=='free'?'conflict':g.source!==row.url?'unknown':g.fee;
  row.flags=[...new Set([...row.flags,...g.flags])];
  row.name=g.name;
}

// A user-initiated verification request, never dispatched by the scheduler.
// No login, page content extraction, verification link reading or retries.
export async function requestQuickList({page},cfg){
  const entry='https://dealmyapp.com/quicklist';
  let opened=false,permitted=false,posted=false,status=0;
  await page.route('**/*',async route=>{
    const r=route.request();
    if(r.url()!==entry||!r.isNavigationRequest()||r.frame()!==page.mainFrame())return route.abort();
    const initial=r.method()==='GET'&&!opened;
    if(initial)opened=true;
    else if(r.method()==='POST'&&permitted&&!posted){permitted=false;posted=true}
    else return route.abort();
    try{
      const response=await route.fetch({maxRedirects:0,maxRetries:0,timeout:6000});
      if(initial)return response.status()===200?route.fulfill({response}):route.abort();
      // Never forward a POST to a redirect, render a receipt or read its body.
      status=response.status();
      return route.fulfill({status:200,body:'',contentType:'text/html'});
    }catch{return route.abort()}
  });
  try{await page.goto(entry,{waitUntil:'domcontentloaded',timeout:8500})}catch{return {state:'stopped'}}
  if(!opened||page.url()!==entry)return {state:'stopped'};
  const form=page.locator('form[method="post" i]').filter({has:page.locator('input[name="url"][type="url"]')});
  if(await form.count()!==1)return {state:'stopped'};
  const button=form.getByRole('button',{name:'Send Verification Link',exact:true});
  if(await button.count()!==1||!await button.isVisible()||!await button.isEnabled())return {state:'stopped'};
  const ready=await form.evaluate(f=>f.action===location.href&&(!f.target||f.target==='_self')&&
    !document.querySelector('iframe,[data-sitekey],.cf-turnstile,.g-recaptcha,.h-captcha,[name*="captcha" i],[name*="turnstile" i]')&&
    !f.querySelector('[formaction],[formmethod],[formtarget],select,textarea')&&
    [...f.elements].filter(x=>x.type!=='hidden').length===3);
  if(!ready)return {state:'stopped'};
  for(const [type,name,value] of [['email','email',cfg.email],['url','url',cfg.target]]){
    const input=form.locator('input[type="'+type+'"][name="'+name+'"][required]');
    if(await input.count()!==1||!await input.isVisible()||!await input.isEditable())return {state:'stopped'};
    await input.fill(value,{timeout:2000});
  }
  if(!await form.evaluate(f=>f.checkValidity()))return {state:'stopped'};
  const done=page.waitForResponse(r=>r.url()===entry&&r.request().method()==='POST',{timeout:7000}).catch(()=>null);
  permitted=true;
  try{await button.click({timeout:7000})}catch{}
  permitted=false;
  if(!posted)return {state:'stopped'};
  await done;
  return {state:[200,201,202,204,302,303].includes(status)?'requested':'uncertain'};
}
