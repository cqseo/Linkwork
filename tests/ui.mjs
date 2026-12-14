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
  ui('peerDomains').value='red.example.net, blue.example.net';
  ui('peerInput').value='Title,Target URL\nWrong,https://red.example.net/';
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
  all('#qcItems button').find(b=>b.textContent==='检查入口').click();
  await until(()=>ui('qcItems').textContent.includes('发现申请提示'),'channel assessment');
  expect(ui('qcItems').textContent.includes('75 分'),'channel score');
  all('#qcItems summary')[0].click();
  await widthCheck('review candidate');
  all('#qcItems button').find(b=>b.textContent==='本项目忽略').click();
  await until(()=>ui('qcItems').textContent.includes('暂无符合条件'),'dismiss candidate');
  ui('qcFilter').value='ignored';ui('qcFilter').dispatchEvent(new Event('change'));
  await until(()=>ui('qcItems').textContent.includes('恢复候选'),'restore option');
  ui('qcScope').value='catalog';ui('qcScope').dispatchEvent(new Event('change'));
  await until(()=>all('#qcItems article').length===20,'paginated quality');
  await widthCheck('review library');
  all('[data-tab=competitors]')[0].click();
  ui('projects').value='1';ui('projects').dispatchEvent(new Event('change'));
  await until(()=>ui('peerScope').textContent.includes('app.example.org')&&!ui('peerStart').disabled,'switch from peers');
  expect(!ui('peerInput').value&&!ui('peerDomains').value&&ui('peerOutput').hidden,'peer data isolation');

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
  console.log('Chrome UI passed: 1440/1024/768/390/375/320px channel quality, competitor reports, CSV import, exchanges, drafts, WordPress consent, checks, manual refinement, both publishing routes, project switch');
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
