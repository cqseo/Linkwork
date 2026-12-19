// Internal inventory for a single administrator. Never contact the platform,
// carry over a publication grant or infer a login from a manual record.
const statuses=['verify','ready','expired','blocked','archived'];
const methods=['unknown','company','email','google','github','other'];
const policies=['unknown','single','multi'];
const conflict='账号或网站关联已变化，请重新读取后再操作。';
const clean=value=>typeof value==='string'?value.normalize('NFKC').trim().replace(/ +/g,' '):'';
function fields(p){
  const alias=clean(p.alias);
  if(!/^[\p{L}][\p{L}\p{N} _-]{0,29}$/u.test(alias)||/\d{7}/.test(alias))
    throw Error('请填 1–30 字的内部代号，以文字开头，不要填写联系方式或登录信息。');
  if(!methods.includes(p.method)||!statuses.includes(p.status)||!policies.includes(p.policy))
    throw Error('请核实登录方式、账号状态和平台规则。');
  const max=p.max_sites??null;
  if(max!==null&&(p.policy!=='multi'||!Number.isInteger(max)||max<2||max>9999))
    throw Error('请填写 2–9999 之间的平台名额，未明确时留空。');
  if(p.policy!=='unknown'&&p.reviewed!==true)throw Error('请先核实平台对该账号的多站使用规则。');
  return [alias,p.method,p.status,p.policy,max];
}
function eligible(account,pid,matched,occupied){
  if(account.sites.some(x=>x.project_id===pid))return 'linked';
  if(!matched)return 'unmatched';
  if(occupied)return 'occupied';
  if(account.status!=='ready')return 'inactive';
  if(account.policy!=='multi'&&(account.home_id!==pid||account.sites.length))return 'restricted';
  if(account.max_sites!==null&&account.sites.length>=account.max_sites)return 'full';
  return 'available';
}
export async function readBook(db,pid,channels){
  // No account metadata is added to public endpoints, recommendations or exports.
  // Return only website hosts for the administrator's cross-project view.
  let rows;
  try{
    rows=(await db.prepare("SELECT a.*,s.project_id,s.linked,p.url FROM outreach_accounts a "+
      "LEFT JOIN outreach_account_sites s ON s.account_id=a.id LEFT JOIN projects p ON p.id=s.project_id "+
      "ORDER BY a.updated DESC,a.id DESC,s.project_id").all()).results;
  }catch(e){
    if(/no such table: (?:main\.)?outreach_account/.test(e.message))return null;
    throw e;
  }
  const map=new Map(),occupied=new Set();
  for(const {project_id,linked,url,...a} of rows){
    if(!map.has(a.id))map.set(a.id,{...a,sites:[]});
    if(project_id===pid)occupied.add(a.host);
    if(project_id)map.get(a.id).sites.push({project_id,domain:new URL(url).hostname,linked});
  }
  const entries=[...map.values()];
  for(const item of entries){
    item.action=eligible(item,pid,channels.has(item.host),occupied.has(item.host));
    item.needs_review=item.policy==='multi'?item.max_sites!==null&&item.sites.length>item.max_sites:
      item.sites.some(x=>x.project_id!==item.home_id);
  }
  return entries;
}

export async function changeBook(db,pr,p,channels){
  if(p.confirm!==true)throw Error('请确认本次台账操作。');
  const pid=pr.id,row=channels.get(p.host);
  if(['create','attach'].includes(p.action)&&(!row||p.entry!==row.entry))
    throw Error('请选择当前项目中的同一平台。');
  const occupied='NOT EXISTS(SELECT 1 FROM outreach_account_sites WHERE project_id=? AND host=?)';
  if(p.action==='create'){
    const values=fields(p);
    if(p.status==='archived')throw Error('不能将新账号直接归档。');
    // Both statements share one transaction. A duplicate label or second tab
    // cannot attach an unrelated account via a stale last_insert_rowid().
    const results=await db.batch([
      db.prepare("INSERT OR IGNORE INTO outreach_accounts(host,name,home_id,alias,method,status,policy,max_sites,reviewed) "+
        "SELECT ?,?,?,?,?,?,?,?,CASE WHEN ?='unknown' THEN NULL ELSE CURRENT_TIMESTAMP END WHERE "+occupied)
        .bind(row.host,row.name,pid,...values,p.policy,pid,row.host),
      db.prepare("INSERT INTO outreach_account_sites(project_id,host,account_id) "+
        "SELECT ?,host,id FROM outreach_accounts WHERE host=? AND alias=? AND home_id=? AND changes()=1")
        .bind(pid,row.host,values[0],pid)
    ]);
    if(!results[0].meta.changes||!results[1].meta.changes)throw Error('该代号已存在或项目已关联账号，请检查台账。');
    return {saved:true};
  }
  if(!Number.isSafeInteger(p.account_id)||!Number.isSafeInteger(p.book_revision)||typeof p.host!=='string')
    throw Error('请选择已登记的账号。');
  const key=[p.account_id,p.host,p.book_revision];
  let result;
  if(p.action==='edit'){
    const values=fields(p);
    // A stricter policy must be recordable even when the old associations
    // now need review. Keep them visible until individually unlinked.
    result=await db.prepare("UPDATE OR IGNORE outreach_accounts SET alias=?,method=?,status=?,policy=?,max_sites=?,"+
      "reviewed=CASE WHEN ?='unknown' THEN NULL ELSE CURRENT_TIMESTAMP END,updated=CURRENT_TIMESTAMP,revision=revision+1 "+
      "WHERE id=? AND host=? AND revision=? AND (?<>'archived' OR NOT EXISTS "+
      "(SELECT 1 FROM outreach_account_sites WHERE account_id=outreach_accounts.id))")
      .bind(...values,p.policy,...key,p.status).run();
    if(!result.meta.changes)throw Error('代号重复、记录已更新，或归档前仍有关联网站。请重新核对。');
  }else if(p.action==='attach'){
    if(p.authorized!==true)throw Error('请核实该企业账号有权管理当前网站。');
    // Check capacity, policy, account health and site uniqueness at write time.
    result=await db.prepare("INSERT OR IGNORE INTO outreach_account_sites(project_id,host,account_id) "+
      "SELECT ?,host,id FROM outreach_accounts a WHERE id=? AND host=? AND revision=? AND status='ready' AND "+occupied+
      " AND ((policy='multi' AND reviewed IS NOT NULL) OR (home_id=? AND NOT EXISTS "+
      "(SELECT 1 FROM outreach_account_sites WHERE account_id=a.id))) "+
      "AND (max_sites IS NULL OR max_sites>(SELECT count(*) FROM outreach_account_sites WHERE account_id=a.id))")
      .bind(pid,...key,pid,row.host,pid).run();
  }else if(p.action==='detach'){
    result=await db.prepare("DELETE FROM outreach_account_sites WHERE project_id=? AND account_id IN "+
      "(SELECT id FROM outreach_accounts WHERE id=? AND host=? AND revision=?)").bind(pid,...key).run();
  }else throw Error('未知台账操作。');
  if(!result.meta.changes)throw Error(conflict+' 请核实平台规则、账号状态和可用名额。');
  return {saved:true};
}
