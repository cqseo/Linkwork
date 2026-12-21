// Local workerd, using the same modules and migrations as the hosted Worker.
import {Miniflare} from 'miniflare';
import {DatabaseSync} from 'node:sqlite';
import {randomBytes} from 'node:crypto';
import {mkdirSync,readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {homedir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';

const root=fileURLToPath(new URL('../',import.meta.url));
export function migrations(){
  // Let SQLite parse quoted semicolons and trigger bodies.
  const scratch=new DatabaseSync(':memory:');
  try{
    const files=['schema.sql',...readdirSync(join(root,'migrations')).filter(n=>n.endsWith('.sql')).sort().map(n=>'migrations/'+n)];
    return files.map(file=>{
      const sql=readFileSync(join(root,file),'utf8').replace(/^\s*--.*$/gm,'');
      const statements=[];
      let start=0;
      for(let i=0;i<sql.length;i++){
        if(sql[i]!==';')continue;
        const command=sql.slice(start,i+1).trim();
        let stmt;
        try{stmt=scratch.prepare(command)}
        catch(e){if(/incomplete input|unrecognized token/.test(e.message))continue;throw e}
        stmt.run();
        statements.push(command);
        start=i+1;
      }
      if(sql.slice(start).trim())throw Error('Incomplete SQL in '+file);
      return {file,statements};
    });
  }finally{scratch.close()}
}
// The local wrapper has two fixed commands. No route accepts SQL or user code.
async function init(db,files){
  await db.prepare('CREATE TABLE IF NOT EXISTS local_migrations (file TEXT PRIMARY KEY)').run();
  const done=await db.prepare('SELECT file FROM local_migrations').all();
  for(const {file,statements} of files){
    if(done.results.some(r=>r.file===file))continue;
    await db.batch([...statements.map(s=>db.prepare(s)),db.prepare('INSERT INTO local_migrations(file) VALUES(?)').bind(file)]);
  }
}
function localModule(files){
  return `import app from './worker.js';
    const init=${init.toString()};
    export default {async fetch(request, env, ctx){
      if(request.method==='POST'&&request.headers.get('X-Local-Command')===env.LOCAL_NONCE){
        if(new URL(request.url).pathname==='/init')await init(env.DB,${JSON.stringify(files)});
        else{
          const jobs=[];
          await app.scheduled({},env,{waitUntil(p){jobs.push(p)}});
          await Promise.all(jobs);
        }
        return new Response('ok');
      }
      return app.fetch(request,env,ctx);
    }};`;
}
export async function start({dir=join(homedir(),'.linkwork'),port=8787,outboundService,files}={}){
  mkdirSync(dir,{recursive:true,mode:0o700});
  const key=join(dir,'admin-token');
  try{writeFileSync(key,randomBytes(32).toString('hex'),{flag:'wx',mode:0o600})}
  catch(e){if(e.code!=='EEXIST')throw e}
  const token=readFileSync(key,'utf8').trim();
  if(!token)throw Error('Empty local key');
  const nonce=randomBytes(32).toString('hex');
  const mf=new Miniflare({
    host:'127.0.0.1',port,cf:false,compatibilityDate:'2026-07-30',modulesRoot:root,
    modules:[{type:'ESModule',path:join(root,'local-entry.mjs'),contents:localModule(files||migrations())},
      {type:'ESModule',path:join(root,'worker.js')},{type:'ESModule',path:join(root,'data/prospects.mjs')},
      {type:'ESModule',path:join(root,'data/seller-cloud.mjs')},
      {type:'ESModule',path:join(root,'data/form-tools.mjs')},
      {type:'ESModule',path:join(root,'data/account-book.mjs')},
      {type:'ESModule',path:join(root,'data/industry.mjs')},
      {type:'ESModule',path:join(root,'data/community.mjs')},
      {type:'ESModule',path:join(root,'data/github-sync.mjs')},
      {type:'ESModule',path:join(root,'data/github-guides.mjs')},{type:'Text',path:join(root,'index.html')}],
    d1Databases:['DB'],d1Persist:join(dir,'db'),
    bindings:{RESEARCH_ONLY_DOMAINS:process.env.RESEARCH_ONLY_DOMAINS||'',LOCAL_NONCE:nonce,ADMIN_TOKEN:token,BRAVE_SEARCH_API_KEY:process.env.BRAVE_SEARCH_API_KEY||''},
    outboundService:outboundService||{network:{allow:['public'],tlsOptions:{trustBrowserCas:true}}}
  });
  try{
    const address=await mf.ready;
    const command=async path=>{
      const r=await fetch(new URL(path,address),{method:'POST',headers:{'X-Local-Command':nonce},redirect:'error'});
      if(!r.ok)throw Error('Local command failed: '+path+' HTTP '+r.status);
      await r.text();
    };
    await command('/init');
    return {address,token,tick:()=>command('/tick'),close:()=>mf.dispose()};
  }catch(e){await mf.dispose();throw e}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const local=await start();
  console.log('Linkwork · '+local.address.href+'\n本机管理密钥（请勿分享） '+local.token);
  const timer=setInterval(()=>local.tick().catch(()=>console.error('定时任务运行失败')),900000);
  for(const signal of ['SIGINT','SIGTERM'])process.once(signal,async()=>{clearInterval(timer);await local.close()});
}
