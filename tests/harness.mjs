// Runs the actual Worker routes and SQL with local, strictly offline fixtures.
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
import { timingSafeEqual, randomUUID, webcrypto } from 'node:crypto';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const read=path=>readFileSync(path,'utf8');
const html=read('index.html');

// Minimal stand-in for only the markup our fixture pages use.
class FixtureRewriter {
  handlers={};
  on(key,handler){this.handlers[key]=handler;return this}
  transform(response){
    return {arrayBuffer:async()=>{
      const page=await response.text();
      for(const [selector,pattern] of [
        ['script[type="application/ld+json"]',/<script( type="application\/ld\+json")>(.*?)<\/script>/gi],
        ['html',/<html([^>]*)>/gi],['title',/<title([^>]*)>(.*?)<\/title>/gi],
        ['meta[name=description]',/<meta( name="description"[^>]*)>/gi],
        ['h1,h2',/<h[12]([^>]*)>(.*?)<\/h[12]>/gi],['form',/<form([^>]*)>/gi],
        ['input[name="q"]',/<input([^>]*name="q"[^>]*)>/gi],
        ['main input[name="q"]',/<input([^>]*name="q"[^>]*)>/gi],
        ['main a[href]',/<a ([^>]*)>(.*?)<\/a>/gi],
        ['h1',/<h1([^>]*)>(.*?)<\/h1>/gi],
        ['meta[property="og:image"]',/<meta( property="og:image"[^>]*)>/gi],
        ['p.lede',/<p( class="lede")>(.*?)<\/p>/gi],
        ['article',/<article([^>]*)>(.*?)<\/article>/gi],
        ['main p',/<p([^>]*)>(.*?)<\/p>/gi],
        ['.q-empty p',/<div( class="q-empty")><p>(.*?)<\/p><\/div>/gi],
        ['base[href]',/<base ([^>]*)>/gi],
        ['p,li,h3,h4,blockquote',/<(?:p|li|h3|h4|blockquote)([^>]*)>(.*?)<\/(?:p|li|h3|h4|blockquote)>/gi],
        ['a[href]',/<a ([^>]*)>(.*?)<\/a>/gi],
      ]){
        const handler=this.handlers[selector];
        for(const [,attrs,text] of page.matchAll(pattern)){
          let end;
          handler?.element?.({
            getAttribute:k=>attrs.match(new RegExp(k+'="([^"]*)"'))?.[1]||'',
            onEndTag:f=>{end=f}
          });
          if(selector==='article'){
            for(const [,src] of text.matchAll(/<img src="([^"]+)"/g))this.handlers['article img[src]']?.element({getAttribute:()=>src});
            for(const [,p] of text.matchAll(/<p>(.*?)<\/p>/g))this.handlers['article p']?.text({text:p});
          }
          if(text)handler?.text?.({text});
          end?.();
        }
      }
    }};
  }
}
export function page(title,description='',extra=''){
  return new Response('<html lang="en"><title>'+title+'</title><meta name="description" content="'+description+'"><h1>'+title+'</h1>'+extra+'</html>',{headers:{'Content-Type':'text/html'}});
}
export async function fixture(){
  const db=new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys=ON');
  db.exec(read('schema.sql'));
  for(const n of readdirSync('migrations').filter(x=>x.endsWith('.sql')).sort())db.exec(read('migrations/'+n));
  const requests=[],urls=new Map();
  const offline=async (input,options={})=>{
    const u=String(input);
    requests.push({u,method:options.method||'GET',options});
    const reply=urls.get(u);
    if(!reply)throw Error('Unregistered fixture: '+u);
    return reply(options);
  };
  const mod=new vm.SourceTextModule(read('worker.js'),{identifier:'worker.js',
    context:vm.createContext({Response,Request,URL,AbortSignal,TextEncoder,Blob,console,
      btoa,atob,TextDecoder,
      crypto:{randomUUID,getRandomValues:a=>webcrypto.getRandomValues(a),subtle:{timingSafeEqual,generateKey:webcrypto.subtle.generateKey.bind(webcrypto.subtle),exportKey:webcrypto.subtle.exportKey.bind(webcrypto.subtle),sign:webcrypto.subtle.sign.bind(webcrypto.subtle),digest:webcrypto.subtle.digest.bind(webcrypto.subtle),
        importKey:webcrypto.subtle.importKey.bind(webcrypto.subtle),deriveKey:webcrypto.subtle.deriveKey.bind(webcrypto.subtle),
        encrypt:webcrypto.subtle.encrypt.bind(webcrypto.subtle),decrypt:webcrypto.subtle.decrypt.bind(webcrypto.subtle)}},fetch:offline,HTMLRewriter:FixtureRewriter})});
  const stub=new vm.SyntheticModule(['default'],function(){this.setExport('default',html)},{context:mod.context});
  await mod.link(async spec=>{
    if(spec==='./data/prospects.mjs')return new vm.SourceTextModule(read('data/prospects.mjs'),{context:mod.context});
    if(spec==='./data/form-tools.mjs')return new vm.SourceTextModule(read('data/form-tools.mjs'),{context:mod.context});
    if(spec==='./data/seller-cloud.mjs')return new vm.SourceTextModule(read('data/seller-cloud.mjs'),{context:mod.context});
    if(spec==='./data/account-book.mjs')return new vm.SourceTextModule(read('data/account-book.mjs'),{context:mod.context});
    if(spec==='./data/industry.mjs')return new vm.SourceTextModule(read('data/industry.mjs'),{context:mod.context});
    if(spec==='./data/community.mjs')return new vm.SourceTextModule(read('data/community.mjs'),{context:mod.context});
    if(spec==='./data/github-sync.mjs')return new vm.SourceTextModule(read('data/github-sync.mjs'),{context:mod.context});
    if(spec==='./data/github-guides.mjs')return new vm.SourceTextModule(read('data/github-guides.mjs'),{context:mod.context});
    assert.equal(spec,'./index.html');return stub;
  });
  await mod.evaluate();
  const DB={
    prepare(q){
      const stmt=db.prepare(q);
      const bind=(...args)=>{
        const runSync=()=>({meta:stmt.run(...args)});
        return {bind,first:async()=>stmt.get(...args)??null,
          all:async()=>({results:stmt.all(...args)}),run:async()=>runSync(),runSync};
      };
      return bind();
    },
    async batch(stmts){
      db.exec('BEGIN');
      try{
        const results=[];
        // A single SQLite connection cannot begin another batch mid-transaction.
        // Keep the batch atomic while the surrounding Worker requests race.
        for(const s of stmts)results.push(s.runSync());
        db.exec('COMMIT');return results;
      }catch(e){db.exec('ROLLBACK');throw e}
    }
  };
  const env={DB,ADMIN_TOKEN:'test-only'};
  const app=mod.namespace.default;
  async function api(path,body,status=200){
    const req=new Request('https://linkwork.test/api/'+path,{
      method:body===undefined?'GET':'POST',headers:{Authorization:'Bearer test-only','Content-Type':'application/json'},
      body:body===undefined?undefined:JSON.stringify(body)});
    const response=await app.fetch(req,env),data=await response.json();
    assert.equal(response.status,status,path+' '+JSON.stringify(data));
    return data;
  }
  return {api,env,app,db,requests,urls};
}
