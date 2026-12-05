(() => {
 'use strict';
 if(location.protocol!=='https:'||globalThis.__jbpComposer)return;
 globalThis.__jbpComposer=true;
 const account=()=>document.querySelector('meta[name="ajs-remote-user"]')?.content||'';
 const owner=account();if(!owner)return;
 const states=new WeakMap(),controls=new WeakMap(),attached=new Map(),editorResize=new ResizeObserver(entries=>{for(const {target}of entries){const h=controls.get(target);if(h)h.hidden=!usable(target);}}),selector='textarea[name="comment"],textarea#comment,textarea[name="description"],textarea#description,input[name="summary"]';
 const uuid=()=>crypto.randomUUID();
 async function rpc(m){if(account()!==owner)throw Error('Пользователь изменился. Перезагрузите страницу.');const r=await chrome.runtime.sendMessage({type:'composer',account:owner,...m});if(account()!==owner)throw Error('Пользователь изменился. Перезагрузите страницу.');if(!r?.ok)throw Error(r?.error||'Не удалось сохранить локально.');return r.data;}
 function context(el){
  const form=el.closest('form');
  if(form?.matches('#create-issue-form')||el.closest('#create-issue-dialog')||/\/CreateIssue[^/]*$/.test(location.pathname))return 'Новая задача / '+(form?.querySelector('[name="pid"]')?.value||'?')+' / '+(form?.querySelector('[name="issuetype"]')?.value||'?');
  const key=form?.querySelector('[name="key"]')?.value||new URL(location.href).searchParams.get('selectedIssue')||document.querySelector('#issuekey-val')?.textContent?.trim()||location.pathname.match(/\/browse\/([A-Z][A-Z0-9_]*-\d+)/)?.[1];
  return /^[A-Z][A-Z0-9_]*-\d+$/.test(key||'')?key:'Редактор / '+location.pathname;
 }
 const field=el=>['comment','description','summary'].includes(el.name)?el.name:el.id;
 const usable=el=>el?.isConnected&&!el.disabled&&!el.readOnly&&el.getAttribute('data-rich-editor-active')!=='true'&&el.getClientRects().length>0&&getComputedStyle(el).visibility!=='hidden'&&!el.closest('[aria-hidden="true"]');
 function node(tag,text,parent){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;parent?.append(n);return n;}
 function button(parent,label,fn){const b=node('button',label,parent);b.type='button';b.onclick=fn;return b;}
 function state(el){let s=states.get(el);const c=context(el);if(!s||s.context!==c){s={id:uuid(),revision:0,context:c,original:el.value,text:el.value,chain:Promise.resolve()};states.set(el,s);}return s;}
 function save(el,status){const s=state(el);if(!el.value.trim()){status.textContent='Поле пустое. Последняя сохранённая копия оставлена для восстановления.';return s.chain;}s.text=el.value;status.textContent='Сохраняю локально…';
  s.chain=s.chain.catch(()=>{}).then(async()=>{
   const value=s.text;if(value===s.saved){status.textContent='Сохранено локально';return;}
   try{const data=await rpc({op:'draftPut',id:s.id,revision:s.revision,context:s.context,field:field(el),original:s.original,text:value});s.revision=data.drafts.find(x=>x.id===s.id).revision;s.saved=value;status.textContent=value===s.text?'Сохранено локально':'Сохраняю локально…';}
   catch(e){status.textContent='Не сохранено: '+e.message;throw e;}
  });s.chain.catch(()=>{});return s.chain;
 }
 function attach(el){if(account()!==owner)return;const previous=controls.get(el);if(previous)previous.hidden=!usable(el);if(!usable(el))return;if(previous){if(!previous.isConnected){(el.closest('label')||el).insertAdjacentElement('afterend',previous);attached.set(el,previous);editorResize.observe(el);previous.hidden=!usable(el);}return;}state(el);
  const host=node('span');host.dataset.jbpComposerEditor=field(el);const root=host.attachShadow({mode:'open'});node('style',':host{display:block;clear:both;max-width:100%;margin:3px 0;box-sizing:border-box}:host([hidden]){display:none!important}button{font:12px system-ui;margin:4px;padding:4px 8px}span{font:12px system-ui;overflow-wrap:anywhere}details{display:inline-block;vertical-align:middle;margin-right:6px}summary{display:inline-block;font:700 10px/1.4 system-ui;padding:4px 6px;border:1px solid #8590a2;border-radius:6px;color:var(--ui-text,#172b4d);background:var(--ui-surface,#fff);cursor:pointer}summary:focus-visible{outline:2px solid #0052cc}details[open]{display:block}details[open]>div{display:flex;flex-wrap:wrap;gap:4px}button[hidden]{display:none!important}',root);
  const details=node('details',undefined,root),toggle=node('summary','JBP',details);toggle.setAttribute('aria-label','JBP — инструменты поля '+field(el));const actions=node('div',undefined,details);
  const status=node('span','',root);status.setAttribute('role','status');
  if(field(el)==='summary'&&context(el).startsWith('Новая задача /'))button(root,'Шаблоны задач',()=>library(el,{inline:true}));
  button(actions,'Черновики и шаблоны',()=>library(el));
  const retry=button(actions,'Повторить сохранение',async()=>{try{const s=state(el);await s.chain.catch(()=>{});const data=await rpc({op:'get'}),saved=data.drafts.find(x=>x.id===s.id);s.revision=saved?.revision||0;s.saved=saved?.text;await save(el,status);}catch(e){status.textContent='Не сохранено: '+e.message;}});retry.hidden=true;new MutationObserver(()=>{retry.hidden=!status.textContent.startsWith('Не сохранено:');if(!retry.hidden)details.open=true;}).observe(status,{childList:true});
  (el.closest('label')||el).insertAdjacentElement('afterend',host);controls.set(el,host);attached.set(el,host);editorResize.observe(el);el.addEventListener('beforeinput',()=>state(el));el.addEventListener('input',()=>{if(usable(el))save(el,status);});
 }
 let opened=false,closeLibrary,openedHost,openedTarget;
 async function library(target,{inline=false}={}){
  if(opened)return;opened=true;
  const targetContext=target&&context(target),targetForm=target?.closest('form');let refreshForm;const formChanged=e=>{if(inline&&e.target.matches?.('[name=pid],[name=issuetype],#project-field,#issuetype-field'))refreshForm?.();};if(inline)for(const type of ['input','change'])targetForm?.addEventListener(type,formChanged);
  const host=node('div',undefined,document.body);host.dataset.jbpComposerDialog='';openedHost=host;openedTarget=target;const root=host.attachShadow({mode:'open'});
  if(inline)(controls.get(target)||target).insertAdjacentElement('afterend',host);
  node('style',':host{color-scheme:light dark}dialog{font:14px system-ui;width:680px;max-width:calc(100vw - 48px);max-height:85vh;border:1px solid #888;border-radius:10px;padding:20px}button,input,textarea,select{font:inherit;margin:5px 0;padding:7px;box-sizing:border-box}button{margin-right:8px}textarea,input,select{display:block;width:100%}textarea{min-height:100px}section{border-top:1px solid #888;margin-top:15px;padding-top:10px}p{line-height:1.5}',root);
  globalThis.JbpUI?.mount(root,true);
  const dialog=node(inline?'section':'dialog',undefined,root);dialog.setAttribute('aria-label',inline?'Шаблоны задач':'Локальные черновики и шаблоны');if(inline){dialog.dataset.inlineTemplates='';dialog.setAttribute('role','region');node('style',':host{display:block;max-width:100%;margin:8px 0}[data-inline-templates] .composer-header{display:flex;flex-direction:row-reverse;justify-content:space-between;align-items:center;gap:8px}[data-inline-templates] h2{font-size:16px;margin:0}[data-inline-templates]{font:13px/1.5 system-ui;padding:12px;border:1px solid var(--ui-line,#dfe1e6);border-radius:6px;background:var(--ui-surface,#fff);color:var(--ui-text,#172b4d);overflow-wrap:anywhere}input,textarea,select{max-width:100%;min-width:0}details>summary{cursor:pointer;font-weight:600;margin:8px 0}section[hidden],nav[hidden]{display:none!important}',root);}
  const close=()=>{for(const type of ['input','change'])targetForm?.removeEventListener(type,formChanged);opened=false;openedHost=openedTarget=null;for(const type of ['keydown','keypress','keyup'])removeEventListener(type,shield,true);if(!inline)dialog.close();host.remove();if(target?.isConnected)target.focus();};
  closeLibrary=close;
  const shield=e=>{if(e.composedPath().includes(host)){e.stopImmediatePropagation();if(inline&&e.type==='keydown'&&e.key==='Enter'&&e.composedPath()[0]?.matches?.('input:not([type=checkbox]):not([type=date])'))e.preventDefault();if(e.type==='keydown'&&e.key==='Escape'&&!e.isComposing){e.preventDefault();close();}}};for(const type of ['keydown','keypress','keyup'])addEventListener(type,shield,true);
  dialog.addEventListener('cancel',e=>{e.preventDefault();close();});
  const header=node('header',undefined,dialog);header.className='composer-header';button(header,'Закрыть',close);node('h2',inline?'Шаблоны задач':'Локальные черновики и шаблоны',header);
  const sections=node('nav',undefined,header);sections.setAttribute('aria-label','Разделы библиотеки');sections.hidden=inline;
  for(const [id,label]of [['drafts','К черновикам'],['templates','К шаблонам']])button(sections,label,()=>{const heading=body.querySelector('[data-composer-section="'+id+'"] h3');if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true});heading.scrollIntoView({block:'start'});}});
  node('style','dialog .composer-header{position:sticky;top:-20px;z-index:2;background:var(--ui-surface,#fff);color:var(--ui-text,#172b4d);padding:10px 0;border-bottom:1px solid var(--ui-line,#b3bac5)}dialog .composer-header>button{float:right;margin-left:8px}dialog .composer-header h2{font-size:17px;margin:5px 0 10px}dialog .composer-header nav{display:flex;flex-wrap:wrap;gap:8px}dialog .composer-header nav button{margin:0;font-size:13px}dialog [data-composer-section] h3{scroll-margin-top:150px}dialog [role=status]:empty{display:none}',root);

  node('p',inline?'Шаблоны личные. Для описания нужен текстовый режим. Создание задачи — штатной кнопкой Jira.':'Тексты хранятся в этом профиле браузера. Отправляйте их штатной кнопкой Jira. После отправки удалите ненужный черновик вручную. Для визуального редактора переключитесь в текстовый режим; форматирование HTML здесь не восстанавливается.',dialog);
  const status=node('p','',dialog);status.setAttribute('role','status');const body=node('div',undefined,dialog);
  async function action(fn){try{await fn();}catch(e){status.textContent=e.message;}}
  function input(parent,label,value='',tag='input'){const l=node('label',label,parent),el=node(tag,undefined,l);el.setAttribute('aria-label',label);el.value=value;return el;}
  async function preserve(el){const s=state(el);await s.chain.catch(()=>{});await rpc({op:'draftPut',id:uuid(),revision:0,context:context(el),field:field(el),original:el.value,text:el.value});}
  function assign(el,value){el.value=value;el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));}
  function check(el){if(!usable(el)||account()!==owner||(!inline&&context(el)!==targetContext)||(inline&&(!usable(target)||el.closest('form')!==targetForm))||targetContext.startsWith('Редактор /'))throw Error('Откройте нужное поле в текстовом режиме и вызовите библиотеку рядом с ним.');}
  async function render(){
   const data=await rpc({op:'get'});body.replaceChildren();
   const drafts=node('section',undefined,body);drafts.dataset.composerSection='drafts';drafts.hidden=inline;node('h3','Восстановление черновика',drafts);
   const select=input(drafts,'Сохранённые копии','','select');
   node('option','Выберите черновик',select).value='';
   for(const d of [...data.drafts].sort((a,b)=>b.updatedAt-a.updatedAt)){const o=node('option',d.context+' · '+d.field+' · '+new Date(d.updatedAt).toLocaleString(),select);o.value=d.id;}
   const preview=input(drafts,'Текст черновика','','textarea');preview.readOnly=true;
   const original=input(drafts,'Текст до редактирования','','textarea');original.readOnly=true;
   const warning=node('p','',drafts);let chosen;
   select.onchange=()=>{chosen=data.drafts.find(d=>d.id===select.value);preview.value=chosen?.text||'';original.value=chosen?.original||'';warning.textContent=chosen&&target?(chosen.context!==context(target)||chosen.field!==field(target)?'Это другое поле или задача. Скопируйте текст вручную.':target.value!==chosen.original?'Текущий текст отличается от исходного. Перед заменой будет сохранена отдельная копия.':'Можно восстановить в открытое поле.'):'Откройте библиотеку рядом с полем для восстановления или скопируйте текст.';};
   button(drafts,'Восстановить в поле',()=>action(async()=>{check(target);if(!chosen||chosen.context!==context(target)||chosen.field!==field(target))throw Error('Выберите черновик этого поля и задачи.');const before=target.value,value=chosen.text;await preserve(target);check(target);if(target.value!==before)throw Error('Поле изменилось. Повторите восстановление.');assign(target,value);status.textContent='Восстановлено в редактор. Отправка в Jira не выполнялась.';}));
   button(drafts,'Удалить выбранный черновик',()=>action(async()=>{if(!chosen)return;await rpc({op:'draftDelete',id:chosen.id,revision:chosen.revision});await render();status.textContent='Черновик удалён.';}));
   const templates=node('section',undefined,body);templates.dataset.composerSection='templates';if(!inline)node('h3','Личные шаблоны задач и комментариев',templates);
   const pick=input(templates,'Шаблон','','select');node('option',inline?'Выберите шаблон…':'Новый шаблон',pick).value='';
   const formContext=()=>{
    const form=target?.closest('form');
    const values=(name,displayId)=>{
     const field=form?.querySelector('[name="'+name+'"]'),display=form?.querySelector('#'+displayId);
     // Jira AUI keeps the selected ID in a hidden input and its label in a separate combobox.
     // Read both within this form; ordinary select-based Jira forms remain supported.
     const label=(display?.value||field?.selectedOptions?.[0]?.textContent||'').trim();
     const aliases=[field?.value,label];
     if(name==='pid'){const match=label.match(/^(.*?)\s*\(([A-Z][A-Z0-9_]*)\)\s*$/);if(match)aliases.push(match[1],match[2]);}
     return [...new Set(aliases.map(v=>String(v||'').trim()).filter(Boolean))];
    };
    return {project:values('pid','project-field'),issueType:values('issuetype','issuetype-field')};
   };
   const ctx=formContext();
   for(const t of [...data.templates].filter(t=>!inline||JbpComposer.matches(t,ctx)).sort((a,b)=>Number(JbpComposer.matches(b,ctx))-Number(JbpComposer.matches(a,ctx))))node('option',(JbpComposer.matches(t,ctx)?'✓ ':'')+t.name+(t.project||t.issueType?' · '+[t.project,t.issueType].filter(Boolean).join(' / '):''),pick).value=t.id;
   const form=target?.closest('form');const find=f=>form?.querySelector('[name="'+f+'"]');
   const editor=inline?node('details',undefined,templates):templates;if(inline)node('summary','Создать или редактировать шаблон',editor);
   const project=input(editor,'Проект (ключ, ID или название; пусто — любой)');const issueType=input(editor,'Тип задачи (название или ID; пусто — любой)');const criteria=input(editor,'Критерии проверки ИИ','','textarea');
   const name=input(editor,'Название шаблона');const summary=input(editor,'Заголовок задачи',find('summary')?.value||'');
   const description=input(editor,'Описание задачи',usable(find('description'))?find('description').value:'','textarea');
   const comment=input(editor,'Комментарий',target&&field(target)==='comment'?target.value:'','textarea');let template;
   const vars=node('div',undefined,templates),templatePreview=input(templates,'Предпросмотр подстановки','','textarea');templatePreview.readOnly=true;if(inline)templatePreview.parentElement.hidden=true;templatePreview.rows=8;templatePreview.style.minHeight='160px';templatePreview.style.scrollMarginTop='150px';let params=Object.create(null),prepared;
   let builderUI;const current=()=>({summary:summary.value,description:description.value,comment:comment.value,...(builderUI?.get()?{builder:builderUI.get()}:{})});
   const signature=()=>JSON.stringify([current(),Object.fromEntries(Object.entries(params).map(([k,v])=>[k,v.type==='checkbox'?v.checked:v.value])),project.value,issueType.value,formContext()]);
   function variableInputs(){const oldKinds=Object.fromEntries(Object.entries(params).map(([k,v])=>[k,v.dataset.kind]));const old=Object.fromEntries(Object.entries(params).filter(([,v])=>v.dataset.edited==='true').map(([k,v])=>[k,v.type==='checkbox'?v.checked:v.value]));prepared=null;templatePreview.value='';if(inline)templatePreview.parentElement.hidden=true;const t=current(),defs=t.builder?JbpComposer.builder(t.builder,t).fields:JbpComposer.variables(t).map(name=>({name,type:'text',required:true,defaultValue:''}));vars.replaceChildren();params=Object.create(null);for(const d of defs){const kept=Object.hasOwn(old,d.name)&&oldKinds[d.name]===d.type,value=kept?old[d.name]:d.defaultValue,el=input(vars,'Переменная: '+d.name,d.type==='boolean'?'':typeof value==='string'?value:'',d.type==='multiline'?'textarea':d.type==='select'?'select':'input');if(d.type==='boolean'){el.type='checkbox';el.style.width='auto';el.checked=typeof value==='boolean'?value:!!d.defaultValue;}else if(d.type==='select'){node('option','Выберите значение',el).value='';for(const option of d.options)node('option',option,el).value=option;el.value=value||'';}else if(d.type==='date')el.type='date';else if(d.type==='number')el.inputMode='decimal';if(d.type!=='boolean')el.placeholder=d.example||'';el.setAttribute('aria-required',String(d.required));if(d.help||d.example)node('p',[d.help,d.example?'Пример: '+d.example:''].filter(Boolean).join(' · '),vars);el.dataset.kind=d.type;el.dataset.edited=String(kept);el.addEventListener('input',()=>{el.dataset.edited='true';});el.addEventListener('change',()=>{el.dataset.edited='true';});params[d.name]=el;}}
   function updateVariables(){try{variableInputs();status.textContent='';}catch(e){prepared=null;templatePreview.value='';status.textContent=e.message;}}
   builderUI=JbpComposerBuilder.mount({parent:editor,node,input,button,changed:reason=>{try{if(reason==='enabled'&&!builderUI.isEnabled()&&/\{\{(?:#if |\/if)/.test(summary.value+description.value+comment.value)){builderUI.set(builderUI.definition());throw Error('Сначала удалите условные блоки из текста, затем выключайте конструктор.');}if(reason==='enabled'&&builderUI.isEnabled())builderUI.seed(JbpComposer.variables({summary:summary.value,description:description.value,comment:comment.value}).filter(n=>!n.startsWith('#')&&!n.startsWith('/')));updateVariables();}catch(e){prepared=null;status.textContent=e.message;}},insert:n=>action(async()=>{if(!n.trim())throw Error('Введите имя условия.');description.value+='\n{{#if '+n.trim()+'}}\nТекст раздела\n{{/if}}';updateVariables();})});
   const starter=input(editor,'Готовая заготовка','','select');for(const kind of ['Task','Bug','Epic'])node('option',kind,starter).value=kind;
   button(editor,'Загрузить заготовку в новый шаблон',()=>{const t=JbpComposer.preset(starter.value);template=undefined;pick.value='';name.value=t.name;project.value=t.project;issueType.value=t.issueType;criteria.value=t.criteria;summary.value=t.summary;description.value=t.description;comment.value=t.comment;params=Object.create(null);builderUI.set(t.builder);updateVariables();status.textContent='Заготовка открыта. Сохраните её как личный шаблон; существующие записи не изменены.';});
   node('p','Переменные: {{Цель}}, {{Результат}}. В конструкторе обязательность проверяется только для включённых разделов. ✓ отмечает подходящие шаблоны. Для применения проверьте предпросмотр.',editor);
   const previewAction=button(templates,'Предпросмотр шаблона',()=>action(async()=>{if(!JbpComposer.matches({project:project.value.trim(),issueType:issueType.value.trim()},formContext()))throw Error('Проект или тип формы не соответствует шаблону.');const value=JbpComposer.expand(current(),Object.fromEntries(Object.entries(params).map(([k,v])=>[k,v.type==='checkbox'?v.checked:v.value])));prepared={signature:signature(),value};templatePreview.parentElement.hidden=false;templatePreview.value='Заголовок: '+value.summary+'\n\nОписание:\n'+value.description+'\n\nКомментарий:\n'+value.comment;templatePreview.focus({preventScroll:true});templatePreview.scrollIntoView({block:'start'});}));
   const resolved=()=>{if(!prepared||prepared.signature!==signature())throw Error('Обновите предпросмотр шаблона перед применением.');return prepared.value;};
   for(const el of [summary,description,comment])el.addEventListener('input',updateVariables);
   pick.onchange=()=>{template=data.templates.find(t=>t.id===pick.value);name.value=template?.name||'';summary.value=template?.summary||'';description.value=template?.description||'';comment.value=template?.comment||'';project.value=template?.project||'';issueType.value=template?.issueType||'';criteria.value=template?.criteria||'';params=Object.create(null);builderUI.set(template?.builder);updateVariables();};variableInputs();
   button(editor,'Сохранить шаблон',()=>action(async()=>{await rpc({op:'templatePut',id:template?.id||uuid(),revision:template?.revision||0,name:name.value,summary:summary.value,description:description.value,comment:comment.value,project:project.value,issueType:issueType.value,criteria:criteria.value,builder:builderUI.get()});await render();status.textContent='Шаблон сохранён локально.';}));
   button(editor,'Удалить шаблон',()=>action(async()=>{if(!template)return;await rpc({op:'templateDelete',id:template.id,revision:template.revision});await render();status.textContent='Шаблон удалён.';}));
   if(!inline)button(templates,'Добавить в текущее поле',()=>action(async()=>{check(target);const value=resolved()[field(target)];if(!value)throw Error('В шаблоне нет текста для этого поля.');await preserve(target);check(target);resolved();assign(target,target.value+(target.value?'\n':'')+value);status.textContent='Текст добавлен. Проверьте его перед отправкой.';}));
   if(!inline)button(templates,'Заменить текущее поле (сохранить копию)',()=>action(async()=>{check(target);const before=target.value,value=resolved()[field(target)];if(!value)throw Error('В шаблоне нет текста для этого поля.');await preserve(target);check(target);resolved();if(target.value!==before)throw Error('Поле изменилось. Повторите предпросмотр.');assign(target,value);status.textContent='Поле заменено. Предыдущий текст сохранён в черновиках. Отправки в Jira не было.';}));
   const fillAction=button(templates,'Заполнить заголовок и описание',()=>action(async()=>{const a=find('summary'),b=find('description');check(a);check(b);if(a.value.trim()||b.value.trim())throw Error('Заголовок и описание должны быть пустыми. Для непустого поля используйте добавление текста.');const value=resolved();await preserve(a);await preserve(b);check(a);check(b);if(a.value.trim()||b.value.trim())throw Error('Поля изменились. Повторите действие.');resolved();assign(a,value.summary);assign(b,value.description);status.textContent='Шаблон вставлен в форму. Проект и тип задачи выберите в Jira.';}));
   if(inline){
    vars.after(previewAction,fillAction);templates.append(editor);
    refreshForm=()=>{const selected=pick.value;pick.replaceChildren();node('option','Выберите шаблон…',pick).value='';for(const t of data.templates.filter(t=>JbpComposer.matches(t,formContext())))node('option',t.name,pick).value=t.id;if([...pick.options].some(o=>o.value===selected))pick.value=selected;prepared=null;templatePreview.value='';templatePreview.parentElement.hidden=true;status.textContent='Проект или тип изменился. Выберите подходящий шаблон и повторите предпросмотр.';};
   }
  }
  if(!inline)dialog.showModal();await action(render);if(inline)dialog.querySelector('[data-composer-section=templates] select')?.focus({preventScroll:true});
 }
 const toolbar=node('div',undefined,document.body);toolbar.dataset.jbpComposer='';const root=toolbar.attachShadow({mode:'open'});node('style',':host{position:fixed;bottom:8px;left:8px;z-index:500}button{font:12px system-ui;padding:7px;border-radius:5px}',root);button(root,'Локальные черновики и шаблоны',()=>library());globalThis.JbpCompactPanel?.registerToolbar(toolbar);
 let queued=false;function scan(){queued=false;if(opened&&(!openedHost?.isConnected||(openedTarget&&!openedTarget.isConnected)))closeLibrary();for(const [el,host]of attached)if(!el.isConnected){editorResize.unobserve(el);host.remove();attached.delete(el);}if(account()!==owner){editorResize.disconnect();toolbar.remove();document.querySelectorAll('[data-jbp-composer-editor]').forEach(n=>n.remove());if(opened)closeLibrary();return;}document.querySelectorAll(selector).forEach(attach);}
 const observer=new MutationObserver(records=>{if(!queued&&records.some(r=>(r.type==='attributes'&&r.target.matches?.(selector))||[...r.addedNodes,...r.removedNodes].some(n=>n.nodeType===1&&(n.matches?.(selector)||n.querySelector?.(selector))))){queued=true;requestAnimationFrame(scan);}});
 document.addEventListener('focusin',e=>{if(e.target.matches?.(selector))attach(e.target);});
 addEventListener('focus',scan);
 observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['data-rich-editor-active']});scan();
})();
