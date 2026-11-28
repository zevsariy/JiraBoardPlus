globalThis.JbpIssueAssistant = (() => {
 const marker='🤖 Подготовлено с использованием ИИ и опубликовано пользователем. Результат может содержать неточности.';
 const validKey=k=>typeof k==='string'&&/^[A-Z][A-Z0-9_]*-\d+$/.test(k)&&k.length<=80;
 const text=(v,n)=>{if(typeof v!=='string'||v.length>n)throw Error('Недопустимый текст или размер данных.');return v;};
 function snapshot(s){if(!s||!validKey(s.key)||!['page','jira'].includes(s.source))throw Error('Откройте задачу Jira.');return {key:s.key,project:text(s.project||'',100),issueType:text(s.issueType||'',100),summary:text(s.summary,1000),description:text(s.description,100000),source:s.source,scope:s.source==='page'?'Текст открытой страницы; полнота не гарантирована.':'Поля задачи прочитаны вручную из Jira.'};}
 function criteria(type){if(/bug|ошиб|дефект/i.test(type))return 'Шаги воспроизведения, ожидаемое и фактическое поведение, окружение, влияние, проверка исправления.';if(/epic|эпик/i.test(type))return 'Цель и ожидаемый результат, границы, зависимости, условия завершения.';return 'Цель, объём работы, ограничения, критерии приёмки, проверяемость результата, открытые вопросы.';}
 function payload(s,mode,rules){if(!['review','rewrite'].includes(mode))throw Error('Неизвестный режим.');return {mode:'issue',task:mode,issue:snapshot(s),criteria:text(rules,10000)};}
 function comment(value){const v=text(value,30000).trim();if(!v)throw Error('Комментарий пуст.');return v+'\n\n'+marker;}
 const key=(base,account)=>'jbpIssueAssistant:'+encodeURIComponent(base)+':'+encodeURIComponent(text(account,200));
 const states={ready:'Готов',failed:'Ошибка отправки',published:'Опубликован',analyzing:'Анализ не завершён',error:'Ошибка анализа',pending:'Отправка не подтверждена',unknown:'Результат отправки неизвестен',resolved:'Отправка закрыта',restored:'Восстановлен — публикация заблокирована'};
 function record(v){
  if(!v||!validKey(v.key)||!Object.hasOwn(states,v.state)||! /^[a-zA-Z0-9-]{1,80}$/.test(v.id||''))throw Error('Некорректный результат ИИ.');
  const number=n=>{if(!Number.isSafeInteger(n)||n<0||n>8640000000000000)throw Error('Некорректная дата или ревизия.');return n;};
  const out={id:v.id,key:v.key,revision:number(v.revision),at:number(v.at),state:v.state,text:text(v.text,30000)};
  if(v.payload){out.payload=payload(v.payload.issue,v.payload.task,v.payload.criteria);if(out.payload.issue.key!==v.key)throw Error('Ключ контекста отличается от задачи.');out.task=out.payload.task;}
  else {if(v.sourceOmitted!==true||!['review','rewrite'].includes(v.task))throw Error('Не указан исходный контекст.');out.payload=null;out.sourceOmitted=true;out.task=v.task;}
  if(v.truncated!==undefined){if(typeof v.truncated!=='boolean')throw Error('Некорректный признак усечения.');out.truncated=v.truncated;}
  for(const k of ['error','commentId'])if(v[k]!=null)out[k]=text(v[k],k==='error'?2000:100);
  if(v.pendingAt!=null)out.pendingAt=number(v.pendingAt);
  if(v.restoredState!==undefined){if(!Object.hasOwn(states,v.restoredState)||v.restoredState==='restored')throw Error('Некорректное состояние архива.');out.restoredState=v.restoredState;}
  if(out.state==='restored'&&!out.restoredState)throw Error('Не указано прежнее состояние.');
  return out;
 }
 function restored(v,before){const out={...v,state:'restored',restoredState:v.restoredState||v.state};if(before&&['published','resolved'].includes(before.restoredState||before.state)){out.restoredState=before.restoredState||before.state;if(before.commentId)out.commentId=before.commentId;}return out;}
 function freshness(original,current){if(!original||!current||original.key!==current.key||original.source!==current.source)return {state:'unknown',text:'Актуальность неизвестна: нет сопоставимого снимка. Проверка сервера выполняется только по кнопке.'};const changed=['summary','description','issueType','project'].some(k=>original[k]!==current[k]);return {state:changed?'changed':'same',text:changed?'Описание или контекст изменились после анализа. Проверьте результат перед использованием.':current.source==='page'?'Совпадает с текстом страницы. Актуальность на сервере не проверена.':'Совпадает с последним ручным чтением Jira; дальнейшие изменения не отслеживаются.'};}
 function diff(before,after){
  const a=String(before).replace(/\r\n/g,'\n').split('\n'),b=String(after).replace(/\r\n/g,'\n').split('\n');let start=0,end=0;while(start<a.length&&start<b.length&&a[start]===b[start])start++;while(end<a.length-start&&end<b.length-start&&a[a.length-end-1]===b[b.length-end-1])end++;
  const left=a.slice(start,a.length-end),right=b.slice(start,b.length-end),rows=a.slice(0,start).map(text=>({kind:'same',text}));
  if((left.length+1)*(right.length+1)<=250000&&left.length+right.length<=10000){const dp=Array.from({length:left.length+1},()=>new Uint32Array(right.length+1));for(let i=left.length-1;i>=0;i--)for(let j=right.length-1;j>=0;j--)dp[i][j]=left[i]===right[j]?dp[i+1][j+1]+1:Math.max(dp[i+1][j],dp[i][j+1]);let i=0,j=0;while(i<left.length||j<right.length){if(i<left.length&&j<right.length&&left[i]===right[j]){rows.push({kind:'same',text:left[i++]});j++;}else if(i<left.length&&(j===right.length||dp[i+1][j]>=dp[i][j+1]))rows.push({kind:'remove',text:left[i++]});else rows.push({kind:'add',text:right[j++]});}}
  else {for(const text of left)rows.push({kind:'remove',text});for(const text of right)rows.push({kind:'add',text});}
  for(const text of a.slice(a.length-end))rows.push({kind:'same',text});return {rows:rows.slice(0,2000),limited:rows.length>2000};
 }
 return {marker,validKey,text,snapshot,criteria,payload,comment,key,states,record,restored,freshness,diff};
})();
