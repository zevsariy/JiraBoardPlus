globalThis.JbpIssueAssistant = (() => {
 const marker='🤖 Подготовлено с использованием ИИ и опубликовано пользователем. Результат может содержать неточности.';
 const validKey=k=>typeof k==='string'&&/^[A-Z][A-Z0-9_]*-\d+$/.test(k)&&k.length<=80;
 const text=(v,n)=>{if(typeof v!=='string'||v.length>n)throw Error('Недопустимый текст или размер данных.');return v;};
 function snapshot(s){if(!s||!validKey(s.key)||!['page','jira'].includes(s.source))throw Error('Откройте задачу Jira.');return {key:s.key,project:text(s.project||'',100),issueType:text(s.issueType||'',100),summary:text(s.summary,1000),description:text(s.description,100000),source:s.source,scope:s.source==='page'?'Текст открытой страницы; полнота не гарантирована.':'Поля задачи прочитаны вручную из Jira.'};}
 function criteria(type){if(/bug|ошиб|дефект/i.test(type))return 'Шаги воспроизведения, ожидаемое и фактическое поведение, окружение, влияние, проверка исправления.';if(/epic|эпик/i.test(type))return 'Цель и ожидаемый результат, границы, зависимости, условия завершения.';return 'Цель, объём работы, ограничения, критерии приёмки, проверяемость результата, открытые вопросы.';}
 function payload(s,mode,rules){if(!['review','rewrite'].includes(mode))throw Error('Неизвестный режим.');return {mode:'issue',task:mode,issue:snapshot(s),criteria:text(rules,10000)};}
 function comment(value){const v=text(value,30000).trim();if(!v)throw Error('Комментарий пуст.');return v+'\n\n'+marker;}
 const key=(base,account)=>'jbpIssueAssistant:'+encodeURIComponent(base)+':'+encodeURIComponent(text(account,200));
 return {marker,validKey,text,snapshot,criteria,payload,comment,key};
})();
