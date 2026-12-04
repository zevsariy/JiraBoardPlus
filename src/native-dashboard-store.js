globalThis.JbpNativeDashboardStore={
 async handle(message,sender,base,transaction){
  const C=JbpNativeDashboard;let url;try{url=new URL(sender.url);}catch{throw Error('Недопустимая страница.');}
  const dashboardPath=base?new URL(base).pathname.replace(/\/$/,'')+'/secure/Dashboard.jspa':'',homePath=dashboardPath.replace('Dashboard.jspa','MyJiraHome.jspa');
  if(sender.id!==chrome.runtime.id||sender.frameId!==0||!sender.tab?.id||!base||url.origin!==new URL(base).origin||![dashboardPath,homePath].includes(url.pathname))throw Error('Откройте дашборд настроенной Jira.');
  const verify=async()=>{const result=await chrome.scripting.executeScript({target:{tabId:sender.tab.id,frameIds:[0]},func:()=>({url:location.href,account:document.querySelector('meta[name="ajs-remote-user"]')?.content?.trim()||'',dashboard:document.querySelector('meta[name="ajs-dashboard-id"]')?.content?.trim()||''})});const observed=result[0]?.result;if(!observed||new URL(observed.url).origin!==url.origin||new URL(observed.url).pathname!==dashboardPath||observed.account!==message.account||C.dashboardId(observed.url,observed.dashboard)!==message.dashboard)throw Error('Пользователь или дашборд изменился. Перезагрузите страницу.');};
  const key=C.storageKey(base,message.account,message.dashboard);await verify();
  if(message.op==='get')return {key,profile:C.profile((await chrome.storage.local.get(key))[key])};
  if(message.op!=='set')throw Error('Неизвестная операция раскладки.');
  return transaction(async raw=>{await verify();const old=C.profile((await chrome.storage.local.get(key))[key]);if(message.revision!==old.revision)throw Error('Раскладка изменена в другой вкладке. Перечитайте сохранённое перед сохранением.');const next=C.profile({...C.profile(message.value),revision:old.revision+1});await raw.set({[key]:next});return {key,profile:next};});
 }
};
