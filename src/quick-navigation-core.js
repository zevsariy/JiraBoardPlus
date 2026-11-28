globalThis.JbpQuickNavigation = (() => {
 const modules={'issue-library':'Библиотека результатов ИИ',control:'Контроль команды',metrics:'Метрики',roadmap:'Роадмэп',report:'JQL-отчёты',tools:'Подготовка к refinement',diagnostics:'Диагностика Jira',settings:'Настройки',help:'Справка',onboarding:'Первоначальная настройка',attention:'Личная очередь','personal-workspace':'Архив личного пространства',restore:'Восстановление настроек'};
 const shortcuts=['','Alt+Shift+J','Alt+Shift+K','Control+Alt+J','Meta+Shift+J'];
 const empty=()=>({version:1,revision:0,history:false,restorePosition:true,shortcut:''});
 function profile(v=empty()){if(!v||v.version!==1||!Number.isSafeInteger(v.revision)||v.revision<0||typeof v.history!=='boolean'||typeof v.restorePosition!=='boolean'||!shortcuts.includes(v.shortcut))throw Error('Некорректные настройки навигации.');return {version:1,revision:v.revision,history:v.history,restorePosition:v.restorePosition,shortcut:v.shortcut};}
 function key(base,account){if(typeof account!=='string'||!account.trim()||account.length>200)throw Error('Пользователь Jira не определён.');return 'jbpQuickNavigation:'+encodeURIComponent(base)+':'+encodeURIComponent(account);}
 const issue=k=>typeof k==='string'&&/^[A-Z][A-Z0-9_]*-\d+$/.test(k)&&k.length<=80;
 function recent(old,m,now=Date.now()){if(!issue(m.key)||typeof m.title!=='string'||m.title.length>2000)throw Error('Некорректная задача.');return [{key:m.key,title:m.title,at:now},...(old||[]).filter(x=>x.key!==m.key)].slice(0,50);}
 function search(query,data){const q=String(query).trim().toLocaleLowerCase(),rows=[],byKey=new Map();for(const [source,values]of [['На доске',data.cards],['В кэше',data.cache],['В очереди',data.queue],['Недавно',data.recents]])for(const x of values||[]){if(!issue(x.key))continue;let r=byKey.get(x.key);if(!r){r={type:'issue',key:x.key,title:String(x.title||x.summary||''),sources:[]};byKey.set(x.key,r);rows.push(r);}if(!r.title)r.title=String(x.title||x.summary||'');if(!r.sources.includes(source))r.sources.push(source);}
  for(const [id,title]of Object.entries(modules))rows.push({type:'module',id,title,sources:['Раздел JBP']});
  for(const v of data.views||[])rows.push({type:'view',id:v.id,title:v.name,sources:['Личное представление']});
  const exact=String(query).trim().toUpperCase();if(issue(exact)&&!byKey.has(exact))rows.unshift({type:'issue',key:exact,title:'Открыть по ключу — наличие не проверено',sources:['Прямой переход']});
  return rows.filter(r=>!q||[r.key,r.title,...r.sources].join(' ').toLocaleLowerCase().includes(q)).sort((a,b)=>(b.key===exact?1:0)-(a.key===exact?1:0)).slice(0,50);
 }
 function matchesShortcut(e,value){if(!value||e.isComposing||e.repeat||e.defaultPrevented)return false;const parts=value.split('+'),letter=parts.pop();return e.code==='Key'+letter&&!!e.altKey===parts.includes('Alt')&&!!e.ctrlKey===parts.includes('Control')&&!!e.shiftKey===parts.includes('Shift')&&!!e.metaKey===parts.includes('Meta');}
 return {modules,shortcuts,empty,profile,key,issue,recent,search,matchesShortcut};
})();
