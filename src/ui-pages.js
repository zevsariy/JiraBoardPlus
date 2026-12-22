(() => {
 const page=location.pathname.split('/').pop().replace('.html','');document.body.dataset.uiPage=page;
 const model=JbpNavigation,editor=globalThis.JbpSettingsEditor===true;
 if(page!=='popup'&&!editor){
  document.body.classList.add('ui-shell');const nav=document.createElement('nav');nav.className='ui-nav';nav.setAttribute('aria-label','Разделы Board Plus');
  const brand=document.createElement('strong');brand.className='ui-nav-brand';brand.textContent='Board Plus';nav.append(brand);
  const mobileMenu=document.createElement('button');mobileMenu.type='button';mobileMenu.className='ui-mobile-menu';mobileMenu.textContent='Разделы';mobileMenu.setAttribute('aria-expanded','false');
  mobileMenu.onclick=()=>{const open=nav.classList.toggle('ui-mobile-open');mobileMenu.setAttribute('aria-expanded',String(open));mobileMenu.textContent=open?'Скрыть разделы':'Разделы';};nav.append(mobileMenu);
  const collapse=document.createElement('button');collapse.className='ui-nav-collapse';collapse.type='button';collapse.setAttribute('aria-label','Свернуть или развернуть меню');collapse.textContent='‹';nav.append(collapse);
  const apply=collapsed=>{document.body.classList.toggle('ui-nav-collapsed',collapsed);collapse.setAttribute('aria-expanded',String(!collapsed));collapse.textContent=collapsed?'›':'‹';};
  try{apply(localStorage.getItem('jbpNavCollapsed')==='true');}catch{}collapse.onclick=()=>{const next=!document.body.classList.contains('ui-nav-collapsed');apply(next);try{localStorage.setItem('jbpNavCollapsed',String(next));}catch{}};
  const groups=[...model.groups];
  groups.splice(1,0,model.personal);
  for(const group of groups){const section=document.createElement('div');section.className='ui-nav-group';const heading=document.createElement('span');heading.className='ui-nav-group-title';heading.textContent=group.title;section.append(heading);for(const [id,title]of group.items){const a=document.createElement('a');a.href=id+'.html';a.title=title;a.setAttribute('aria-label',title);a.append(model.icon(id));const label=document.createElement('span');label.textContent=title;a.append(label);if(id===(page==='restore'?'settings':page))a.setAttribute('aria-current','page');section.append(a);}nav.append(section);}document.querySelector('.top')?.after(nav);
  document.querySelectorAll('.top .actions button').forEach(button=>{if(['report','metrics','tools'].includes(button.id))button.hidden=true;});
  const settingsLinks={control:['risk-rules','Правила команды'],metrics:['sprints','Настройки метрик'],roadmap:['roadmap','Иерархия и поля'],tools:['team-profile','Профиль команды'],diagnostics:['performance','Обновление и лимиты']};
  if(settingsLinks[page]){const [anchor,label]=settingsLinks[page],link=document.createElement('a');link.href='settings.html#'+anchor;link.className='ui-context-settings';link.textContent=label;document.querySelector('.top')?.append(link);}
  const main=document.querySelector('main');if(main){main.id||='ui-main';const skip=document.createElement('a');skip.href='#'+main.id;skip.className='ui-skip';skip.textContent='Перейти к содержимому';document.body.prepend(skip);main.tabIndex=-1;}
 }
 if(page==='popup'){
  const menu=document.querySelector('.menu');for(const group of model.groups){const section=document.createElement('section');section.className='popup-nav-group';section.setAttribute('aria-label',group.title);const heading=document.createElement('h2');heading.textContent=group.title;section.append(heading);for(const [id,title]of group.items){const button=document.getElementById(id==='settings'?'open-settings':id);if(!button)continue;button.replaceChildren(model.icon(id),document.createTextNode(title));button.classList.toggle('primary',id==='control');section.append(button);}menu.insertBefore(section,menu.querySelector('.donate-link'));}
 }
 if(globalThis.JbpFormsMount)JbpFormsMount(document);
 const region=document.createElement('div');region.className='ui-toast-region';region.setAttribute('aria-live','polite');document.body.append(region);let timeout,lastToast='';
 function toast(text,kind){if(text===lastToast)return;lastToast=text;clearTimeout(timeout);region.replaceChildren();const box=document.createElement('div');box.className='ui-toast';box.dataset.kind=kind;const message=document.createElement('span');message.textContent=text;const close=document.createElement('button');close.type='button';close.textContent='×';close.setAttribute('aria-label','Закрыть уведомление');close.onclick=()=>{region.replaceChildren();lastToast='';};box.append(message,close);region.append(box);if(kind==='success')timeout=setTimeout(()=>{region.replaceChildren();lastToast='';},6000);}
 const seen=new WeakMap();let pending;
 function scan(){for(const node of document.querySelectorAll('[role=status],#ai-status,#error,#form-error')){if(node.closest('.ui-toast-region')||node.hidden||!node.getClientRects().length)continue;const text=node.textContent.trim();if(seen.get(node)===text)continue;seen.set(node,text);node.dataset.uiLoading=String(/^(Загрузка|Модель анализирует|Подготовка снимка)/i.test(text));if(!text||text.length>600)continue;const error=/(HTTP \d|не удалось|ошибка|недоступ|отклон|не предоставлен)/i.test(text);const success=/^(Сохранено|Настройки сохранены|Анализ завершён|Заметка удалена|Снимок сохранён)/i.test(text);if(success&&!error&&node.closest('.save-bar'))continue;if(error||success)toast(text,error?'error':'success');}}
 new MutationObserver(()=>{clearTimeout(pending);pending=setTimeout(scan,100);}).observe(document.body,{childList:true,subtree:true,characterData:true});scan();
})();
