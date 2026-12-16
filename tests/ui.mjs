// Offline browser regression. Run with RUN_UI=1 on a machine with Chrome.
// No browser account, network search, third-party writes, or real API keys.
import {spawn} from 'node:child_process';
import {mkdtempSync,readFileSync} from 'node:fs';
import {rm} from 'node:fs/promises';
import {setTimeout as pause} from 'node:timers/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {once} from 'node:events';
import {preview} from './preview.mjs';

async function walkthrough(){
  const frame=document.querySelector('iframe');
  const ui=id=>frame.contentDocument.getElementById(id);
  const all=selector=>Array.from(frame.contentDocument.querySelectorAll(selector));
  const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  const expect=(ok,name)=>{if(!ok)throw Error(name)};
  async function until(condition,name){
    for(let i=0;i<150;i++){
      if(window.appError)throw Error(window.appError);
      if(ui('authNotice')?.textContent)throw Error('Auth: '+ui('authNotice').textContent);
      if(condition())return;
      await delay(30);
    }
    throw Error(name+' '+(ui('notice')?.textContent||'')+' '+(ui('reviewStatus')?.textContent||''));
  }
  async function search(domain){
    ui('website').value=domain;
    ui('addProject').click();
    await until(()=>!ui('addProject').disabled&&ui('recTarget').textContent.includes(domain),'search '+domain);
  }
  await until(()=>ui('login')?.onclick&&frame.contentDocument.readyState==='complete','open');
  ui('token').value='test-only';ui('login').click();
  await until(()=>!ui('app').hidden&&!ui('login').disabled,'login');
  await search('supplier.example.org');
  expect(all('.recEntry').length===9,'manufacturer results');
  for(const width of [1440,390,320]){
    frame.width=String(width);await delay(120);
    const root=frame.contentDocument.documentElement;
    expect(root.scrollWidth<=root.clientWidth,'overflow at '+width+'px, found '+root.scrollWidth);
  }
  await search('empty.example.org');
  expect(ui('recItems').textContent.includes('暂未命中'),'no relevant catalog entries');
  ui('recTags').value='flexible packaging';ui('refine').click();
  await until(()=>!ui('refine').disabled&&all('.recEntry').length===9,'manual refinement');
  await search('app.example.org');
  expect(all('.recChoose input').length===2,'available routes');
  all('.recActions button.primary')[0].click();
  await until(()=>ui('publishReview').open,'open review');
  ui('dismissReview').click();await delay(50);
  for(const box of all('.recChoose input'))box.click();
  ui('reviewSelection').click();
  await until(()=>ui('publishReview').open,'batch review');
  ui('reviewNext').click();
  await until(()=>!ui('reviewNext').disabled&&ui('reviewNext').textContent.includes('确认并提交 2'),'field preview');
  expect(ui('reviewList').textContent.includes('website'),'visible payload');
  ui('reviewNext').click();
  await until(()=>!ui('reviewNext').disabled&&ui('reviewNext').textContent==='完成','batch submit');
  ui('reviewNext').click();
  expect(ui('recFilters').textContent.includes('已有外链 2'),'verified assets');
  frame.width='1440';
  ui('projects').value='2';ui('projects').dispatchEvent(new Event('change'));
  await until(()=>ui('recTarget').textContent.includes('supplier.example.org'),'change project');
  await delay(60);
  ui('projects').value='1';ui('projects').dispatchEvent(new Event('change'));
  await until(()=>ui('recFilters').textContent.includes('已有外链 2'),'saved results');
  expect(!all('.recChoose').length,'no resubmission');
  await search('store.example.org');
  expect(all('.recActions button.primary').length===1,'structured homepage');
  const savedConfirm=frame.contentWindow.confirm;
  frame.contentWindow.confirm=()=>true;
  ui('autoToggle').click();
  await until(()=>!ui('projects').disabled&&ui('autoToggle').textContent==='关闭定时运行','enable scheduled review');
  all('.recActions button.primary')[0].click();
  await until(()=>ui('publishReview').open&&!ui('reviewLater').hidden,'scheduled review');
  frame.contentWindow.confirm=()=>false;
  ui('reviewLater').click();
  expect(ui('publishReview').open&&!ui('reviewLater').disabled,'declined permission');
  frame.contentWindow.confirm=()=>true;
  ui('reviewLater').click();
  await until(()=>ui('reviewNext').textContent==='完成'&&!ui('reviewNext').disabled,'schedule one');
  expect(ui('reviewList').textContent.includes('已排队'),'scheduled once');
  ui('reviewNext').click();
  await until(()=>ui('autoPanel').textContent.includes('取消定时提交'),'cancel available');
  all('#autoPanel button').find(b=>b.textContent==='取消定时提交').click();
  await until(()=>!ui('projects').disabled&&!ui('autoPanel').textContent.includes('取消定时提交')&&all('.recActions button.primary').length===1,'revoked permission');
  ui('autoToggle').click();
  await until(()=>!ui('projects').disabled&&ui('autoToggle').textContent==='开启定时运行','stop scheduled review');
  frame.contentWindow.confirm=savedConfirm;
  all('.recActions button.primary')[0].click();
  await until(()=>ui('publishReview').open,'API consent');
  expect(ui('reviewNext').textContent.includes('授权'),'direct API review');
  ui('reviewNext').click();
  await until(()=>!ui('reviewNext').disabled&&ui('reviewNext').textContent==='完成','API submit');
  ui('reviewNext').click();
  expect(ui('recFilters').textContent.includes('已有外链 1'),'verified direct API asset');
  await search('supplier.example.org');
  ui('exQuick').click();
  await until(()=>!ui('view-exchanges').hidden&&all('.exAdd').length===1,'exchange discovery');
  expect(ui('exCandidates').textContent.includes('Playset Services'),'specific partner');
  all('.exAdd')[0].click();
  await until(()=>ui('exEditor').open,'create exchange');
  expect(ui('exSource').value.endsWith('/cool-links.html')&&!ui('exOtherPage').value,'application distinct from evidence');
  const widthCheck=async label=>{
    for(const width of [1440,1024,768,390,375,320]){
      frame.width=String(width);await delay(60);
      const root=frame.contentDocument.documentElement;
      expect(root.scrollWidth<=root.clientWidth,label+' overflow at '+width+'px');
      for(const dialog of all('dialog[open]')){
        expect(dialog.scrollWidth<=dialog.clientWidth,label+' dialog overflow at '+width+'px');
      }
    }
  };
  await widthCheck('exchange setup');
  ui('exPartner').value='https://installer.example.net/';
  ui('exName').value='Example <installer>';
  ui('exSource').value='';
  ui('exOwnPage').value='https://supplier.example.org/partners';
  ui('exOtherPage').value='https://different.example.net/links';
  ui('exPhase').value='agreed';
  ui('exPhase').dispatchEvent(new Event('change'));
  ui('exSave').click();
  await until(()=>ui('exError').textContent&&!ui('exSave').disabled,'domain mismatch');
  expect(ui('exEditor').open,'invalid input retained');
  ui('exOtherPage').value='https://installer.example.net/links';
  ui('exMonitor').click();ui('exSave').click();
  await until(()=>!ui('exSave').disabled&&all('.exCheck').length===1,'save');
  expect(ui('exRecords').textContent.includes('已同意')&&!ui('exRecords').textContent.includes('双向已核验'),'agreement only');
  ui('exWpOpen').click();
  await until(()=>ui('exWp').open&&!ui('exWpOpen').disabled,'open WordPress');
  ui('exWpAction').click();
  await until(()=>!ui('exWpAction').disabled&&ui('exWpCode').value.includes('#'),'scoped WordPress key');
  expect(!ui('exWpCode').value.includes('test-only'),'no admin token');
  await widthCheck('WordPress connection');
  ui('exWpClose').click();await delay(60);
  expect(!ui('exWpCode').value,'clear code');
  all('.exWpRow')[0].click();
  await until(()=>ui('exWp').open&&!all('.exWpRow')[0].disabled,'opt in');
  expect(ui('exWpPreview').textContent.includes('installer.example.net/'),'WordPress destination preview');
  ui('exWpAction').click();
  await until(()=>!ui('exWp').open&&ui('exRecords').textContent.includes('WordPress 已获授权'),'publish to own feed');
  expect(!ui('exRecords').textContent.includes('双向已核验'),'opt-in alone is not evidence');

  all('.exCheck')[0].click();
  await until(()=>ui('exRecords').textContent.includes('双向已核验'),'both directions');
  expect(ui('exRecords').textContent.includes('nofollow')&&ui('exRecords').textContent.includes('下次计划'),'link details');
  await widthCheck('exchange status');
  all('.exRecord button').find(b=>b.textContent==='合作资料').click();
  await until(()=>ui('exDraft').open,'contact draft');
  expect(ui('exInvite').value.includes('https://supplier.example.org/')&&ui('exMarkup').value.includes('&lt;installer&gt;'),'safe markup');
  await widthCheck('exchange draft');
  ui('exCloseDraft').click();
  all('.exEdit')[0].click();
  await until(()=>ui('exEditor').open,'reopen');
  ui('exPhase').value='paused';ui('exPhase').dispatchEvent(new Event('change'));
  expect(!ui('exMonitor').checked,'stop automatic checking on pause');
  ui('exSave').click();
  await until(()=>!ui('exSave').disabled&&ui('exRecords').textContent.includes('已暂停'),'pause');
  expect(!ui('exRecords').textContent.includes('WordPress 已获授权'),'pause withdraws permission');
  ui('exWpOpen').click();
  await until(()=>ui('exWp').open&&!ui('exWpOpen').disabled,'disconnect review');
  ui('exWpAction').click();
  expect(ui('exWpAction').textContent==='确认断开','confirm disconnection');
  ui('exWpAction').click();
  await until(()=>!ui('exWp').open&&ui('exWpOpen').textContent==='接入 WordPress','disconnect');
  ui('projects').value='1';ui('projects').dispatchEvent(new Event('change'));
  await until(()=>ui('exIntro').textContent.includes('app.example.org'),'switch project');
  expect(!all('.exRecord').length,'no data from the previous project');
  ui('projects').value='2';ui('projects').dispatchEvent(new Event('change'));
  await until(()=>ui('exIntro').textContent.includes('supplier.example.org'),'supplier selected');
  all('[data-tab=competitors]')[0].click();
  await until(()=>!ui('view-competitors').hidden&&!ui('peerStart').disabled,'peer panel');
  // In Chrome an enabled textarea can still have a read-only inner editor.
  // Exercise editing, since assigning .value bypasses that failure.
  function typeInEditor(id,text){
    const field=ui(id);
    field.focus();field.select();
    frame.contentDocument.execCommand('insertText',false,text);
    expect(field.value===text,id+' accepts input');
  }
  typeInEditor('peerDomains','red.example.net, blue.example.net');
  typeInEditor('peerInput','Title,Target URL\nWrong,https://red.example.net/');
  ui('peerStart').click();
  await until(()=>ui('peerStatus').textContent.includes('来源页列'),'reject wrong column');
  const transfer=new DataTransfer();
  const sources=['review.example.net/parks','reviews.example.org/list','community.example.net/friends','industry.example.net/news','notes.example.net/article'];
  transfer.items.add(new File(['Title,Source URL,Target URL\r\n'+sources.map(h=>'"Tool, demo",https://'+h+',https://red.example.net/').join('\r\n')],'peer.csv',{type:'text/csv'}));
  ui('peerFile').files=transfer.files;ui('peerFile').dispatchEvent(new Event('change'));
  await until(()=>!ui('peerStart').disabled&&ui('peerImported').textContent.includes('5 / 5'),'import CSV');
  ui('peerStart').click();
  await until(()=>!ui('peerProgress').hidden,'peer processing');
  ui('peerPause').click();
  await until(()=>!ui('peerOutput').hidden&&!ui('peerStart').disabled,'first batch');
  expect(!ui('peerContinue').hidden,'paused report');ui('peerContinue').click();
  await until(()=>!ui('peerStart').disabled&&ui('peerStatus').textContent.includes('核验完成'),'finish peer check');
  expect(all('.peerItem').length===3&&all('.peerItem h3')[0].textContent==='review.example.net','verified gaps and shared priority');
  expect(ui('peerFilters').textContent.includes('已有我方 1'),'own excluded');
  all('.peerItem summary')[0].click();
  expect(all('.peerProof')[0].textContent.includes('nofollow'),'proof attributes');
  await widthCheck('competitor results');
  all('#peerFilters button').find(b=>b.textContent.includes('多家竞品')).click();
  expect(all('.peerItem').length===1,'multi-peer filter');
  all('.peerSave')[0].click();
  await until(()=>ui('peerResults').textContent.includes('查看外链机会'),'peer handoff');
  expect(ui('resourceList').textContent.includes('review.example.net'),'saved in project');
  all('#peerFilters button')[0].click();
  all('.peerItem button').find(b=>b.textContent==='跟进友链').click();
  await until(()=>ui('exEditor').open&&ui('exSource').value.includes('community.example.net/apply'),'exchange handoff');
  ui('exCancel').click();await delay(60);
  all('[data-tab=quality]')[0].click();
  await until(()=>ui('qcItems').textContent.includes('竞品引用页'),'automatic lead capture');
  const selectFilter=(key,value)=>{
    ui(key).value=value;ui(key).dispatchEvent(new Event('change'));
  };
  expect(all('#qcItems article').length===2,'two leads including saved competitor');
  ui('qcRun').click();
  await until(()=>!ui('qcRun').disabled&&ui('qcItems').textContent.includes('发现申请提示'),'channel assessment');
  expect(ui('qcItems').textContent.includes('75 分'),'channel score');
  selectFilter('qcOrder','score');
  await until(()=>all('#qcItems article')[0]?.textContent.includes('75 分'),'score order');
  expect(all('.qcPick').length===1,'already saved lead cannot be selected again');
  all('#qcItems summary')[0].click();
  await widthCheck('review candidate');
  ui('qcAll').click();
  expect(!ui('qcAdd').disabled,'select eligible leads on page');
  selectFilter('qcCategory','directory');
  await until(()=>all('#qcItems article').length===1&&ui('qcSelection').hidden,'clear selection when narrowing category');
  selectFilter('qcCategory','all');
  selectFilter('qcFilter','ready');
  await until(()=>all('.qcPick').length===1&&ui('qcAdd').disabled,'ready filter');
  expect(!ui('qcItems').textContent.includes('review.example.net'),'ready filter excludes saved');
  all('#qcItems button').find(b=>b.textContent==='本项目忽略').click();
  await until(()=>ui('qcItems').textContent.includes('暂无符合条件'),'dismiss candidate');
  selectFilter('qcFilter','ignored');
  await until(()=>ui('qcItems').textContent.includes('恢复候选'),'restore option');
  expect(ui('qcRun').hidden,'no bulk check of unrelated active leads from ignored view');
  all('#qcItems button').find(b=>b.textContent==='恢复候选').click();
  await until(()=>ui('qcItems').textContent.includes('暂无符合条件'),'restore candidate');
  selectFilter('qcFilter','all');
  ui('qcQuery').value='INDUSTRY.EXAMPLE';ui('qcQuery').dispatchEvent(new Event('input'));
  await until(()=>all('#qcItems article').length===1&&all('.qcPick').length===1,'filter by URL');
  all('.qcPick')[0].click();
  const originalConfirm=frame.contentWindow.confirm;
  let prompt;
  frame.contentWindow.confirm=text=>{prompt=text;return false};
  ui('qcAdd').click();
  await until(()=>!ui('qcAdd').disabled&&prompt?.includes('supplier.example.org'),'project-specific confirmation');
  expect(!ui('resourceList').textContent.includes('Industry news'),'cancel preserves project');
  frame.contentWindow.confirm=()=>true;
  ui('qcAdd').click();
  await until(()=>ui('qcItems').textContent.includes('已加入外链机会')&&ui('qcSelection').hidden,'save checked lead');
  frame.contentWindow.confirm=originalConfirm;
  expect(ui('resourceList').textContent.includes('Industry news'),'new resource visible');
  all('#qcItems button').find(b=>b.textContent==='查看外链机会').click();
  await until(()=>!ui('view-opportunities').hidden,'jump to saved row');
  expect(frame.contentDocument.activeElement.closest('tr')?.textContent.includes('Industry news'),'focus correct resource');
  all('[data-tab=quality]')[0].click();
  await until(()=>all('#qcItems article').length===2&&!ui('qcQuery').value,'review reset');
  ui('qcAuto').click();
  await until(()=>!ui('qcAuto').disabled&&ui('qcAuto').textContent.includes('关闭全局'),'new scheduling label');
  ui('qcAuto').click();
  await until(()=>!ui('qcAuto').disabled&&ui('qcAuto').textContent.includes('开启全局'),'disable scheduling');
  ui('qcScope').value='catalog';ui('qcScope').dispatchEvent(new Event('change'));
  await until(()=>all('#qcItems article').length===20,'paginated quality');
  await widthCheck('review library');
  all('#qcPages button').find(b=>b.textContent==='下一页').click();
  await until(()=>ui('qcPages').textContent.includes('第 2 / 10 页'),'review page 2');
  ui('qcQuery').value='packaging';ui('qcQuery').dispatchEvent(new Event('input'));
  await until(()=>ui('qcItems').textContent.includes('Packaging')&&!ui('qcPages').textContent,'catalog search starts on page one');
  all('[data-tab=competitors]')[0].click();
  ui('projects').value='1';ui('projects').dispatchEvent(new Event('change'));
  await until(()=>ui('peerScope').textContent.includes('app.example.org')&&!ui('peerStart').disabled,'switch from peers');
  expect(!ui('peerInput').value&&!ui('peerDomains').value&&ui('peerOutput').hidden,'peer data isolation');
  all('[data-tab=catalog]')[0].click();
  ui('ghLoad').click();
  await until(()=>!ui('projects').disabled&&!ui('ghPanel').hidden,'open GitHub feeds');
  expect(ui('ghRows').textContent.includes('尚未同步')&&ui('catalogPanel').hidden,'empty sync');
  ui('ghSync').click();
  await until(()=>!ui('projects').disabled&&ui('ghCount').textContent.includes('1 个被两份'),'manual GitHub refresh');
  expect(all('#ghRows button')[0].textContent.includes('CurlShip'),'existing adapter first');
  expect(all('#ghRows input').length===14,'known adapter cannot be selected');
  ui('ghToggle').click();
  await until(()=>!ui('projects').disabled&&ui('ghToggle').textContent.includes('暂停'),'enable GitHub sync');
  ui('ghToggle').click();
  await until(()=>!ui('projects').disabled&&ui('ghToggle').textContent.includes('开启'),'pause GitHub sync');
  await widthCheck('GitHub feeds');
  all('#ghStats button[data-group=held]')[0].click();
  expect(!all('#ghRows input').length&&ui('ghSave').hidden,'reported domains excluded');
  all('#ghStats button[data-group=new]')[0].click();
  selectFilter('ghRule','cross');
  expect(all('#ghRows input').length===1&&ui('ghRows').textContent.includes('Twin'),'free cross-check');
  all('#ghRows input')[0].click();
  selectFilter('ghFee','paid');
  expect(!all('#ghRows input').length&&ui('ghSave').disabled,'changing filter clears picks');
  all('#ghStats button[data-group=cross]')[0].click();
  expect(all('#ghRows input').length===1&&ui('ghFee').value==='all','two-source shortcut');
  all('#ghRows input')[0].click();
  frame.contentWindow.confirm=()=>true;ui('ghSave').click();
  await until(()=>!ui('projects').disabled&&!all('#ghRows input').length,'project-specific GitHub import');
  ui('ghClose').click();
  expect(!ui('catalogPanel').hidden&&ui('ghPanel').hidden,'back to catalog');
  ui('catalogLoad').click();
  await until(()=>!ui('catalogLoad').disabled&&all('#catalogList input').length===25,'catalog records');
  all('#catalogList input')[0].click();
  expect(!ui('catalogAdd').disabled,'selected for active site');
  ui('prospectLoad').click();
  await until(()=>!ui('projects').disabled&&all('#prospectRows input').length===15,'prospect list');
  expect(ui('catalogPanel').hidden&&ui('prospectCount').textContent.includes('835'),'unverified pool separate from catalog');
  expect(ui('prospectCount').textContent.includes('已核对规则 52')&&ui('prospectCount').textContent.includes('783'),'review progress');
  selectFilter('prospectRule','free');
  expect(all('#prospectRows input').length===14&&all('#prospectRows .ruleSummary a').length===14,'free options with sources');
  selectFilter('prospectRule','paid');
  expect(all('#prospectRows input').length===4&&ui('prospectRows').textContent.includes('29 美元'),'paid restrictions');
  selectFilter('prospectRule','unknown');
  expect(ui('prospectPage').textContent.includes('783 条')&&!all('#prospectRows .ruleSummary a').length,'unverified filter');
  selectFilter('prospectRule','all');
  await widthCheck('unverified prospects');
  all('#prospectRows input').slice(0,3).forEach(b=>b.click());
  expect(all('#prospectRows input:disabled').length===12&&!ui('prospectSave').disabled,'prospect cap');
  ui('prospectNext').click();
  expect(ui('prospectSave').disabled&&ui('prospectPage').textContent.includes('第 2 /'),'no hidden selection');
  selectFilter('prospectTopic','launch');
  expect(ui('prospectPage').textContent.includes('第 1 /'),'topic returns to page one');
  ui('prospectQuery').value='10words.io';ui('prospectQuery').dispatchEvent(new Event('input'));
  expect(all('#prospectRows input').length===1,'search by prospect host');
  all('#prospectRows input')[0].click();
  frame.contentWindow.confirm=()=>false;ui('prospectSave').click();
  await until(()=>!ui('projects').disabled&&!ui('prospectSave').disabled,'cancel prospect import');
  frame.contentWindow.confirm=()=>true;ui('prospectSave').click();
  await until(()=>!ui('projects').disabled&&!all('#prospectRows input').length,'save hides existing prospect');
  frame.contentWindow.confirm=originalConfirm;
  ui('prospectQuery').value='';ui('prospectQuery').dispatchEvent(new Event('input'));
  all('#prospectRows input')[0].click();
  selectFilter('projects','2');
  await until(()=>!ui('projects').disabled&&ui('catalogAdd').disabled&&!all('#catalogList input').length,'project switch clears catalog selection');
  expect(ui('prospectPanel').hidden&&!all('#prospectRows input').length&&ui('prospectSave').disabled,'project switch clears unverified prospects');
  all('[data-tab=overview]')[0].click();
  expect(ui('autoToggle').textContent==='开启定时运行','automatic runs disabled by default');
  expect(ui('directoryCheckAll')&&!ui('directoryPreview'),'read-only checks without scheduled delivery');
  frame.contentWindow.confirm=()=>false;
  ui('autoToggle').click();
  await until(()=>!ui('autoToggle').disabled,'cancel scheduling');
  expect(!ui('autoResult')&&ui('autoToggle').textContent==='开启定时运行','cancel respected');
  frame.contentWindow.confirm=()=>true;
  ui('autoRun').click();
  await until(()=>ui('autoResult')?.textContent.includes('核验上线 0')&&!ui('projects').disabled,'one read-only pass');
  expect(ui('autoToggle').textContent==='开启定时运行','manual pass does not opt in');
  ui('autoToggle').click();
  await until(()=>ui('autoPanel').textContent.includes('下次到期')&&!ui('projects').disabled,'automatic runs enabled');
  await widthCheck('project automation');
  ui('curlPanel').open=true;
  ui('curlCheck').click();
  await until(()=>!ui('projects').disabled&&ui('curlResult').textContent.includes('未发送邮箱'),'read-only CurlShip lookup');
  ui('curlEmail').value='test@supplier.example.org';
  let curlPrompt='';
  frame.contentWindow.confirm=text=>{curlPrompt=text;return false};
  ui('curlSend').click();
  await until(()=>!ui('projects').disabled&&curlPrompt.includes('test@supplier.example.org')&&curlPrompt.includes('https://supplier.example.org/'),'CurlShip preview');
  expect(!ui('autoPanel').textContent.includes('取消定时提交'),'declined CurlShip grant');
  await widthCheck('CurlShip preview');
  frame.contentWindow.confirm=()=>true;
  ui('curlSend').click();
  await until(()=>!ui('projects').disabled&&ui('autoPanel').textContent.includes('取消定时提交'),'CurlShip queued');
  expect(ui('directoryCheckAll').textContent.includes('3 家'),'skip scheduled directory during quick checks');
  expect(!ui('curlEmail')&&!ui('autoPanel').textContent.includes('test@supplier.example.org'),'private email cleared');
  all('#autoPanel button').find(b=>b.textContent==='取消定时提交').click();
  await until(()=>!ui('projects').disabled&&ui('curlEmail')&&!ui('curlEmail').value,'revoke CurlShip');
  ui('indiePanel').open=true;ui('makerPanel').open=true;
  expect(!ui('indieEmail'),'URL-only directory never asks for an email');
  ui('indieCheck').click();
  await until(()=>!ui('projects').disabled&&ui('indieResult').textContent.includes('未发送邮箱'),'built.indie lookup');
  ui('maker-name').value='Supplier Studio';ui('maker-category').value='design';
  ui('makerCheck').click();
  await until(()=>!ui('projects').disabled&&ui('makerResult').textContent.includes('按名称和分类'),'Makeroo lookup with no contact');
  ui('maker-tagline').value='Simple design tools';
  ui('maker-description').value='Create custom artwork for a shop in a web browser.';
  ui('makerEmail').value='review@supplier.example.org';
  await widthCheck('free directory cards');
  const approvals=[];
  frame.contentWindow.confirm=text=>{approvals.push(text);return false};
  ui('indieSend').click();
  await until(()=>!ui('projects').disabled&&approvals.length===1,'decline URL-only grant');
  ui('makerSend').click();
  await until(()=>!ui('projects').disabled&&approvals.length===2,'decline Makeroo grant');
  expect(approvals[0].includes('built.indie')&&!approvals[0].includes('@'),'no additional data in built.indie preview');
  expect(approvals[1].includes('review@supplier.example.org')&&approvals[1].includes('Simple design tools')&&
    approvals[1].includes('Supplier Studio')&&approvals[1].includes('design')&&approvals[1].includes('custom artwork'),'Makeroo preview');
  frame.contentWindow.confirm=()=>true;
  ui('makerSend').click();
  await until(()=>!ui('projects').disabled&&ui('makerPanel').textContent.includes('已授权待提交'),'schedule Makeroo');
  expect(!ui('autoPanel').textContent.includes('review@supplier.example.org'),'redact management email');
  ui('indiePanel').open=true;ui('indieSend').click();
  await until(()=>!ui('projects').disabled&&ui('indiePanel').textContent.includes('已授权待提交'),'schedule built.indie');
  const revoke=()=>all('#autoPanel button').filter(b=>b.textContent==='取消定时提交');
  expect(revoke().length===2,'distinct grants');
  revoke()[0].click();
  await until(()=>!ui('projects').disabled&&revoke().length===1,'cancel just one listing');
  revoke()[0].click();
  await until(()=>!ui('projects').disabled&&revoke().length===0&&ui('maker-name')?.value==='Supplier Studio'&&!ui('makerEmail').value,'preserve public draft only');
  expect(ui('directoryPreview').disabled&&!all('.directoryOptions input:checked').length,'batch starts empty');
  ui('runHistory').open=true;
  expect(all('.runMetrics button').length===4&&all('#runHistory>div').length===1,'metrics and manual history');
  ui('indiePick').click();ui('makerPick').click();
  expect(ui('makerPanel').open&&ui('indiePanel').open&&ui('makerSend').hidden,'only one approval mode');
  ui('directoryPreview').click();
  await until(()=>!ui('projects').disabled,'validate missing email');
  expect(!ui('directoryReview')&&!revoke().length,'no incomplete preview or partial grant');
  ui('makerEmail').value='studio@supplier.example.org';
  ui('directoryPreview').click();
  await until(()=>ui('directoryReview')?.open&&!ui('projects').disabled,'combined preview');
  const details=all('#directoryReview section');
  expect(details.length===2&&details[0].textContent.includes('built.indie')&&!details[0].textContent.includes('@')&&
    details[1].textContent.includes('studio@supplier.example.org')&&details[1].textContent.includes('Simple design tools')&&
    !ui('directoryReview').textContent.includes('CurlShip'),'separate disclosure for each selected directory');
  await widthCheck('approval dialog');
  ui('directoryBack').click();
  await until(()=>!ui('directoryReview'),'close preview');
  expect(!revoke().length&&ui('makerPick').checked,'go back without granting');
  ui('directoryPreview').click();
  await until(()=>ui('directoryReview')?.open&&!ui('projects').disabled,'review again');
  ui('directoryApprove').click();
  await until(()=>!ui('projects').disabled&&!ui('directoryReview')&&revoke().length===2,'batch confirmation');
  expect(all('.runMetrics strong')[0].textContent==='2'&&ui('curlPick')&&!ui('curlPick').checked,'count two and keep third opt-in');
  expect(!ui('autoPanel').textContent.includes('studio@supplier.example.org'),'private address cleared');
  for(const n of [1,0]){
    revoke()[0].click();
    await until(()=>!ui('projects').disabled&&revoke().length===n,'revoke grouped grants independently');
  }
  expect(all('.directoryOptions input').length===8&&!ui('signalCheck'),'eight general choices and no pre-approval dry run');
  expect(!ui('seventhPick')&&!ui('seventhSend')&&ui('seventhPanel').textContent.includes('限营销工具'),'scope disclosure');
  expect(!ui('neuronPick')&&!ui('neuronSend')&&ui('neuronPanel').textContent.includes('限 AI 创业产品'),'AI scope disclosure');
  ui('directoryCheckAll').click();
  await until(()=>!ui('projects').disabled&&ui('directoryChecks').textContent.includes('Listicle · 暂未查到'),'quick directory checks');
  expect(ui('directoryChecks').textContent.includes('DevElif · 未能确认')&&ui('directoryChecks').textContent.includes('CurlShip · 暂未查到')&&
    !all('.directoryOptions input:checked').length&&!revoke().length,'partial lookup failure never selects or sends');
  ui('listiclePick').click();ui('listicleReuse').click();
  expect(!ui('listicleEmail')&&!ui('listicle-category').value&&ui('listicle-name').value==='Supplier Studio'&&
    ui('listicle-tagline').value==='Simple design tools','Listicle public profile only');
  ui('listicle-category').value='social-media';
  ui('directoryPreview').click();
  await until(()=>!ui('projects').disabled,'Listicle length validation');
  expect(!ui('directoryReview')&&ui('listicleLength').textContent.includes('还需'),'too short for publication');
  ui('listicle-description').value='Make custom illustrations and icons for your social media profiles using design tools in a browser.';
  ui('directoryPreview').click();
  await until(()=>ui('directoryReview')?.open&&!ui('projects').disabled,'Listicle confirmation');
  expect(ui('directoryReview').textContent.includes('social-media')&&ui('directoryReview').textContent.includes('立即公开')&&
    !ui('directoryReview').textContent.includes('@'),'public fields preview');
  await widthCheck('Listicle preview and quick checks');
  ui('directoryBack').click();await until(()=>!ui('directoryReview'),'Listicle return');
  ui('listiclePick').click();
  ui('elifPick').click();ui('elifReuse').click();
  expect(ui('elif-name').value==='Supplier Studio'&&!ui('elifEmail').value&&!ui('elif-category').value,'reuse public fields only');
  ui('elif-category').value='Design & Creative';ui('elifEmail').value='contact@supplier.example.org';
  ui('directoryPreview').click();
  await until(()=>ui('directoryReview')?.open&&!ui('projects').disabled,'DevElif approval');
  expect(ui('directoryReview').textContent.includes('Design & Creative')&&ui('directoryReview').textContent.includes('提交成功即公开')&&
    ui('directoryReview').textContent.includes('contact@supplier.example.org'),'exact public details and private contact');
  await widthCheck('DevElif review');
  ui('directoryBack').click();
  await until(()=>!ui('directoryReview'),'back from DevElif preview');
  ui('elifPick').click();
  ui('listedPick').click();ui('listedReuse').click();
  expect(ui('listed-slug').value==='supplier-studio'&&!ui('listedEmail')&&!ui('listed-category').value,'no email, review slug and category');
  ui('listed-category').value='Image Tools';
  ui('directoryPreview').click();
  await until(()=>ui('directoryReview')?.open&&!ui('projects').disabled,'public product preview');
  const publicPreview=ui('directoryReview').textContent;
  expect(publicPreview.includes('/products/supplier-studio')&&publicPreview.includes('立即公开')&&
    publicPreview.includes('Linkwork')&&!publicPreview.includes('@'),'immediate publication disclosed');
  await widthCheck('listed startups consent');
  ui('directoryBack').click();
  await until(()=>!ui('directoryReview'),'back from product preview');
  ui('listedPick').click();
  ui('kitPick').click();ui('signalPick').click();ui('indiePick').click();
  expect(ui('curlPick').disabled&&ui('makerPick').disabled,'three slots maximum');
  ui('indiePick').click();
  ui('kitReuse').click();ui('signalReuse').click();
  expect(!ui('kitEmail').value&&!ui('signalEmail').value&&!ui('signal-category').value&&!ui('kit-category').value,
    'no contact or category inferred across directories');
  expect(ui('kit-name').value==='Supplier Studio'&&ui('kit-tagline').value==='Simple design tools'&&
    ui('signal-description').value.includes('custom artwork')&&!ui('signal-tagline'),'only supported public fields copied');
  ui('kitCheck').click();
  await until(()=>!ui('projects').disabled&&ui('kitResult').textContent.includes('未发送邮箱'),'query by title without email');
  ui('kit-category').value='design-media';ui('signal-category').value='Design';
  ui('kitEmail').value='first@supplier.example.org';ui('signalEmail').value='second@supplier.example.org';
  ui('directoryPreview').click();
  await until(()=>ui('directoryReview')?.open&&!ui('projects').disabled,'editorial directories preview');
  const [kitSummary,signalSummary]=all('#directoryReview section').map(x=>x.textContent);
  expect(kitSummary.includes('first@supplier.example.org')&&!kitSummary.includes('second@')&&kitSummary.includes('design-media')&&
    signalSummary.includes('second@supplier.example.org')&&!signalSummary.includes('first@')&&signalSummary.includes('预检')&&
    !signalSummary.includes('Simple design tools')&&!signalSummary.includes('免费网页工具'),'per-site disclosure and field isolation');
  await widthCheck('two editorial directories');
  const summary=ui('directoryReview').querySelector('.directorySummary');
  summary.scrollTop=summary.scrollHeight;
  expect(ui('directoryApprove').getBoundingClientRect().bottom<=ui('directoryReview').getBoundingClientRect().bottom,
    'the approval actions stay visible for long previews');
  ui('directoryApprove').click();
  await until(()=>!ui('projects').disabled&&revoke().length===2&&!ui('directoryReview'),'grant two new directory listings');
  expect(!ui('autoPanel').textContent.includes('@supplier.example.org')&&!ui('kitEmail')&&!ui('signalEmail'),'no address echo');
  for(const n of [1,0]){
    revoke()[0].click();
    await until(()=>!ui('projects').disabled&&revoke().length===n,'cancel reviewed listings');
  }
  expect(ui('kit-name').value==='Supplier Studio'&&!ui('kitEmail').value&&!ui('signalEmail').value,'preserve public fields only');
  selectFilter('projects','1');
  await until(()=>!ui('projects').disabled&&ui('recTarget').textContent.includes('app.example.org'),'switch for automation');
  expect(!ui('autoResult')&&ui('autoToggle').textContent==='开启定时运行','schedule and report scoped to site');
  selectFilter('projects','2');
  await until(()=>!ui('projects').disabled&&ui('autoToggle').textContent==='关闭定时运行','schedule restored');
  all('[data-tab=assets]')[0].click();
  ui('auditBox').open=true;
  typeInEditor('auditSources','https://reviews.example.org/list');
  ui('auditLater').click();
  await until(()=>ui('auditQueue').textContent.includes('reviews.example.org')&&!ui('projects').disabled,'queue a source');
  ui('auditQueue').querySelector('button').click();
  await until(()=>!ui('auditQueue').textContent&&!ui('projects').disabled,'cancel a queued audit');
  all('[data-tab=overview]')[0].click();
  ui('autoToggle').click();
  await until(()=>!ui('projects').disabled&&ui('autoToggle').textContent==='开启定时运行','pause schedule');
  all('[data-tab=assets]')[0].click();
  ui('auditBox').open=true;
  typeInEditor('auditSources','https://reviews.example.org/list');
  ui('auditLinks').click();
  await until(()=>ui('auditResult').textContent.includes('已核验')&&!ui('auditLinks').disabled,'archive existing public link');
  expect(ui('assetList').textContent.includes('reviews.example.org/list'),'archived source');
  await widthCheck('archive existing links');
  selectFilter('projects','1');
  await until(()=>!ui('projects').disabled&&!ui('auditSources').value&&!ui('auditResult').textContent,'clear evidence between projects');
  frame.contentWindow.confirm=originalConfirm;

}

const folder=mkdtempSync(join(tmpdir(),'linkwork-ui-'));
let accept,fail;
const done=new Promise((resolve,reject)=>{accept=resolve;fail=reject});
const server=await preview(true,(req,res)=>{
  if(req.url==='/test/run'){
    res.setHeader('Content-Type','text/html; charset=utf-8');
    res.end('<!doctype html><iframe width="1440" height="980" src="/test/app"></iframe><script>'+
      '('+walkthrough.toString()+')().then(()=>fetch("/test/ok"),e=>fetch("/test/error?"+encodeURIComponent(e.message)));</script>');
  }else if(req.url==='/test/app'){
    res.setHeader('Content-Type','text/html; charset=utf-8');
    const hooks='<script>window.onerror=(msg,url,line)=>{parent.appError=msg+" at "+line};window.onunhandledrejection=e=>{parent.appError=String(e.reason)};</script>';
    res.end(readFileSync('index.html','utf8').replace('<head>','<head>'+hooks));
  }else{
    res.end('ok');
    if(req.url==='/test/ok')accept();
    else fail(Error(decodeURIComponent(req.url.slice('/test/error?'.length))));
  }
});
server.listen(0,'127.0.0.1');
await once(server,'listening');
const client=spawn(process.env.CHROME_PATH||'google-chrome',[
  '--headless','--no-sandbox','--disable-dev-shm-usage','--disable-background-networking',
  '--no-first-run','--user-data-dir='+folder,'http://127.0.0.1:'+server.address().port+'/test/run'
],{stdio:'ignore'});
client.on('error',fail);
client.on('exit',code=>fail(Error('Chrome exited with code '+code)));
const timer=setTimeout(()=>fail(Error('Browser test timed out')),35000);
try{
  await done;
  console.log('Chrome UI passed: 1440/1024/768/390/375/320px project automation, run history, ten directories with eligibility and quick checks, GitHub sync and selection, prospect rule filters, separate and batch approvals, filtered channel review, project handoff, competitor reports, CSV import, exchanges, drafts, WordPress consent, checks, manual refinement, both publishing routes, project switch');
}finally{
  clearTimeout(timer);
  if(client.pid&&client.exitCode===null){
    client.kill();
    await once(client,'exit');
  }
  server.close();server.closeAllConnections();
  // Chrome helper processes can finish writing after the main process exits.
  // Give them time to close files before retrying the profile removal.
  await pause(500);
  await rm(folder,{force:true,recursive:true,maxRetries:10,retryDelay:200});
}
