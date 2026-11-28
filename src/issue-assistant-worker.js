globalThis.JbpIssueAssistantWorker = (() => {
 const C=JbpIssueAssistant;
 async function handle(m,sender,base,tx){
  if(!base)throw Error('Сначала настройте адрес Jira.');
  const internal=sender.id===chrome.runtime.id&&sender.url?.split(/[?#]/)[0]===chrome.runtime.getURL('issue-library.html');
  if(internal&&!['accounts','list','delete'].includes(m.op))throw Error('Это действие доступно только в открытой задаче.');
  if(internal&&m.op==='accounts'){const all=await chrome.storage.local.get(null),prefix='jbpIssueAssistant:'+encodeURIComponent(base)+':';return {base,accounts:Object.keys(all).filter(k=>k.startsWith(prefix)).map(k=>decodeURIComponent(k.slice(prefix.length)))};}
  if(!base||!internal&&(sender.id!==chrome.runtime.id||!sender.tab?.id||sender.frameId!==0||!sender.url?.startsWith(base+'/') )||!m.account)throw Error('Недопустимая страница Jira.');
  const route=new URL(sender.url).pathname.slice(new URL(base).pathname.replace(/\/$/,'').length);
  if(!internal&&(route!=='/browse/'+m.key||!C.validKey(m.key)))throw Error('Откройте нужную задачу отдельной страницей.');
  const storageKey=C.key(base,m.account);
  const readState=async()=>((await chrome.storage.local.get(storageKey))[storageKey]||{items:[]});
  const edit=fn=>tx(async raw=>{const all=await chrome.storage.local.get([storageKey,'jbpReportsV1']);if(JbpConnection.from(all.jbpReportsV1).baseUrl!==base)throw Error('Подключение изменилось.');const state=all[storageKey]||{items:[]};const next=await fn(structuredClone(state));await raw.set({[storageKey]:next});return next;});
  const find=s=>{const r=s.items.find(x=>x.id===m.id&&x.key===m.key);if(!r)throw Error('Результат не найден.');return r;};
  const revise=r=>{if(r.revision!==m.revision)throw Error('Результат изменён. Перечитайте список.');};
  const request=async(path,body)=>{const r=await JbpNetwork.fetch(base+'/rest/api/2/'+path,{method:body?'POST':'GET',credentials:'include',redirect:'error',cache:'no-store',headers:{Accept:'application/json',...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(60000)});if(!r.ok){const e=Error('Jira: HTTP '+r.status);e.definite=[400,401,403,404,405,413,415,422,429].includes(r.status);throw e;}if(!r.headers.get('content-type')?.includes('application/json'))throw Error('Неожиданный ответ Jira.');return r.json();};
  const identity=async()=>{const me=await request('myself');if(![me.name,me.key,me.accountId].includes(m.account))throw Error('В Jira открыта другая учётная запись. Перезагрузите страницу.');};
  if(m.op==='library'){await chrome.tabs.create({url:chrome.runtime.getURL('issue-library.html')+'?account='+encodeURIComponent(m.account)});return true;}
  if(m.op==='list')return {base,items:(await readState()).items};
  if(m.op==='get')return (await readState()).items.filter(x=>x.key===m.key);
  if(m.op==='load'){await identity();const d=await request('issue/'+m.key+'?fields=summary,description,issuetype,project');if(d.key!==m.key)throw Error('Jira вернула другую задачу.');return C.snapshot({key:d.key,summary:d.fields?.summary,description:d.fields?.description||'',issueType:d.fields?.issuetype?.name||'',project:d.fields?.project?.key||'',source:'jira'});}
  if(m.op==='analyze'){
   if(!/^[a-zA-Z0-9-]{1,80}$/.test(m.id||''))throw Error('Недопустимый идентификатор.');
   const payload=C.payload(m.snapshot,m.mode,m.criteria);if(payload.issue.key!==m.key)throw Error('Задача изменилась.');
   await edit(s=>{if(s.items.some(x=>x.id===m.id))throw Error('Этот анализ уже запускался.');if(s.items.length>=20)throw Error('Лимит 20 результатов. Удалите ненужные результаты в общей библиотеке ИИ.');s.items.push({id:m.id,key:m.key,revision:1,state:'analyzing',text:'',payload,at:Date.now()});return s;});
   let result;
   try{result=await aiMessage({type:'aiAnalyze',scope:'issue',payload:JSON.stringify(payload),destination:m.destination,id:m.id},sender);}catch(e){await edit(s=>{const r=find(s);r.state='error';r.error=String(e.message).slice(0,1000);r.revision++;return s;});throw e;}
   const value={id:m.id,key:m.key,revision:2,state:'ready',text:C.text(result.text.slice(0,30000),30000),payload,at:Date.now(),truncated:result.truncated||result.text.length>30000};
   try{await edit(s=>{const current=find(s);if(current.state!=='analyzing'||current.revision!==1)throw Error('Результат изменён во время анализа.');Object.assign(current,value);return s;});return {record:value};}catch{return {record:value,unsaved:true};}
  }
  if(m.op==='save'){
   const value=C.text(m.text,30000);return (await edit(s=>{const r=find(s);revise(r);if(!['ready','failed'].includes(r.state))throw Error('Этот результат нельзя редактировать.');r.text=value;r.revision++;return s;})).items.find(x=>x.id===m.id);
  }
  if(m.op==='delete'){await edit(s=>{const r=find(s);revise(r);if(['pending','unknown'].includes(r.state)||r.state==='analyzing'&&Date.now()-r.at<180000)throw Error('Неопределённую публикацию нельзя удалять: сначала проверьте комментарии Jira.');s.items=s.items.filter(x=>x.id!==m.id);return s;});return true;}
  if(m.op==='resolve') {await edit(s=>{const r=find(s);revise(r);if(!['pending','unknown'].includes(r.state))throw Error('Нет неопределённой публикации.');if(r.state==='pending'&&Date.now()-(r.pendingAt||r.at)<180000)throw Error('Отправка ещё может выполняться. Подождите три минуты и проверьте комментарии Jira.');r.state='resolved';r.revision++;return s;});return true;}
  if(m.op!=='publish')throw Error('Неизвестная операция.');
  const initial=find(await readState());revise(initial);if(!['ready','failed'].includes(initial.state))throw Error('Публикация уже выполнялась или её результат неизвестен. Проверьте комментарии Jira.');
  const body=C.comment(m.text);await identity();
  // Claim durably before POST. Neither transport loss nor worker restart may retry a write.
  await edit(s=>{const r=find(s);revise(r);if(!['ready','failed'].includes(r.state))throw Error('Публикация уже выполнялась.');r.text=m.text;r.state='pending';r.pendingAt=Date.now();r.revision++;return s;});
  let response,error;
  try{response=await request('issue/'+m.key+'/comment',{body});if(!response?.id)throw Error('Ответ не содержит ID комментария.');}catch(e){error=e;}
  await edit(s=>{const r=find(s);r.state=error?(error.definite?'failed':'unknown'):'published';r.commentId=response?.id||null;r.error=error?(error.definite?error.message:'Результат публикации неизвестен. Проверьте комментарии Jira; повторная отправка заблокирована.') : '';r.revision++;return s;});
  return (await readState()).items.find(x=>x.id===m.id);
 }
 return {handle};
})();
