globalThis.JbpQuickNavigationWorker={async handle(m,sender,base,tx){
 const C=JbpQuickNavigation;if(sender.id!==chrome.runtime.id||sender.frameId!==0||!sender.tab?.id||!base||!sender.url?.startsWith(base+'/'))throw Error('Откройте навигацию на странице настроенной Jira.');
 const key=C.key(base,m.account),recentKey=key.replace('jbpQuickNavigation:','jbpNavigationRecent:'),positionKey='jbpNavigationPosition:'+sender.tab.id;
 if(m.op==='get'){
  const board=/^\d{1,15}$/.test(m.board||'')?m.board:'',attention='jbpAttention:'+encodeURIComponent(base)+':'+encodeURIComponent(m.account),boardKey=board?'jbpBoardWorkspace:'+encodeURIComponent(base)+':'+encodeURIComponent(m.account)+':'+board:'';
  const all=await chrome.storage.local.get([key,recentKey,attention,...(boardKey?[boardKey]:[])]),p=C.profile(all[key]);return {base,profile:p,recents:p.history?all[recentKey]||[]:[],queue:(all[attention]?.items||[]).map(x=>({key:x.key,title:x.latest?.summary||''})),views:all[boardKey]?.views||[]};
 }
 if(m.op==='openIssue'){if(!C.issue(m.key))throw Error('Некорректный ключ задачи.');await chrome.tabs.create({url:base+'/browse/'+encodeURIComponent(m.key)});return true;}
 if(m.op==='openModule'){if(!Object.hasOwn(C.modules,m.id))throw Error('Неизвестный раздел.');await chrome.tabs.create({url:chrome.runtime.getURL(m.id+'.html')});return true;}
 if(m.op==='positionGet'){const p=(await chrome.storage.session.get(positionKey))[positionKey];return p?.base===base&&p.account===m.account&&Date.now()-p.at<8*3600000?p:null;}
 if(m.op==='positionSet'){
  const p=m.value;if(!p||typeof p.route!=='string'||p.route.length>4000||typeof p.signature!=='string'||p.signature.length>10000||!Array.isArray(p.scroll)||p.scroll.length>8||!C.issue(p.anchor)||!Number.isFinite(p.offset)||Math.abs(p.offset)>100000)throw Error('Некорректная позиция доски.');
  const url=new URL(sender.url);if(!url.pathname.endsWith('/secure/RapidBoard.jspa'))throw Error('Позиция доступна только для доски.');
  for(const s of p.scroll)if(!['window','#ghx-pool','#ghx-plan','#ghx-backlog','#ghx-work','#ghx-content-main'].includes(s.selector)||![s.x,s.y].every(n=>Number.isFinite(n)&&n>=0&&n<=10000000))throw Error('Некорректная прокрутка.');
  await chrome.storage.session.set({[positionKey]:{base,account:m.account,at:Date.now(),route:p.route,signature:p.signature,anchor:p.anchor,offset:p.offset,scroll:p.scroll}});return true;
 }
 if(!['set','visit','clear'].includes(m.op))throw Error('Неизвестная операция навигации.');
 return tx(async raw=>{const all=await chrome.storage.local.get([key,recentKey]),old=all[key],p=C.profile(old);
  if(m.op==='visit'){if(!p.history)return false;await raw.set({[recentKey]:C.recent(all[recentKey],m)});return true;}
  if(m.op==='clear'){await raw.set({[recentKey]:[]});return true;}
  if(m.revision!==p.revision)throw Error('Настройки изменились в другой вкладке. Откройте палитру заново.');const next={...old,...C.profile(m.value),revision:p.revision+1};await raw.set({[key]:next});return next;
 });
}};
