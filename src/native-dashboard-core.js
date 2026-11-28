/* Personal geometry only. No gadget data, Jira layout API or network calls. */
globalThis.JbpNativeDashboard=(()=>{
 const validId=v=>typeof v==='string'&&/^[1-9]\d{0,14}$/.test(v);
 function dashboardId(href,meta=''){
  let u;try{u=new URL(href);}catch{return null;}
  if(!/\/secure\/Dashboard\.jspa$/.test(u.pathname))return null;
  const ids=[...u.searchParams.getAll('selectPageId'),...u.searchParams.getAll('pageId')];
  if(ids.some(v=>!validId(v))||new Set(ids).size>1||meta&&!validId(meta))return null;
  if(ids.length&&meta&&ids[0]!==meta)return null;
  return ids[0]||meta||null;
 }
 function profile(v={version:1,revision:0,enabled:false,items:[]}){
  if(!v||v.version!==1||!Number.isSafeInteger(v.revision)||v.revision<0||typeof v.enabled!=='boolean'||!Array.isArray(v.items)||v.items.length>100)throw Error('Некорректная личная раскладка дашборда.');
  const seen=new Set(),items=v.items.map(x=>{if(!x||!validId(x.id)||seen.has(x.id)||![4,6,8,12].includes(x.width)||typeof x.newRow!=='boolean')throw Error('Некорректные размеры или повторяющиеся ID гаджетов.');seen.add(x.id);return {id:x.id,width:x.width,newRow:x.newRow};});
  return {version:1,revision:v.revision,enabled:v.enabled,items};
 }
 function storageKey(base,account,dashboard){if(!validId(String(dashboard))||typeof account!=='string'||!account.trim()||account.length>200)throw Error('Не определён пользователь или ID дашборда.');return `jbpNativeDashboard:${encodeURIComponent(base)}:${encodeURIComponent(account)}:${dashboard}`;}
 function reconcile(value,observed){const p=profile(value),seen=new Set(p.items.map(x=>x.id)),present=new Set(observed.map(x=>x.id)),added=observed.filter(x=>!seen.has(x.id)).map(x=>({id:x.id,width:x.width||6,newRow:false}));let spare=100-present.size;const kept=p.items.filter(x=>present.has(x.id)||spare-->0);return profile({...p,items:[...kept,...added]});}
 function move(value,id,before){const p=profile(value),item=p.items.find(x=>x.id===id);if(!item||id===before)return p;const items=p.items.filter(x=>x.id!==id),index=before==null?items.length:items.findIndex(x=>x.id===before);if(index<0)return p;items.splice(index,0,item);return {...p,items};}
 return {validId,dashboardId,profile,storageKey,reconcile,move};
})();
