// Local UI walkthrough with synthetic sites and a throwaway SQLite DB.
// Even the browser / search / API bindings are simulated. Never use in production.
import {createServer} from 'node:http';
import {githubFiles} from './github-feeds.mjs';
import {fixture,page} from './harness.mjs';
import {pathToFileURL} from 'node:url';
export async function preview(withForm=false,testHandler=null){
const {app,env,urls,api}=await fixture();
env.RESEARCH_ONLY_DOMAINS='mewepackaging.com';
for(const [raw,text] of githubFiles(true))urls.set(raw,()=>new Response(text));
urls.set('https://listicle.fulinlabs.com/api/tools?limit=100&offset=0',()=>Response.json({
  limit:100,offset:0,tools:[{slug:'sample',page:'https://listicle.fulinlabs.com/tools/sample',name:'Sample',url:'https://sample.example.org/'}]}));
urls.set('https://curlship.com/api/listings?q=supplier.example.org&limit=10',()=>Response.json({ok:true,listings:[]}));
urls.set('https://built.indie.pit.world/api/v1/search?q=supplier.example.org&limit=5&facets=0',
  ()=>Response.json({query:{q:'supplier.example.org'},total:0,products:[]}));
urls.set('https://makeroo.app/api/listings/supplier-studio',()=>Response.json({error:'not_found'},{status:404}));
urls.set('https://makeroo.app/api/listings?category=design&limit=50&offset=0',()=>Response.json({listings:[]}));
urls.set('https://postlaunchkit.com/api/v1/projects?q=Supplier%20Studio',
  ()=>Response.json({count:0,results:[],next:null}));
const website='https://app.example.org/';
const supplier='https://supplier.example.org/';
urls.set(supplier+'guide/',()=>page('Choosing coffee packaging', 'Practical coffee packaging information for roasters comparing barrier materials and sample dimensions before an order. '.repeat(2),
  '<meta property="og:image" content="/bag.webp">'));
urls.set(supplier+'bag.webp',()=>new Response('image',{headers:{'Content-Type':'image/webp'}}));
urls.set('https://factory.example.org/',()=>page('Custom Flexible Packaging Manufacturer','Custom printed packaging.',
  '<script type="application/ld+json">{"@context":"https://schema.org","@type":"Organization"}</script>'));
urls.set('https://mewepackaging.com/',()=>page('Custom Flexible Packaging Manufacturer | Mewepak','Custom printed packaging.'));
urls.set('https://mewepackaging.com/markets/coffee-tea/',()=>page('Coffee & Tea'));
urls.set('https://factodex.com/pages/for-manufacturers',()=>page('Synthetic supplier directory','','<p>No login required to submit your company.</p>'));
urls.set('https://dailycoffeenews.com/peer/',()=>page('Story','','<a href="https://roastar.com/">Supplier</a>'));
urls.set('https://dailycoffeenews.com/test/',()=>page('Story','','<a href="https://mewepackaging.com/markets/coffee-tea/">Coffee packaging</a>'));
const entry='https://directory.example.net/submit';
const published='https://directory.example.net/apps/1';
const listing=target=>'https://nothumansearch.ai/site/'+new URL(target).hostname;
const redLink='<a href="https://red.example.net/about" rel="nofollow">Red Play</a>';
const blueLink='<a href="https://blue.example.net/">Blue Play</a>';
urls.set('https://review.example.net/submit',()=>page('Add your company','','<form></form>'));
urls.set('https://review.example.net/parks',async()=>{
  await new Promise(resolve=>setTimeout(resolve,200));
  return page('Equipment comparison','',redLink+blueLink+'<a href="/submit">Add your company</a>');
});
urls.set('https://reviews.example.org/list',()=>page('Park guide','',redLink+'<a href="'+supplier+'">Supplier</a>'));
urls.set('https://community.example.net/friends',()=>page('Community','',blueLink+'<a href="/apply">Exchange links</a>'));
urls.set('https://industry.example.net/news',()=>page('Industry news','',redLink+'<a href="/pitch">Write for us</a>'));
urls.set('https://industry.example.net/pitch',()=>page('Write for us'));
urls.set('https://notes.example.net/article',()=>page('Just a mention','red.example.net'));
const structured='https://store.example.org/';
const links=()=>'<a href="'+website+'" rel="nofollow">Demo Tool</a>';
urls.set(supplier+'partners',()=>page('Partners','','<a href="https://installer.example.net/" rel="nofollow">Installer</a>'));
urls.set('https://installer.example.net/links',()=>page('Resources','','<a href="'+supplier+'">Equipment</a>'));
urls.set(supplier,()=>page('Indoor Playground Equipment Manufacturer','Outdoor playground projects and trampoline park design.'));
urls.set(website,()=>page('Demo Tool · Online calculator','Online tool for converting design units.'));
urls.set('https://empty.example.org/',()=>page('Sample Horticulture','A botanical collection.'));
urls.set(structured,()=>page('Sample business','A public homepage',
  '<script type="application/ld+json">{"@context":"https://schema.org","@type":"Organization"}</script>'));
for(const target of [website,structured])urls.set(listing(target),()=>new Response('',{status:404}));
urls.set('https://nothumansearch.ai/api/v1/submit',options=>{
  const target=JSON.parse(options.body).url;
  if(![website,structured].includes(target))throw Error('Unknown fixture');
  urls.set(listing(target),()=>page('Offline listing','','<a href="'+target+'">Local example</a>'));
  return new Response('',{status:201});
});
urls.set(published,()=>page('Demo Directory','',links()));
env.BROWSER={quickAction:async()=>new Response('<p id="result">LINKWORK_RENDER_OK</p>'),script:async code=>{
  let result;
  if(code.includes('seoListingForm'))result={state:code.includes('"submit":true')?'pending':'ready'};
  else if(code.includes('requestQuickList'))result={state:'requested'};
  else if(code.includes('inspectDirectory')){
    result={forms:[{action:entry,method:'post',fields:[{type:'url',name:'website',required:true}]}]};
  }else if(code.includes('"submit":false')){
    result={state:'previewed',signature:'fixture',url:entry,action:entry,posts:0,values:[{name:'website',value:website}]};
  }else if(code.includes('FIXTURE_OK'))result={result:'FIXTURE_OK'};
  else result={state:'pending',url:published,posts:1};
  return Response.json({success:true,result});
}};
if(withForm){
  const project=await api('projects',{url:website});
  await api('import',{project_id:project.id,items:[{url:entry,category:'directory',name:'Demo Directory',
    fee:'free',reason:'Online tool listings · 仅用于本地模拟表单。',notes:'模拟渠道，无外部请求。'}]});
}
const server=createServer(async(req,res)=>{
  try{
    if(testHandler&&req.url.startsWith('/test/'))return testHandler(req,res);
    const body=[];for await(const b of req)body.push(b);
    const headers=new Headers(req.headers);
    const origin='http://127.0.0.1:'+server.address().port;
    const request=new Request(origin+req.url,{headers,method:req.method,
      body:body.length?Buffer.concat(body):undefined});
    const response=await app.fetch(request,env);
    res.writeHead(response.status,Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  }catch(e){res.writeHead(500);res.end(e.message)}
});
return server;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
const server=await preview(process.argv.includes('--form'));
server.listen(Number(process.env.PORT||8787),'127.0.0.1',()=>{
  console.log('Offline fixtures at http://127.0.0.1:'+server.address().port+' with access key test-only');
  console.log('Try supplier.example.org, app.example.org or empty.example.org');
});
}
