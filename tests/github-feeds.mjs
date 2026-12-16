// Offline data only. Each file exercises the actual parser and size floor.
import {sources} from '../data/github-sync.mjs';
import {officialGuides} from '../data/github-guides.mjs';
export function githubFiles(reviewed=false){
  const samples=reviewed?[...officialGuides.values()]:[];
  const repeat=(n,f)=>Array.from({length:n},(_,i)=>f(i));
  const row=(host,fee,name=host)=>'<tr><td><a href="https://'+host+'/submit">'+name+'</a></td>'+
    (fee?'<td>'+fee+'</td>':'')+'<td nowrap>2026-12-15</td></tr>';
  const where=[
    '## Directories & submission services',
    ...samples.map(g=>row('site.org',g.mode==='robodebut'?'Yes*':'Yes',g.name).replace('https://site.org/submit',g.source)),
    row('www.twin-directory.org','Yes','Twin'),row('curlship.com','Yes'),row('10words.io','Yes'),
    row('fee-clash.org','Yes'),row('flagged-release.org','Yes*'),row('user@private.org','Yes'),
    ...repeat(1000,i=>row('standard-'+i+'.org','Yes*')),
    '### Only for some startups',row('niche-home.org','No'),
    '## Reddit communities',row('community-home.org','Yes'),
    '## Reported submission problems',row('unsafe-broken.org'),'</table>','## Contribute'
  ].join('\n');
  const launches=JSON.stringify([
    ...samples.filter(g=>!g.flags.includes('agentAuth')&&(!g.flags.includes('accountless')||g.mode!=='manual')).map(g=>({url:g.source,pricing:"Free"})),
    {url:'https://twin-directory.org',pricing:'Free',category:'AI Directory'},
    {url:'https://fee-clash.org',pricing:'Paid'},{url:'https://unsafe-broken.org',pricing:'Free'},
    {url:'https://abc.co.uk/',pricing:'Free'},{url:'https://def.co.uk/',pricing:'Freemium'},
    {url:'http://127.0.0.1/'},{url:'https://not-public.org/login'},{url:'https://ignore.org:9000/'},
    ...repeat(1200,i=>({url:'https://launch-'+i+'.org/'}))
  ]);
  const markdown=repeat(500,i=>'| '+(i+1)+' | [example](<https://md-'+i+'.org/>) | 描述 | — | '+
    (i===1?'停服':i===2?'需要注册 有反链引导':'无收费引导')+' |').join('\n');
  const sites=JSON.stringify([
    {url:'https://flagged-release.org',rules:'Login required. Free basic launch needs their badge.'},
    {url:'https://cross-site.org',submitUrl:'https://different.org/publish',rules:'No login or badge required.'},
    {url:'https://good-blog.org',type:'ugc_blog',submitUrl:'https://good-blog.org/add?utm_source=abc'},
    ...repeat(420,i=>({url:'https://panel-'+i+'.org/'}))
  ]);
  return new Map(sources.map((s,i)=>[s.raw,[where,launches,markdown,sites][i]]));
}
