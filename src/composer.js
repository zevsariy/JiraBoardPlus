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
  const form=el?.closest('form');
  if(form?.matches('#create-issue-form')||el?.closest('#create-issue-dialog')||/\/CreateIssue[^/]*$/.test(location.pathname))return 'Новая задача / '+(form?.querySelector('[name="pid"]')?.value||'?')+' / '+(form?.querySelector('[name="issuetype"]')?.value||'?');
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
 function formContextFor(target){
    const form=target?.closest('form');
    const values=(name,displayId)=>{
     const field=form?.querySelector('[name="'+name+'"]'),display=form?.querySelector('#'+displayId);
     // Jira AUI keeps the selected ID in a hidden input and its label in a separate combobox.
     // Read both within this form; ordinary select-based Jira forms remain supported.
     const label=(display?.value||field?.selectedOptions?.[0]?.textContent||'').trim();
     const aliases=[field?.value,label];
     if(name==='pid'){const match=label.match(/^(.*?)\s*\(([A-Z][A-Z0-9_]*)\)\s*$/);if(match)aliases.push(match[1],match[2]);}
     return [...new Set(aliases.map(v=>String(v||'').trim()).filter(Boolean))];
  }
    const project=values('pid','project-field');if(!project.length&&!context(target).startsWith('Новая задача /')){const key=context(target).match(/^([A-Z][A-Z0-9_]*)-\d+$/)?.[1];if(key)project.push(key);}return {project,issueType:values('issuetype','issuetype-field')};
 }
 function attach(el){if(el.closest('#ghx-swimlane-table')||account()!==owner)return;const previous=controls.get(el);if(previous)previous.hidden=!usable(el);if(!usable(el))return;if(previous){if(!previous.isConnected){(el.closest('label')||el).insertAdjacentElement('afterend',previous);attached.set(el,previous);editorResize.observe(el);previous.hidden=!usable(el);}return;}state(el);
  const host=node('span');host.dataset.jbpComposerEditor=field(el);const root=host.attachShadow({mode:'open'});node('style',':host{display:block;clear:both;max-width:100%;margin:3px 0;box-sizing:border-box}:host([hidden]){display:none!important}button{font:12px system-ui;margin:4px;padding:4px 8px}span{font:12px system-ui;overflow-wrap:anywhere}details{display:inline-block;vertical-align:middle;margin-right:6px}summary{display:inline-block;font:700 10px/1.4 system-ui;padding:4px 6px;border:1px solid #8590a2;border-radius:6px;color:var(--ui-text,#172b4d);background:var(--ui-surface,#fff);cursor:pointer}summary:focus-visible{outline:2px solid #0052cc}details[open]{display:block}details[open]>div{display:flex;flex-wrap:wrap;gap:4px}button[hidden]{display:none!important}',root);
  const details=node('details',undefined,root),toggle=node('summary','JBP',details);toggle.setAttribute('aria-label','JBP — инструменты поля '+field(el));const actions=node('div',undefined,details);
  const status=node('span','',root);status.setAttribute('role','status');
  const templateField=field(el)==='summary'&&el.closest('form');
  if(templateField){
   details.remove();
   const bar=node('div',undefined,root);bar.className='template-bar';
   const label=node('label','Шаблон задачи ',bar),pick=node('select',undefined,label);pick.setAttribute('aria-label','Шаблон задачи');pick.style.maxWidth='100%';node('option','Выберите шаблон…',pick).value='';
   let templates=[];const refresh=()=>{const chosen=pick.value;pick.replaceChildren();node('option','Выберите шаблон…',pick).value='';for(const t of templates.filter(t=>globalThis.JbpComposer?.matches(t,formContextFor(el))))node('option',t.name,pick).value=t.id;pick.disabled=pick.options.length===1;
    if(pick.disabled)pick.options[0].textContent=templates.length?'Нет шаблонов для этой формы':'Пока нет шаблонов';
    if([...pick.options].some(o=>o.value===chosen))pick.value=chosen;};
   rpc({op:'get'}).then(data=>{templates=data.templates;refresh();}).catch(e=>{status.textContent=e.message;});
   const form=el.closest('form'),changed=e=>{if(e.target.matches?.('[name=pid],[name=issuetype],#project-field,#issuetype-field'))refresh();},updated=e=>{templates=e.detail;refresh();};for(const type of ['change','input'])form.addEventListener(type,changed);form.addEventListener('jbp-templates-updated',updated);host.cleanup=()=>{for(const type of ['change','input'])form.removeEventListener(type,changed);form.removeEventListener('jbp-templates-updated',updated);};
   const show=(trigger,selected='',drafts=false)=>{
    if(opened&&openedTarget===el){
     if(!drafts&&!selected&&!pick.value)return;
     closeLibrary();
    }
    pick.value=selected;
    void library(el,{inline:!drafts,selected,trigger,drafts});
   };
   pick.onchange=()=>{if(pick.value)show(pick,pick.value);else if(openedTarget===el)closeLibrary();};
   button(bar,'Управлять шаблонами',e=>show(e.currentTarget));
   button(bar,'Черновики',e=>show(e.currentTarget,'',true));
   root.append(status,actions);
  }
  globalThis.JbpUI?.mount(root,true);
  if(templateField)node('style',`
   .template-bar{display:flex;flex-wrap:wrap;align-items:center;gap:6px}
   .template-bar label{display:flex;align-items:center;gap:6px;min-width:0;flex:1 1 240px;max-width:340px;white-space:nowrap}
   .template-bar label select{width:100%;min-width:0}
   .template-bar button,.template-bar select{margin:0;min-height:32px;max-width:100%}
   .template-bar button{padding-inline:8px;white-space:normal}
   .template-bar button[hidden]{display:none}
  `,root);
  else button(actions,'Черновики и шаблоны',()=>library(el));
  const retry=button(actions,'Повторить сохранение',async()=>{try{const s=state(el);await s.chain.catch(()=>{});const data=await rpc({op:'get'}),saved=data.drafts.find(x=>x.id===s.id);s.revision=saved?.revision||0;s.saved=saved?.text;await save(el,status);}catch(e){status.textContent='Не сохранено: '+e.message;}});retry.hidden=true;new MutationObserver(()=>{retry.hidden=!status.textContent.startsWith('Не сохранено:');if(!retry.hidden)details.open=true;}).observe(status,{childList:true});
  (el.closest('label')||el).insertAdjacentElement('afterend',host);controls.set(el,host);attached.set(el,host);editorResize.observe(el);el.addEventListener('beforeinput',()=>state(el));el.addEventListener('input',()=>{if(usable(el))save(el,status);});
 }
 let opened=false,closeLibrary,openedHost,openedTarget;
 async function library(target,{inline=false,selected='',trigger,drafts=false}={}){
  if(opened)return;opened=true;const opener=document.activeElement?.shadowRoot?.activeElement||document.activeElement;
  const targetContext=target&&context(target),targetForm=target?.closest('form');let refreshForm;const formChanged=e=>{if(inline&&e.target.matches?.('[name=pid],[name=issuetype],#project-field,#issuetype-field'))refreshForm?.();};if(inline)for(const type of ['input','change'])targetForm?.addEventListener(type,formChanged);
  const host=node('div',undefined,document.body);host.dataset.jbpComposerDialog='';openedHost=host;openedTarget=target;const root=host.attachShadow({mode:'open'});
  if(inline)(controls.get(target)||target).insertAdjacentElement('afterend',host);
  node('style',':host{color-scheme:light dark}dialog{font:14px system-ui;width:680px;max-width:calc(100vw - 48px);max-height:85vh;border:1px solid #888;border-radius:10px;padding:20px}button,input,textarea,select{font:inherit;margin:5px 0;padding:7px;box-sizing:border-box}button{margin-right:8px}textarea,input,select{display:block;width:100%}textarea{min-height:100px}section{border-top:1px solid #888;margin-top:15px;padding-top:10px}p{line-height:1.5}',root);
  globalThis.JbpUI?.mount(root,true);
  const dialog=node(inline?'section':'dialog',undefined,root);dialog.setAttribute('aria-label',inline?'Шаблоны задач':'Локальные черновики и шаблоны');if(inline){dialog.dataset.inlineTemplates='';dialog.setAttribute('role','region');node('style',':host{display:block;max-width:100%;margin:8px 0}[data-inline-templates] .composer-header{display:flex;flex-direction:row-reverse;justify-content:space-between;align-items:center;gap:8px}[data-inline-templates] h2{font-size:16px;margin:0}[data-inline-templates]{font:13px/1.5 system-ui;padding:12px;border:1px solid var(--ui-line,#dfe1e6);border-radius:6px;background:var(--ui-surface,#fff);color:var(--ui-text,#172b4d);overflow-wrap:anywhere}input,textarea,select{max-width:100%;min-width:0}details>summary{cursor:pointer;font-weight:600;margin:8px 0}section[hidden],nav[hidden]{display:none!important}',root);}
  const close=()=>{for(const type of ['input','change'])targetForm?.removeEventListener(type,formChanged);opened=false;openedHost=openedTarget=null;for(const type of ['keydown','keypress','keyup'])removeEventListener(type,shield,true);if(!inline)dialog.close();host.remove();
   if(trigger?.isConnected&&!trigger.disabled){
    if(trigger.tagName==='SELECT')trigger.value='';
    trigger.focus();
   }else if(target?.isConnected)target.focus();else if(opener?.isConnected)opener.focus();else globalThis.JbpCompactPanel?.focus();};
  closeLibrary=close;
  let tabKeyHandler;const shield=e=>{if(e.composedPath().includes(host)){e.stopImmediatePropagation();if(e.type==='keydown')tabKeyHandler?.(e);if(inline&&e.type==='keydown'&&e.key==='Enter'&&e.composedPath()[0]?.matches?.('input:not([type=checkbox]):not([type=date])'))e.preventDefault();if(e.type==='keydown'&&e.key==='Escape'&&!e.isComposing){e.preventDefault();close();}}};for(const type of ['keydown','keypress','keyup'])addEventListener(type,shield,true);
  dialog.addEventListener('cancel',e=>{e.preventDefault();close();});
  const header=node('header',undefined,dialog);header.className='composer-header';button(header,'Закрыть',close);node('h2',inline?'Шаблоны задач':'Локальные черновики и шаблоны',header);
  const sections=node('nav',undefined,header);sections.setAttribute('aria-label','Разделы библиотеки');sections.hidden=inline;
  let activeSection=drafts||(target&&field(target)==='comment')?'drafts':'templates';sections.setAttribute('role','tablist');
  const showSection=(id,focus=false)=>{activeSection=id;for(const tab of sections.querySelectorAll('button')){const active=tab.dataset.section===id;tab.setAttribute('aria-selected',String(active));tab.tabIndex=active?0:-1;}for(const panel of body.querySelectorAll('[data-composer-section]'))panel.hidden=inline?panel.dataset.composerSection!=='templates':panel.dataset.composerSection!==id;if(focus){const heading=body.querySelector('[data-composer-section="'+id+'"] h3');if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true});heading.scrollIntoView({block:'nearest'});}}};
  for(const [id,label]of [['drafts','Черновики'],['templates','Шаблоны']]){const tab=button(sections,label,()=>showSection(id,true));tab.dataset.section=id;tab.id='composer-tab-'+id;tab.setAttribute('role','tab');tab.setAttribute('aria-controls','composer-panel-'+id);}
  tabKeyHandler=e=>{const tab=e.composedPath()[0];if(tab?.getAttribute?.('role')==='tab'&&['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){e.preventDefault();const id=tab.dataset.section,next=e.key==='Home'?'drafts':e.key==='End'?'templates':id==='drafts'?'templates':'drafts';showSection(next);sections.querySelector('[data-section="'+next+'"]').focus();}};

  node('style','dialog .composer-header{position:sticky;top:-20px;z-index:2;background:var(--ui-surface,#fff);color:var(--ui-text,#172b4d);padding:10px 0;border-bottom:1px solid var(--ui-line,#b3bac5)}dialog .composer-header>button{float:right;margin-left:8px}dialog .composer-header h2{font-size:17px;margin:5px 0 10px}dialog .composer-header nav{display:flex;flex-wrap:wrap;gap:8px}dialog .composer-header nav button{margin:0;font-size:13px}dialog [data-composer-section] h3{scroll-margin-top:150px}dialog [role=status]:empty{display:none}dialog [hidden]{display:none!important}dialog [role=tab][aria-selected=true]{border-bottom:2px solid var(--ui-primary,#0052cc);font-weight:600}',root);

  node('p',inline?'Личный шаблон заполняет только выбранные поля. Описание переносится вместе с форматированием. Сохранение задачи — штатной кнопкой Jira.':'Личные шаблоны и черновики хранятся в этом браузере. Для восстановления черновика откройте библиотеку рядом с нужным полем Jira.',dialog);
  const status=node('p','',dialog);status.setAttribute('role','status');const body=node('div',undefined,dialog);
  let acting=false;async function action(fn){if(acting)return;acting=true;try{await fn();}catch(e){
    status.textContent=e.message;
    if(dialog.isConnected){
      status.tabIndex=-1;
      status.focus({preventScroll:true});
      status.scrollIntoView({block:'center'});
    }
  }finally{acting=false;}}
  function input(parent,label,value='',tag='input'){const l=node('label',label,parent),el=node(tag,undefined,l);el.setAttribute('aria-label',label);el.value=value;return el;}
  async function preserve(el,textValue=el.value){const s=state(el);await s.chain.catch(()=>{});return rpc({op:'draftPut',id:uuid(),revision:0,context:context(el),field:field(el),original:textValue,text:textValue});}
  function assign(el,value){el.value=value;el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));}
  function check(el){if(!usable(el)||account()!==owner||(!inline&&context(el)!==targetContext)||(inline&&(!usable(target)||el.closest('form')!==targetForm))||targetContext.startsWith('Редактор /'))throw Error('Откройте нужное поле в текстовом режиме и вызовите библиотеку рядом с ним.');}
  async function render(){
   const data=await rpc({op:'get'});targetForm?.dispatchEvent(new CustomEvent('jbp-templates-updated',{detail:data.templates}));body.replaceChildren();
   const drafts=node('section',undefined,body);drafts.dataset.composerSection='drafts';drafts.id='composer-panel-drafts';drafts.setAttribute('role','tabpanel');drafts.setAttribute('aria-labelledby','composer-tab-drafts');drafts.hidden=inline;node('h3','Восстановление черновика',drafts);
   const select=input(drafts,'Сохранённые копии','','select');
   function populateCopies(){
    select.replaceChildren();
    node('option','Выберите черновик',select).value='';
   for(const d of [...data.drafts].sort((a,b)=>b.updatedAt-a.updatedAt)){const o=node('option',d.context+' · '+d.field+' · '+new Date(d.updatedAt).toLocaleString(),select);o.value=d.id;}
   }
   populateCopies();
   function refreshCopies(saved){
    const id=select.value;
    if(saved?.drafts){
     data.drafts=saved.drafts;
     populateCopies();
     select.value=id;
    }
    select.onchange();
    updateDraftActions();
   }
   const preview=input(drafts,'Текст черновика','','textarea');preview.readOnly=true;
   const original=input(drafts,'Текст до редактирования','','textarea');original.readOnly=true;
   const warning=node('p','',drafts);let chosen;
   function descriptionPlan(d){
    if(!d||!d.text.trim()||d.field!=='description'||!targetForm||!usable(target)||field(target)!=='summary'||
       target.closest('form')!==targetForm||d.context!==targetContext||context(target)!==targetContext||
       targetContext.startsWith('Редактор /')||targetContext.includes('?'))return null;
    return JbpComposerFields.plan(targetForm,[{field:'description',kind:'text',values:[d.text]}]);
   }
   let descriptionReady=false;
   select.onchange=()=>{
    chosen=data.drafts.find(d=>d.id===select.value);preview.value=chosen?.text||'';original.value=chosen?.original||'';
    preview.parentElement.hidden=original.parentElement.hidden=!chosen;
    descriptionReady=false;
    try{
     const item=descriptionPlan(chosen)?.[0];
     if(item){
      descriptionReady=true;
      warning.textContent='Восстановится только описание текущей задачи. '+((item.rich?JbpComposerFields.richHasContent(item.before[0]):item.before.some(Boolean))?'Перед заменой сохраним копию текущего описания.':'');
      return;
     }
    }catch(e){warning.textContent=e.message;return;}
    warning.textContent=chosen&&target?(chosen.context!==context(target)||chosen.field!==field(target)?'Это другое поле или задача. Скопируйте текст вручную.':target.value!==chosen.original?'Текущий текст отличается от исходного. Перед заменой будет сохранена отдельная копия.':'Можно восстановить в открытое поле.'):'Выберите копию для просмотра и восстановления.';
   };
   const restoreDraft=button(drafts,'Восстановить в поле',()=>action(async()=>{
    check(target);
    if(descriptionReady){
     const copy=chosen,plan=descriptionPlan(copy),item=plan?.[0];
     if(!item)throw Error('Форма изменилась. Выберите черновик повторно.');
     const previous=item.backup?item.backup():item.before[0];
     const saved=previous.trim()?await preserve(item.nodes[0],previous):null;
     check(target);
     if(copy!==chosen||target.closest('form')!==targetForm)throw Error('Форма или черновик изменились.');
     JbpComposerFields.validate(targetForm,plan);
     JbpComposerFields.apply(targetForm,plan);
     refreshCopies(saved);
     status.textContent='Описание восстановлено. Остальные поля не изменены.';
     return;
    }
    if(!chosen||chosen.context!==context(target)||chosen.field!==field(target))throw Error('Выберите черновик этого поля и задачи.');const before=target.value,value=chosen.text;const saved=await preserve(target);check(target);if(target.value!==before)throw Error('Поле изменилось. Повторите восстановление.');assign(target,value);refreshCopies(saved);status.textContent='Восстановлено в редактор. Отправка в Jira не выполнялась.';}));
   const deleteDraft=button(drafts,'Удалить выбранный черновик',()=>action(async()=>{if(!chosen)return;await rpc({op:'draftDelete',id:chosen.id,revision:chosen.revision});await render();status.textContent='Черновик удалён.';}));
   const updateDraftActions=()=>{restoreDraft.disabled=!descriptionReady&&(!chosen||!usable(target)||chosen.context!==context(target)||chosen.field!==field(target));deleteDraft.disabled=!chosen;};select.addEventListener('change',updateDraftActions);select.onchange();updateDraftActions();
   const templates=node('section',undefined,body);templates.dataset.composerSection='templates';templates.id='composer-panel-templates';templates.setAttribute('role','tabpanel');templates.setAttribute('aria-labelledby','composer-tab-templates');if(!inline)node('h3','Личные шаблоны задач и комментариев',templates);
   const pick=input(templates,'Шаблон','','select');node('option',inline?'Выберите шаблон…':'Новый шаблон',pick).value='';
   const formContext=()=>formContextFor(target);
   const ctx=formContext();
   for(const t of [...data.templates].filter(t=>!inline||JbpComposer.matches(t,ctx)).sort((a,b)=>Number(JbpComposer.matches(b,ctx))-Number(JbpComposer.matches(a,ctx))))node('option',(JbpComposer.matches(t,ctx)?'✓ ':'')+t.name+(t.project||t.issueType?' · '+[t.project,t.issueType].filter(Boolean).join(' / '):''),pick).value=t.id;
   const form=target?.closest('form');const find=f=>form?.querySelector('[name="'+f+'"]');
   const editor=inline?node('details',undefined,templates):templates;if(inline)node('summary','Создать или редактировать шаблон',editor);
   const project=input(editor,'Проект (ключ, ID или название; пусто — любой)');const issueType=input(editor,'Тип задачи (название или ID; пусто — любой)');const criteria=input(editor,'Критерии проверки ИИ','','textarea');
   const name=input(editor,'Название шаблона');const summary=input(editor,'Заголовок задачи',find('summary')?.value||'');
   const description=input(editor,'Описание задачи',usable(find('description'))?find('description').value:'','textarea');
   const descriptionRich=globalThis.JbpComposerRich?.mount(description);
   const comment=input(editor,'Комментарий',target&&field(target)==='comment'?target.value:'','textarea');let template,deleteTemplate;
   const fieldsEditor=node('details',undefined,editor);node('summary','Дополнительные поля Jira',fieldsEditor);
   node('p','Выберите значения обычными полями Jira, затем добавьте нужные поля в шаблон. Сохраняются только выбранные поля. Для списка используйте ID или точное название; несколько значений — по одному на строке. Поиск вариантов не запускается.',fieldsEditor);
   const fieldPick=input(fieldsEditor,'Поле из открытой формы','','select'),fieldRows=node('div',undefined,fieldsEditor);
   function refreshFields(){fieldPick.replaceChildren();node('option','Выберите поле…',fieldPick).value='';for(const f of globalThis.JbpComposerFields?.list(form)||[])node('option',f.label+' · '+f.field,fieldPick).value=f.field;for(const f of globalThis.JbpComposerFields?.unavailable(form)||[]){const o=node('option',f.reason,fieldPick);o.value=f.field;o.disabled=true;}}
   button(fieldsEditor,'Перечитать поля формы',refreshFields);
   button(fieldsEditor,'Добавить поле в шаблон',()=>{const f=globalThis.JbpComposerFields?.list(form).find(x=>x.field===fieldPick.value);if(!f)return;if(bindings.some(x=>x.field===f.field)){status.textContent='Поле уже добавлено.';return;}bindings.push(f);renderBindings();updateVariables();});
   function renderBindings(){fieldRows.replaceChildren();for(const b of bindings){const row=node('div',undefined,fieldRows),v=input(row,b.label+' ['+b.field+']',b.values.join('\n'),'textarea');v.rows=2;v.style.minHeight='56px';v.oninput=()=>{b.values=b.kind==='multi'||b.kind==='checkbox'?v.value.split('\n').filter(Boolean):[v.value];updateVariables();};button(row,'Убрать поле '+b.label,()=>{bindings=bindings.filter(x=>x!==b);renderBindings();updateVariables();});}refreshFields();}
   const vars=node('div',undefined,templates),templatePreview=input(templates,'Предпросмотр подстановки','','textarea');templatePreview.readOnly=true;if(inline)templatePreview.parentElement.hidden=true;templatePreview.rows=8;templatePreview.style.minHeight='160px';templatePreview.style.scrollMarginTop='150px';let params=Object.create(null),prepared;
   let bindings=[];let builderUI;const current=()=>({summary:summary.value,description:description.value,comment:comment.value,bindings,...(builderUI?.get()?{builder:builderUI.get()}:{})});
   const signature=()=>JSON.stringify([current(),Object.fromEntries(Object.entries(params).map(([k,v])=>[k,v.type==='checkbox'?v.checked:v.value])),project.value,issueType.value,formContext()]);
   function variableInputs(){const oldKinds=Object.fromEntries(Object.entries(params).map(([k,v])=>[k,v.dataset.kind]));const old=Object.fromEntries(Object.entries(params).filter(([,v])=>v.dataset.edited==='true').map(([k,v])=>[k,v.type==='checkbox'?v.checked:v.value]));prepared=null;templatePreview.value='';if(inline)templatePreview.parentElement.hidden=true;const t=current(),defs=t.builder?JbpComposer.builder(t.builder,t).fields:JbpComposer.variables(t).map(name=>({name,type:'text',required:true,defaultValue:''}));vars.replaceChildren();params=Object.create(null);for(const d of defs){const kept=Object.hasOwn(old,d.name)&&oldKinds[d.name]===d.type,value=kept?old[d.name]:d.defaultValue,el=input(vars,'Переменная: '+d.name,d.type==='boolean'?'':typeof value==='string'?value:'',d.type==='multiline'?'textarea':d.type==='select'?'select':'input');if(d.type==='boolean'){el.type='checkbox';el.style.width='auto';el.checked=typeof value==='boolean'?value:!!d.defaultValue;}else if(d.type==='select'){node('option','Выберите значение',el).value='';for(const option of d.options)node('option',option,el).value=option;el.value=value||'';}else if(d.type==='date')el.type='date';else if(d.type==='number')el.inputMode='decimal';if(d.type!=='boolean')el.placeholder=d.example||'';el.setAttribute('aria-required',String(d.required));if(d.help||d.example)node('p',[d.help,d.example?'Пример: '+d.example:''].filter(Boolean).join(' · '),vars);el.dataset.kind=d.type;el.dataset.edited=String(kept);el.addEventListener('input',()=>{el.dataset.edited='true';});el.addEventListener('change',()=>{el.dataset.edited='true';});params[d.name]=el;}}
   function updateVariables(){try{descriptionRich?.sync();variableInputs();status.textContent='';}catch(e){prepared=null;templatePreview.value='';status.textContent=e.message;}}
   builderUI=JbpComposerBuilder.mount({parent:editor,node,input,button,changed:reason=>{try{if(reason==='enabled'&&!builderUI.isEnabled()&&/\{\{(?:#if |\/if)/.test(summary.value+description.value+comment.value+bindings.flatMap(b=>b.values).join(''))){builderUI.set(builderUI.definition());throw Error('Сначала удалите условные блоки из текста, затем выключайте конструктор.');}if(reason==='enabled'&&builderUI.isEnabled())builderUI.seed(JbpComposer.variables({summary:summary.value,description:description.value,comment:comment.value,bindings}).filter(n=>!n.startsWith('#')&&!n.startsWith('/')));updateVariables();}catch(e){prepared=null;status.textContent=e.message;}},insert:n=>action(async()=>{if(!n.trim())throw Error('Введите имя условия.');description.value+='\n{{#if '+n.trim()+'}}\nТекст раздела\n{{/if}}';updateVariables();})});
   const starter=input(editor,'Готовая заготовка','','select');for(const kind of ['Task','Bug','Epic'])node('option',kind,starter).value=kind;
   button(editor,'Загрузить заготовку в новый шаблон',()=>{const t=JbpComposer.preset(starter.value);template=undefined;pick.value='';name.value=t.name;project.value=t.project;issueType.value=t.issueType;criteria.value=t.criteria;summary.value=t.summary;description.value=t.description;comment.value=t.comment;bindings=[];renderBindings();params=Object.create(null);builderUI.set(t.builder);updateVariables();status.textContent='Заготовка открыта. Сохраните её как личный шаблон; существующие записи не изменены.';});
   node('p','Переменные: {{Цель}}, {{Результат}}. В конструкторе обязательность проверяется только для включённых разделов. ✓ отмечает подходящие шаблоны. Для применения проверьте предпросмотр.',editor);
   const previewAction=button(templates,'Предпросмотр шаблона',()=>action(async()=>{if(!JbpComposer.matches({project:project.value.trim(),issueType:issueType.value.trim()},formContext()))throw Error('Проект или тип формы не соответствует шаблону.');const value=JbpComposer.expand(current(),Object.fromEntries(Object.entries(params).map(([k,v])=>[k,v.type==='checkbox'?v.checked:v.value])));const entries=[...(value.summary?[{field:'summary',kind:'text',values:[value.summary]}]:[]),...(value.description?[{field:'description',kind:'text',values:[value.description]}]:[]),...(value.bindings||[])];const plan=globalThis.JbpComposerFields&&form&&inline?JbpComposerFields.plan(form,entries):null;prepared={signature:signature(),value,plan,context:target&&context(target)};templatePreview.parentElement.hidden=false;templatePreview.value=((plan?.length&&!value.comment)?'':'Заголовок: '+value.summary+'\n\nОписание:\n'+value.description+'\n\nКомментарий:\n'+value.comment)+(plan?'\n\nПоля формы (было → станет):\n'+plan.map(p=>p.label+': '+((p.rich?JbpComposerFields.richText(p.before[0]):p.before.join(', '))||'пусто')+' → '+((p.rich?JbpComposerFields.richText(p.after[0]):p.after.join(', '))||'пусто')).join('\n'):'');templatePreview.value=templatePreview.value.trimStart();
    templatePreview.focus({preventScroll:true});templatePreview.scrollIntoView({block:'start'});}));
   const resolved=()=>{if(!prepared||prepared.signature!==signature())throw Error('Обновите предпросмотр шаблона перед применением.');return prepared.value;};
   for(const el of [summary,description,comment])el.addEventListener('input',updateVariables);
   pick.onchange=()=>{template=data.templates.find(t=>t.id===pick.value);if(deleteTemplate)deleteTemplate.disabled=!template;name.value=template?.name||'';summary.value=template?.summary||'';description.value=template?.description||'';comment.value=template?.comment||'';bindings=structuredClone(template?.bindings||[]);renderBindings();project.value=template?.project||'';issueType.value=template?.issueType||'';criteria.value=template?.criteria||'';params=Object.create(null);builderUI.set(template?.builder);updateVariables();};variableInputs();renderBindings();if(selected){pick.value=selected;if(pick.value)pick.onchange();selected='';}
   button(editor,'Сохранить шаблон',()=>action(async()=>{const id=template?.id||uuid();await rpc({op:'templatePut',id,revision:template?.revision||0,name:name.value,summary:summary.value,description:description.value,comment:comment.value,project:project.value,issueType:issueType.value,criteria:criteria.value,bindings,builder:builderUI.get()});selected=id;await render();status.textContent='Шаблон сохранён локально.';}));
   deleteTemplate=button(editor,'Удалить шаблон',()=>action(async()=>{if(!template)return;await rpc({op:'templateDelete',id:template.id,revision:template.revision});await render();status.textContent='Шаблон удалён.';}));deleteTemplate.disabled=!template;
   if(!inline&&target)button(templates,'Добавить в текущее поле',()=>action(async()=>{check(target);const value=resolved()[field(target)];if(!value)throw Error('В шаблоне нет текста для этого поля.');await preserve(target);check(target);resolved();assign(target,target.value+(target.value?'\n':'')+value);status.textContent='Текст добавлен. Проверьте его перед отправкой.';}));
   if(!inline&&target)button(templates,'Заменить текущее поле (сохранить копию)',()=>action(async()=>{check(target);const before=target.value,value=resolved()[field(target)];if(!value)throw Error('В шаблоне нет текста для этого поля.');await preserve(target);check(target);resolved();if(target.value!==before)throw Error('Поле изменилось. Повторите предпросмотр.');assign(target,value);status.textContent='Поле заменено. Предыдущий текст сохранён в черновиках. Отправки в Jira не было.';}));
   const replaceLabel=node('label',undefined,templates),replace=node('input',undefined,replaceLabel);replaceLabel.style.cssText='display:flex;align-items:center;gap:6px;margin:10px 0;width:100%;';replace.type='checkbox';replace.style.width='auto';replace.setAttribute('aria-label','Заменить заполненные поля');replaceLabel.append(document.createTextNode(' Заменить заполненные поля из предпросмотра'));
   const fillAction=button(templates,'Применить к форме',()=>action(async()=>{
    const value=resolved(),plan=prepared.plan||JbpComposerFields.plan(form,[...(value.summary?[{field:'summary',kind:'text',values:[value.summary]}]:[]),...(value.description?[{field:'description',kind:'text',values:[value.description]}]:[]),...(value.bindings||[])]);if(!plan||!plan.length)throw Error('В шаблоне нет полей для заполнения.');
    if(!replace.checked&&plan.some(p=>(p.rich?JbpComposerFields.richHasContent(p.before[0]):p.before.some(Boolean))&&JSON.stringify(p.before)!==JSON.stringify(p.after)))throw Error('В форме есть заполненные поля. Проверьте предпросмотр и включите «Заменить заполненные поля».');
    const same=()=>{if(account()!==owner||!usable(target)||target.closest('form')!==form||context(target)!==prepared.context)throw Error('Форма или пользователь изменились.');resolved();JbpComposerFields.validate(form,plan);};same();
    for(const p of plan)if(['summary','description'].includes(p.field)){const previous=p.backup?p.backup():p.nodes[0].value;if(!p.rich||previous.trim())await preserve(p.nodes[0],previous);same();}
    same();JbpComposerFields.apply(form,plan);undoContext=context(target);undoPlan=plan.map(p=>({...p,before:p.read(),after:p.before}));undo.hidden=false;prepared=null;
    for(const p of plan)if(p.rich&&p.field==='description'){
     const text=p.backup();
     if(text.trim())try{await preserve(p.nodes[0],text);}catch(e){throw Error('Форма заполнена, но черновик описания не сохранён. '+e.message);}
    }
    status.textContent='Шаблон вставлен в форму. Проверьте поля и сохраните штатной кнопкой Jira.';
   }));fillAction.className='primary';fillAction.disabled=!form;replaceLabel.hidden=!form;let undoPlan,undoContext;
   const undo=button(templates,'Отменить заполнение',()=>action(async()=>{if(account()!==owner||!usable(target)||context(target)!==undoContext)throw Error('Форма или пользователь изменились.');JbpComposerFields.apply(form,undoPlan);undoPlan=null;undo.hidden=true;prepared=null;status.textContent='Предыдущие значения полей восстановлены.';}));undo.hidden=true;
   showSection(activeSection);
   if(inline){
    vars.after(previewAction,replaceLabel,fillAction,undo);templates.append(editor);
    refreshForm=()=>{const selected=pick.value;pick.replaceChildren();node('option','Выберите шаблон…',pick).value='';for(const t of data.templates.filter(t=>JbpComposer.matches(t,formContext())))node('option',t.name,pick).value=t.id;if([...pick.options].some(o=>o.value===selected))pick.value=selected;prepared=null;templatePreview.value='';templatePreview.parentElement.hidden=true;status.textContent='Проект или тип изменился. Выберите подходящий шаблон и повторите предпросмотр.';};
   }
  }
  if(inline)globalThis.JbpJiraUI?.surface(root);else if(globalThis.JbpJiraUI)JbpJiraUI.dialog(dialog).show();else dialog.showModal();await action(render);if(inline)dialog.querySelector('[data-composer-section=templates] select')?.focus({preventScroll:true});
 }
 const toolbar=node('div',undefined,document.body);toolbar.dataset.jbpComposer='';const root=toolbar.attachShadow({mode:'open'});node('style',':host{position:fixed;bottom:8px;left:8px;z-index:500}button{font:12px system-ui;padding:7px;border-radius:5px}',root);button(root,'Локальные черновики и шаблоны',()=>library());globalThis.JbpCompactPanel?.registerToolbar(toolbar);
 let queued=false;function scan(){queued=false;if(opened&&(!openedHost?.isConnected||(openedTarget&&!openedTarget.isConnected)))closeLibrary();for(const [el,host]of attached)if(!el.isConnected){editorResize.unobserve(el);host.cleanup?.();host.remove();attached.delete(el);}if(account()!==owner){editorResize.disconnect();toolbar.remove();document.querySelectorAll('[data-jbp-composer-editor]').forEach(n=>n.remove());if(opened)closeLibrary();return;}document.querySelectorAll(selector).forEach(attach);}
 const observer=new MutationObserver(records=>{if(!queued&&records.some(r=>(r.type==='attributes'&&r.target.matches?.(selector))||[...r.addedNodes,...r.removedNodes].some(n=>n.nodeType===1&&(n.matches?.(selector)||n.querySelector?.(selector))))){queued=true;requestAnimationFrame(scan);}});
 document.addEventListener('focusin',e=>{if(e.target.matches?.(selector))attach(e.target);});
 addEventListener('focus',scan);
 observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['data-rich-editor-active']});scan();
})();
