(() => {
 'use strict';
 if(globalThis.__jbpIssueAssistant||!globalThis.JbpIssueAssistant||!location.pathname.match(/\/browse\/[A-Z][A-Z0-9_]*-\d+\/?$/))return;
 globalThis.__jbpIssueAssistant=true;
 const C=JbpIssueAssistant,owner=document.querySelector('meta[name="ajs-remote-user"]')?.content;if(!owner)return;
 const key=location.pathname.match(/\/browse\/([A-Z][A-Z0-9_]*-\d+)/)[1];
 const current=()=>{const keys=[...document.querySelectorAll('#issuekey-val,#key-val')];return document.querySelector('meta[name="ajs-remote-user"]')?.content===owner&&location.pathname.endsWith('/browse/'+key)&&keys.length>0&&keys.every(n=>n.textContent.trim()===key);};
 const node=(tag,text,parent)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;parent?.append(n);return n;};
 const button=(parent,text,fn)=>{const b=node('button',text,parent);b.type='button';b.onclick=fn;return b;};
 async function rpc(op,extra={}){if(!current())throw Error('Задача или пользователь изменились. Перезагрузите страницу.');const r=await chrome.runtime.sendMessage({type:'issueAssistant',op,account:owner,key,...extra});if(!current())throw Error('Задача или пользователь изменились. Перезагрузите страницу.');if(!r?.ok)throw Error(r?.error||'Служба недоступна.');return r.data;}
 async function message(type,extra={}){const r=await chrome.runtime.sendMessage({type,...extra});if(!r?.ok)throw Error(r?.error||'Служба недоступна.');return r.data;}
 function pageDescription(){
  const field=document.querySelector('#description-val'),content=field?.querySelector('.user-content-block')||field;
  if(!content)return '';
  // Jira renders its empty-field hint as the only italic child, outside real paragraphs.
  const hint=content.children.length===1?content.firstElementChild:null;
  if(hint?.tagName==='EM'&&hint.textContent.trim()==='Click to add description'&&content.textContent.trim()===hint.textContent.trim())return '';
  return content.innerText;
 }
 function snapshot(){if(!current())throw Error('Дождитесь загрузки задачи.');return C.snapshot({key,project:key.replace(/-\d+$/,''),issueType:document.querySelector('#type-val')?.textContent.trim()||'',summary:document.querySelector('#summary-val')?.textContent.trim()||'',description:pageDescription(),source:'page'});}
 let opened=false;
 async function open(mode){if(opened)return;opened=true;let opener=document.activeElement;while(opener?.shadowRoot?.activeElement)opener=opener.shadowRoot.activeElement;globalThis.JbpCompactPanel?.dismiss();
  const host=node('div',undefined,document.body);host.dataset.jbpIssueAssistantDialog='';const root=host.attachShadow({mode:'open'});
  node('style','dialog{box-sizing:border-box;font:14px/1.5 system-ui;width:760px;max-width:calc(100vw - 40px);max-height:85vh;overflow:auto;padding:20px;border:1px solid #8590a2;border-radius:8px;background:#fff;color:#172b4d}label{display:block;margin:10px 0}textarea,input,select{box-sizing:border-box;width:100%;font:inherit}textarea{min-height:100px}button{max-width:100%;white-space:normal;font:inherit;padding:7px;margin:4px}pre{white-space:pre-wrap;overflow-wrap:anywhere}button:focus-visible{outline:2px solid #388bff}',root);
  globalThis.JbpUI?.mount(root,true);
  const box=node('dialog',undefined,root);box.setAttribute('aria-label','ИИ-помощник задачи');let busy=false,cancelRequested=false,activeId,record,unsaved=false,config,snap,verified,verifiedPage,ackStamp;
  const close=()=>{if(busy){status.textContent='Дождитесь завершения операции или отмените анализ.';return;}opened=false;for(const t of ['keydown','keypress','keyup'])removeEventListener(t,shield,true);box.close();host.remove();if(opener?.isConnected&&opener.getClientRects().length)opener.focus();else globalThis.JbpCompactPanel?.focus();};
  const shield=e=>{if(e.composedPath().includes(host)){e.stopImmediatePropagation();if(e.type==='keydown'&&e.key==='Escape'&&!e.isComposing){e.preventDefault();close();}}};for(const t of ['keydown','keypress','keyup'])addEventListener(t,shield,true);
  box.addEventListener('cancel',e=>{e.preventDefault();close();});const header=node('header',undefined,box);header.className='assistant-header';button(header,'Закрыть',close);node('h2','Анализ ИИ · '+key,header);
  node('style','dialog .assistant-header{position:sticky;top:-20px;z-index:2;background:var(--ui-surface,#fff);color:var(--ui-text,#172b4d);padding:10px 0;border-bottom:1px solid var(--ui-line,#b3bac5)}dialog .assistant-header>button{float:right;margin-left:8px}dialog .assistant-header h2{font-size:17px;margin:5px 0;min-height:32px}dialog .assistant-header:after{content:"";display:block;clear:both}',root);

  button(box,'Общая библиотека результатов ИИ',()=>act(()=>rpc('library')));const status=node('p','',box);status.setAttribute('role','status');
  const input=(label,value='',tag='textarea')=>{const l=node('label',label,box),n=node(tag,undefined,l);n.setAttribute('aria-label',label);n.value=value;return n;};
  const modePick=input('Действие','','select');for(const [v,t] of [['review','Проверить описание'],['rewrite','Предложить описание']])node('option',t,modePick).value=v;modePick.value=mode;
  const destination=node('p','',box);node('p','Будут отправлены только показанные ниже ключ, проект, тип, заголовок, описание и критерии. Комментарии и вложения не собираются. Текст страницы может быть неполным. Для чтения полной версии используйте отдельную кнопку. Исходное описание задачи не изменяется.',box);
  const preview=node('pre','',box),templates=input('Критерии из личного шаблона','','select');node('option','По типу задачи',templates).value='';
  const rules=input('Критерии проверки'),consent=input('Я проверил данные и разрешаю отправить их указанному серверу','','input');consent.type='checkbox';consent.style.width='auto';
  const load=button(box,'Прочитать полное описание из Jira',()=>act(async()=>{snap=await rpc('load');verified=snap;verifiedPage=JSON.stringify(snapshot());showSnapshot();status.textContent='Поля прочитаны вручную. Проверьте данные перед отправкой.';}));
  async function analyze(){cancelRequested=false;activeId=crypto.randomUUID();renderRecord();cancel.focus();const r=await rpc('analyze',{id:activeId,mode:modePick.value,snapshot:snap,criteria:rules.value,destination:{endpoint:config.endpoint,model:config.model}});changedAck.checked=false;record=r.record;unsaved=!!r.unsaved;answer.value=record.text;renderRecord();await history();status.textContent=unsaved?'Ответ не сохранён: скопируйте текст. Публикация заблокирована.':record.truncated?'Ответ ограничен по длине. Проверьте и дополните его.':'Ответ сохранён локально. Проверьте текст перед публикацией.';}
  const run=button(box,'Отправить в ИИ',()=>act(async()=>{if(!consent.checked)throw Error('Проверьте данные и разрешите отправку.');await analyze();}));
  const cancel=button(box,'Отменить анализ',()=>{if(busy&&activeId){cancelRequested=true;message('aiCancel',{id:activeId}).catch(e=>status.textContent=e.message);}});
  node('h3','Сохранённые результаты этой задачи',box);const pick=input('Сохранённый результат','','select');let records=[];
  const evidence=node('details',undefined,box);node('summary','Контекст выбранного результата',evidence);const evidenceText=node('pre','',evidence);const answer=input('Текст комментария');node('p',C.marker,box);node('p','Пометка об ИИ будет добавлена автоматически. Комментарий будет виден всем, кому доступно обычное обсуждение задачи.',box);
  const freshness=node('p','',box);freshness.setAttribute('role','status');
  const changedAck=input('Я проверил изменения описания и хочу использовать этот результат','','input');changedAck.type='checkbox';changedAck.style.width='auto';
  const comparison=node('details',undefined,box);node('summary','Сравнение исходного и предложенного описания',comparison);const beforeText=node('pre','',comparison),afterText=node('pre','',comparison),diffText=node('pre','',comparison);diffText.setAttribute('aria-label','Различия описаний');
  function currentFreshness(){if(!document.querySelector('#description-val'))return C.freshness(record?.payload?.issue,null);let page;try{page=snapshot();}catch{return C.freshness(record?.payload?.issue,null);}return C.freshness(record?.payload?.issue,record?.payload?.issue?.source==='jira'?(verifiedPage===JSON.stringify(page)?verified:null):page);}
  const stamp=()=>{try{return JSON.stringify([record?.id,record?.revision,snapshot(),verified]);}catch{return '';}};
  changedAck.onchange=()=>{ackStamp=changedAck.checked?stamp():null;};
  const acknowledged=()=>changedAck.checked&&ackStamp===stamp();
  function compare(){const original=record?.payload?.issue?.description;if(!record){beforeText.textContent=afterText.textContent=diffText.textContent='';return;}beforeText.textContent='Исходное описание:\n'+(original??'Контекст не включён в архив.');if((record.payload?.task||record.task)!=='rewrite'){afterText.textContent='Этот ответ является проверкой, а не готовым описанием.';diffText.textContent='';return;}const proposed=answer.value.trim()?C.comment(answer.value):'';afterText.textContent='Предложение (с обязательной пометкой об ИИ):\n'+proposed;const delta=C.diff(original||'',proposed);diffText.textContent=delta.rows.map(r=>({same:'  ',remove:'− ',add:'+ '}[r.kind])+r.text).join('\n')+(delta.limited?'\nПоказаны первые 2000 строк различий. Полные тексты приведены выше.':'');}
  const compareButton=button(box,'Сравнить с описанием страницы',()=>{changedAck.checked=false;compare();freshness.textContent=currentFreshness().text;comparison.open=true;const heading=comparison.querySelector('summary');heading.style.scrollMarginTop='110px';heading.focus({preventScroll:true});heading.scrollIntoView({block:'start'});});
  answer.addEventListener('input',()=>{changedAck.checked=false;compare();});
  const transfer=button(box,'Перенести предложение в открытый редактор',()=>act(async()=>{
   if(!record||unsaved||(record.payload?.task||record.task)!=='rewrite')throw Error('Выберите сохранённое предложение описания.');
   if(currentFreshness().state==='changed'&&!acknowledged())throw Error('Описание изменилось. Проверьте различия и подтвердите использование результата.');
   const usable=el=>el?.isConnected&&!el.disabled&&!el.readOnly&&el.getAttribute('data-rich-editor-active')!=='true'&&el.getClientRects().length>0&&getComputedStyle(el).visibility!=='hidden'&&!el.closest('[aria-hidden="true"],#create-issue-dialog,#create-issue-form');
   const fields=[...document.querySelectorAll('textarea[name="description"],textarea#description')].filter(usable);if(fields.length!==1)throw Error('Откройте единственный текстовый редактор описания этой задачи. Визуальный и скрытый редакторы не поддерживаются.');
   const field=fields[0],form=field.closest('form'),formKey=form?.querySelector('[name="key"]')?.value;if(formKey&&formKey!==key)throw Error('Редактор относится к другой задаче.');
   const before=field.value,value=C.comment(answer.value),id=record.id,revision=record.revision;
   const verify=async()=>{const saved=(await rpc('get')).find(r=>r.id===id);if(!saved||saved.revision!==revision)throw Error('Результат изменён. Перечитайте список.');if(!current()||!usable(field)||field.value!==before||(field.closest('form')?.querySelector('[name="key"]')?.value||key)!==key)throw Error('Редактор изменился. Повторите предпросмотр.');};
   await verify();await message('composer',{op:'draftPut',account:owner,id:crypto.randomUUID(),revision:0,context:key,field:'description',original:before,text:before});
   await verify();await message('composer',{op:'draftPut',account:owner,id:crypto.randomUUID(),revision:0,context:key,field:'description',original:before,text:value});await verify();
   field.value=value;field.dispatchEvent(new Event('input',{bubbles:true}));field.dispatchEvent(new Event('change',{bubbles:true}));status.textContent='Предложение перенесено в редактор. Прежний текст и новая версия сохранены в черновиках. Сохраните задачу штатной кнопкой Jira.';
  }));
  const save=button(box,'Сохранить правки локально',()=>act(async()=>{record=await rpc('save',{id:record.id,revision:record.revision,text:answer.value});await history();renderRecord();status.textContent='Правки сохранены локально.';}));
  async function publishRecord(){if(currentFreshness().state==='changed'&&!acknowledged())throw Error('Описание изменилось. Проверьте различия и подтвердите использование результата.');record=await rpc('publish',{id:record.id,revision:record.revision,text:answer.value});await history();renderRecord();status.textContent=record.state==='published'?'Комментарий опубликован.':record.error;}
  const publish=button(box,'Опубликовать комментарий от моего имени',()=>act(publishRecord));
  const resolve=button(box,'Я проверил комментарии Jira — закрыть неопределённую отправку',()=>act(async()=>{await rpc('resolve',{id:record.id,revision:record.revision});await history();record=records.find(x=>x.id===record.id);renderRecord();status.textContent='Отправка закрыта без повторной публикации.';}));
  const remove=button(box,'Удалить выбранный результат',()=>act(async()=>{await rpc('delete',{id:record.id,revision:record.revision});record=null;answer.value='';await history();renderRecord();}));
  const refresh=button(box,'Перечитать локальные результаты',()=>act(async()=>{await history();record=records.find(x=>x.id===record?.id)||null;unsaved=false;answer.value=record?.text||'';renderRecord();status.textContent='Локальные результаты перечитаны.';}));
  function showSnapshot(){preview.textContent=JSON.stringify(snap,null,2);consent.checked=false;}
  function renderRecord(){renderSimple();if(changedAck.checked&&!acknowledged())changedAck.checked=false;freshness.textContent=record?currentFreshness().text:'';compare();compareButton.disabled=busy||!record;transfer.disabled=busy||!record||unsaved||(record.payload?.task||record.task)!=='rewrite';changedAck.disabled=busy;evidenceText.textContent=record?.payload?JSON.stringify(record.payload,null,2):'';const editable=!!record&&!unsaved&&['ready','failed'].includes(record.state);answer.readOnly=busy||!editable&&!unsaved;save.disabled=publish.disabled=busy||!editable;remove.disabled=busy||!record||unsaved||['pending','unknown'].includes(record.state);resolve.hidden=!record||!['pending','unknown'].includes(record.state);resolve.disabled=busy;run.disabled=busy||!config?.enabled||!snap;load.disabled=busy;pick.disabled=busy;refresh.disabled=busy;cancel.disabled=!busy||!activeId;modePick.disabled=templates.disabled=rules.disabled=consent.disabled=busy;}
  async function history(){records=await rpc('get');pick.replaceChildren();node('option','Выберите результат',pick).value='';for(const r of records)node('option',new Date(r.at).toLocaleString()+' · '+(C.states[r.state]||r.state)+(r.restoredState?' · прежнее: '+C.states[r.restoredState]:''),pick).value=r.id;pick.value=record?.id||'';}
  pick.onchange=()=>{changedAck.checked=false;record=records.find(r=>r.id===pick.value);unsaved=false;answer.value=record?.text||'';status.textContent=record?.error||record?.payload?.issue?.scope||'';renderRecord();};
  async function act(fn){if(busy)return;busy=true;renderRecord();status.textContent='Выполняется…';try{await fn();}catch(e){status.textContent=e.message;if(record)advanced.open=true;}finally{
    busy=false;activeId=null;renderRecord();
    if(box.open&&!root.activeElement)(record?answer:quick).focus();
   }}
  const existing=[...box.children];
  const intro=node('p','',box);const fastLabel=node('label','Сразу опубликовать результат комментарием',box),fast=node('input',undefined,fastLabel);fast.type='checkbox';fast.checked=false;fast.style.width='auto';fastLabel.prepend(fast);
  const quick=button(box,'Анализировать и добавить комментарий',()=>act(async()=>{
   if(!config?.enabled)throw Error('Сначала настройте подключение ИИ.');
   status.textContent='ИИ проверяет описание…';
   await analyze();activeId=null;renderRecord();if(!fast.checked){status.textContent='Ответ сохранён локально. Проверьте текст перед публикацией.';return;}
   if(cancelRequested)throw Error('Публикация отменена. Полученный ответ сохранён локально.');
   if(unsaved||record.truncated)throw Error(unsaved?'Ответ не сохранён. Публикация остановлена; скопируйте текст.':'Ответ обрезан моделью. Публикация остановлена: проверьте текст.');
   if(currentFreshness().state!=='same')throw Error('Контекст изменился или его актуальность неизвестна. Ответ сохранён; проверьте его перед публикацией.');
   status.textContent='Добавляем комментарий в Jira…';
   await publishRecord();if(record.state!=='published')advanced.open=true;
  }));quick.className='primary';
  const commentLink=node('a','Открыть комментарий в Jira',box);commentLink.hidden=true;
  const result=node('section',undefined,box);result.setAttribute('aria-label','Результат ИИ');
  const marker=answer.parentElement.nextElementSibling,markerHint=marker.nextElementSibling;
  result.append(answer.parentElement,marker,markerHint);
  const advanced=node('details',undefined,box);node('summary','Данные, настройки анализа и история',advanced);
  for(const el of existing)if(![header,status,modePick.parentElement,destination,answer.parentElement,marker,markerHint,cancel].includes(el))advanced.append(el);
  box.append(modePick.parentElement,destination,intro,quick,cancel,status,commentLink,result,advanced);advanced.prepend(fastLabel);result.append(save,publish);publish.className='primary';
  const newAnalysis=button(result,'Новый анализ',()=>{
    if(busy)return;
    if((unsaved||(!answer.readOnly && answer.value!==record?.text)) &&
       !window.confirm('В ответе есть несохранённый текст. Начать новый анализ и потерять этот текст?'))return;
    fast.checked=false;
    snap=snapshot();verified=verifiedPage=undefined;showSnapshot();record=null;answer.value='';unsaved=false;changedAck.checked=false;consent.checked=false;advanced.open=false;status.textContent='Выберите действие и запустите анализ.';renderRecord();quick.focus();});
  node('style','dialog{width:640px}dialog>p{margin:12px 0}dialog>details{border-top:1px solid var(--ui-line,#dfe1e6);margin-top:16px;padding-top:8px}dialog>section textarea{min-height:220px;resize:vertical}dialog>section[hidden],dialog button[hidden],dialog a[hidden]{display:none}dialog>button.primary{margin-left:0}dialog>details pre{max-height:240px;overflow:auto}dialog>section p{font-size:12px}dialog>p[role=status]{color:var(--ui-text,#172b4d)}',root);
  function renderSimple(){
   newAnalysis.disabled=busy;const rewrite=modePick.value==='rewrite';
   intro.textContent=(rewrite?'ИИ предложит новое описание':'ИИ укажет, что улучшить в описании')+(fast.checked?'. Данные будут отправлены модели, а ответ опубликован комментарием с пометкой об ИИ.':'. Данные будут отправлены модели. Сначала вы увидите результат; публикация — отдельной кнопкой.');
   quick.textContent=fast.checked?(rewrite?'Предложить описание и добавить комментарий':'Анализировать и добавить комментарий'):(rewrite?'Предложить описание':'Анализировать описание');fast.disabled=busy;
   quick.disabled=busy||!config?.enabled||!snap;quick.hidden=!!record;cancel.hidden=!busy||!activeId;
   if(record){if(modePick.parentElement.parentElement!==advanced)advanced.append(modePick.parentElement);}else if(modePick.parentElement.parentElement!==box)box.insertBefore(modePick.parentElement,destination);destination.hidden=!!record;intro.hidden=!!record;
   save.hidden=publish.hidden=markerHint.hidden=record?.state==='published';result.hidden=!record;commentLink.hidden=record?.state!=='published'||!record.commentId;
   if(!commentLink.hidden)commentLink.href=location.pathname+'?focusedCommentId='+encodeURIComponent(record.commentId)+'#comment-'+encodeURIComponent(record.commentId);
   changedAck.parentElement.hidden=!record||currentFreshness().state!=='changed';
  }
  fast.onchange=renderSimple;if(globalThis.JbpJiraUI)JbpJiraUI.dialog(box).show();else{box.showModal();}renderRecord();await act(async()=>{config=await message('aiGet');destination.textContent=config.enabled?'Модель: '+config.model+' · '+new URL(config.endpoint).host:'Включите ИИ и настройте модель в настройках расширения.';if(config.enabled)node('p','Адрес сервера: '+config.endpoint,advanced);snap=snapshot();showSnapshot();rules.value=C.criteria(snap.issueType);const data=await message('composer',{op:'get',account:owner});const matching=data.templates.filter(t=>JbpComposer.matches(t,{project:[snap.project,document.querySelector('meta[name="ajs-project-id"]')?.content].filter(Boolean),issueType:[snap.issueType,document.querySelector('#type-val')?.dataset.id].filter(Boolean)})&&t.criteria);for(const t of matching)node('option',t.name,templates).value=t.id;templates.onchange=()=>{rules.value=matching.find(t=>t.id===templates.value)?.criteria||C.criteria(snap.issueType);consent.checked=false;};rules.oninput=()=>{consent.checked=false;};modePick.onchange=()=>{consent.checked=false;renderSimple();};await history();status.textContent='Готово к анализу.';});
 }
 const host=node('div');host.dataset.jbpIssueAssistant='';const root=host.attachShadow({mode:'open'});node('style','button{font:13px system-ui;margin:4px;padding:6px}',root);button(root,'Анализ ИИ',()=>open('review'));globalThis.JbpCompactPanel?.registerToolbar(host);
 let queued=false;function mount(){queued=false;if(!current()){host.remove();return;}const anchor=document.querySelector('#description-val');if(anchor&&!host.isConnected)anchor.insertAdjacentElement('afterend',host);}
 new MutationObserver(records=>{if(!queued&&records.some(r=>r.target.matches?.('#issuekey-val,#key-val')||[...r.addedNodes,...r.removedNodes].some(n=>n.nodeType===1&&(n.id==='description-val'||n.id==='issuekey-val'||n.id==='key-val'||n.querySelector?.('#description-val,#issuekey-val,#key-val'))))){queued=true;requestAnimationFrame(mount);}}).observe(document.body,{childList:true,subtree:true});addEventListener('focus',mount);mount();
})();
