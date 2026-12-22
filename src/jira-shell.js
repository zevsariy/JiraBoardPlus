(() => {
 if(window.top!==window||globalThis.jbpShellInstalled)return;globalThis.jbpShellInstalled=true;
 let host,dispose,revision=0,button,resize,previousOverflow;
 const send=async message=>{const r=await chrome.runtime.sendMessage(message);if(!r?.ok)throw Error(r?.error||'Расширение недоступно');return r.data;};
 function close(){revision++;dispose?.();dispose=null;host?.remove();host=null;if(resize){removeEventListener('resize',resize);resize=null;}if(previousOverflow!==undefined){document.body.style.overflow=previousOverflow;previousOverflow=undefined;}button?.setAttribute('aria-expanded','false');if(globalThis.JbpCompactPanel)JbpCompactPanel.focus();else button?.focus();}
 let current='metrics';
 const sections=Object.fromEntries(JbpNavigation.groups.flatMap(g=>g.items));
 async function show(section,anchor=''){if(JbpNavigation.externalSections.includes(section)){try{await send({type:'embeddedPage',page:section+'.html'});}catch(e){console.warn(e);}return;}const seq=++revision;dispose?.();dispose=null;current=section;const root=host.shadowRoot;const status=document.createElement('p');status.setAttribute('role','status');status.textContent='Загрузка Board Plus…';const exit=document.createElement('button');exit.textContent='Вернуться в Jira';exit.onclick=close;root.replaceChildren(exit,status);
 try{const data=await send({type:'embeddedOpen',section});if(seq!==revision)return;const parsed=new DOMParser().parseFromString(data.html,'text/html');parsed.querySelectorAll('script,img').forEach(n=>n.remove());const style=document.createElement('style');style.textContent=data.css+'\n:host{display:block;overflow:auto;background:var(--ui-bg);color:var(--ui-text);font:14px var(--ui-font)}main{max-width:1500px;margin:auto}.top{max-width:1500px;margin-inline:auto;box-sizing:border-box;padding:16px 24px}.top .actions button:is(#report,#metrics,#tools){display:none}.readonly-connection input{border:0!important;background:transparent!important;opacity:1!important;color:var(--ui-text)!important;padding-left:0!important}.readonly-connection>p:not([role=status]){display:none}.eyebrow{display:none}.brand h1{font-size:24px}.embedded-nav{font-size:13px}.embedded-nav~div main>nav[aria-label=Помощь]{display:none}.embedded-nav{position:sticky;top:0;z-index:30;display:flex;flex-wrap:wrap;gap:10px;align-items:center;padding:12px 24px;background:var(--ui-surface);border-bottom:1px solid var(--ui-line)}.embedded-destinations{display:flex;flex-wrap:wrap;gap:6px;align-items:center;min-width:0}.embedded-destinations+.embedded-destinations{border-inline-start:1px solid var(--ui-line);padding-inline-start:12px}.embedded-group-title{font-size:12px;color:var(--ui-muted);white-space:nowrap;margin-inline-end:4px}.embedded-nav button{max-width:100%;white-space:normal}.embedded-nav button:focus-visible{outline:2px solid var(--ui-primary);outline-offset:2px}.rm-timeline svg rect[fill=\"#edf5f6\"],.rm-timeline svg rect[fill=\"#eaf4f5\"]{fill:var(--ui-container)}.rm-timeline svg line[stroke=\"#e3eaf0\"]{stroke:var(--ui-line)}.embedded-nav button[aria-current=page]{font-weight:700;border-bottom:2px solid var(--ui-primary)!important}';
 style.textContent+=`
 .embedded-nav{padding:8px 16px;gap:8px;box-sizing:border-box}
 .embedded-nav button{font:inherit;min-height:32px;border-radius:3px}
 .embedded-nav button[aria-current=page]{background:var(--ui-container);color:var(--ui-text)}
 .embedded-nav .embedded-toggle{display:none}
 .embedded-nav .embedded-open-current{color:var(--ui-primary);background:transparent}
 .embedded-nav button:hover{background:var(--ui-hover)}
 @media(max-width:1050px),(max-height:520px){
   .embedded-nav{padding:8px;max-height:75vh;overflow:auto;overscroll-behavior:contain}
   .embedded-nav .embedded-toggle{display:flex;align-items:center;gap:6px;min-width:0;flex:1;justify-content:space-between}
   .embedded-toggle span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
   .embedded-toggle:after{content:"";width:6px;height:6px;border:solid currentColor;border-width:0 2px 2px 0;transform:rotate(45deg);margin:0 3px 4px;flex:none}
   .embedded-toggle[aria-expanded=true]:after{transform:rotate(225deg);margin:4px 3px 0}
   .embedded-nav .embedded-toggle[aria-expanded=false]~*{display:none}
   .embedded-nav .embedded-destinations{width:100%;border:0;border-top:1px solid var(--ui-line);padding:8px 0 0}
   .embedded-nav .embedded-group-title{width:100%;font-weight:600}
   .embedded-destinations button{background:transparent}
 }
 `;
 root.replaceChildren(style);const nav=document.createElement('nav');nav.className='embedded-nav';nav.setAttribute('aria-label','Разделы Board Plus');const toggle=document.createElement('button'),title=document.createElement('span');
 toggle.type='button';
 toggle.className='embedded-toggle';
 title.textContent='Разделы · '+sections[section];
 toggle.append(title);
 toggle.setAttribute('aria-expanded','false');
 const collapse=()=>{
   toggle.setAttribute('aria-expanded','false');
   if(toggle.getClientRects().length)toggle.focus({preventScroll:true});
 };
 toggle.onclick=()=>toggle.setAttribute('aria-expanded',String(toggle.getAttribute('aria-expanded')!=='true'));
 nav.addEventListener('keydown',event=>{
   if(event.key==='Escape' && toggle.getClientRects().length && toggle.getAttribute('aria-expanded')==='true'){
     event.preventDefault();
     collapse();
   }
 });
 nav.addEventListener('focusout',event=>{
   if(event.relatedTarget && !nav.contains(event.relatedTarget))toggle.setAttribute('aria-expanded','false');
 });
 nav.append(exit,toggle);for(const external of [false,true]){const group=document.createElement('div');group.className='embedded-destinations';group.setAttribute('role','group');group.setAttribute('aria-label',external?'В новой вкладке':'Здесь, в Jira');const label=document.createElement('span');label.className='embedded-group-title';label.textContent=external?'В новой вкладке':'Здесь, в Jira';group.append(label);for(const [id,name] of Object.entries(sections)){if(JbpNavigation.externalSections.includes(id)!==external)continue;const b=document.createElement('button');b.type='button';b.textContent=name;b.dataset.destination=external?'tab':'jira';b.title=external?'Откроется в новой вкладке расширения':'Откроется здесь, внутри Jira';if(external){b.setAttribute('aria-label',name+' — в новой вкладке');const icon=document.createElement('span');icon.textContent=' ↗';icon.setAttribute('aria-hidden','true');b.append(icon);}else b.setAttribute('aria-current',id===section?'page':'false');b.onclick=()=>{if(id!==current)show(id);else collapse();};group.append(b);}nav.append(group);}const separate=document.createElement('button');separate.type='button';separate.className='embedded-open-current';separate.textContent='Этот раздел в новой вкладке ↗';separate.title=sections[section]+' — открыть в новой вкладке расширения';separate.onclick=()=>send({type:'embeddedPage',page:section+'.html'}).catch(console.warn);nav.append(separate);const content=document.createElement('div');content.append(...parsed.body.childNodes);root.append(nav,content);host.scrollTop=0;
 const scrollAnchor=id=>{if(section==='settings'&&content.querySelector('main')?.jbpSettingsCenter){content.querySelector('main').jbpSettingsCenter.reveal(id);}let decoded;try{decoded=decodeURIComponent(id);}catch{return;}const target=content.querySelector('[id="'+CSS.escape(decoded)+'"]');if(!target)return;for(let parent=target.parentElement;parent&&parent!==content;parent=parent.parentElement)if(parent.tagName==='DETAILS')parent.open=true;target.scrollIntoView();host.scrollTop-=nav.offsetHeight+12;};
 content.addEventListener('click',e=>{const a=e.target.closest?.('a');if(!a)return;const href=a.getAttribute('href')||'';if(href.startsWith('#')){e.preventDefault();scrollAnchor(href.slice(1));return;}const match=/^(help|metrics|report|roadmap|tools|settings|onboarding|control|diagnostics|restore|personal-workspace|issue-library)\.html(?:#(.*))?$/.exec(href);if(!match)return;e.preventDefault();if(['onboarding','restore','personal-workspace','issue-library'].includes(match[1]))send({type:'embeddedPage',page:match[1]+'.html'}).catch(console.warn);else show(match[1],match[2]||'');});
 const removers=[];let dead=false;const watch=(target,type,fn,opts)=>{target.addEventListener(type,fn,opts);removers.push(()=>target.removeEventListener(type,fn,opts));};
 const scoped=new Proxy(document,{get(target,key){if(key==='getElementById')return id=>content.querySelector('#'+CSS.escape(id));if(key==='querySelector')return selector=>content.querySelector(selector);if(key==='querySelectorAll')return selector=>content.querySelectorAll(selector);if(key==='fullscreenElement')return root.fullscreenElement;if(key==='activeElement')return root.activeElement;if(key==='documentElement')return host;if(key==='addEventListener')return(type,fn,opts)=>watch(['keydown','keyup','keypress'].includes(type)?root:target,type,fn,opts);const value=Reflect.get(target,key,target);return typeof value==='function'?value.bind(target):value;}});
 const trackedEvents={addListener(fn){chrome.storage.onChanged.addListener(fn);removers.push(()=>chrome.storage.onChanged.removeListener(fn));},removeListener:fn=>chrome.storage.onChanged.removeListener(fn)};
 const rpc=async message=>{if(dead)throw Error('Раздел закрыт');const result=await chrome.runtime.sendMessage(message);if(dead)throw Error('Раздел закрыт');return result;};
 const local={get:keys=>send({type:'embeddedRoadmapStore',op:'get',keys}),set:values=>send({type:'embeddedRoadmapStore',op:'set',values}),remove:key=>send({type:'embeddedRoadmapStore',op:'remove',key})};
 const api={...chrome,storage:{local,onChanged:trackedEvents},runtime:{...chrome.runtime,sendMessage:m=>rpc(m.type==='fields'?{type:'embeddedReport',command:{type:'fields'}}:m.type==='connectionGet'?{type:'embeddedConnection'}:m.type==='tools'?{type:'embeddedTools',command:m}:m.type==='boardPrefsSet'?{type:'embeddedPrefs',prefs:m.prefs,patch:m.patch}:m)},tabs:{create:({url})=>send({type:'embeddedPage',page:url.split('/').pop()})}};
 const win=new Proxy(window,{get(target,key){if(key==='addEventListener')return(type,fn,opts)=>watch(target,type,fn,opts);const value=Reflect.get(target,key,target);return typeof value==='function'?value.bind(target):value;}});
 let cleanup;if(globalThis.JbpUI)JbpUI.native=true;
 if(section==='help'){cleanup=globalThis.JbpFormsMount?.(content);}
 else if(section==='metrics'){const store={get:key=>send({type:'embeddedStore',op:'get',key}),set:async values=>{for(const [key,value]of Object.entries(values))await send({type:'embeddedStore',op:'set',key,value});}};cleanup=JbpMetricsMount(scoped,{embedded:true,search:'',store});}
 else if(section==='report')cleanup=JbpReportsMount(scoped,{embedded:true});
 else if(section==='roadmap')cleanup=JbpRoadmapMount(scoped,api,win);
 else if(section==='tools')cleanup=JbpToolsMount(scoped,api,win);
 else if(section==='settings'){
  cleanup=JbpSettingsMount(scoped,api,win,{embedded:true,openRoadmap:()=>show('roadmap','rm-config'),openSettings:id=>send({type:'embeddedPage',page:'settings.html#'+id})});
  const secure=(label,anchor='connection')=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.title='Откроется в новой вкладке расширения';b.className='primary';b.onclick=()=>send({type:'embeddedPage',page:'settings.html#'+anchor}).catch(console.warn);return b;};
  const connection=content.querySelector('#connection-form');connection.classList.add('readonly-connection');connection.querySelectorAll('input,button').forEach(n=>n.disabled=true);connection.querySelectorAll('button').forEach(n=>n.hidden=true);connection.onsubmit=e=>{e.preventDefault();send({type:'embeddedPage',page:'settings.html'}).catch(console.warn);};connection.append(secure('Изменить подключение ↗'));
  const ai=content.querySelector('#ai-form');ai.replaceChildren(secure('Настроить модель и ключ ИИ ↗','ai'));
 }
 dispose=()=>{dead=true;cleanup?.();for(const remove of removers)remove();};
 exit.focus();if(anchor)scrollAnchor(anchor);
 }catch(e){if(seq===revision){status.textContent=e.message;if(!status.isConnected)root.append(status);}}
 }
 function open(){globalThis.JbpCompactPanel?.dismiss();if(host){close();return;}host=document.createElement('div');host.id='jbp-workspace';host.style.cssText='position:fixed;left:0;right:0;bottom:0;z-index:2900;background:var(--ui-bg,#fff);';host.attachShadow({mode:'open'});for(const type of ['keydown','keyup','keypress'])host.shadowRoot.addEventListener(type,e=>e.stopPropagation());document.body.append(host);previousOverflow=document.body.style.overflow;document.body.style.overflow='hidden';button?.setAttribute('aria-expanded','true');resize=()=>{if(host)host.style.top=Math.max(0,document.querySelector('#header, .aui-header')?.getBoundingClientRect().bottom||40)+'px';};resize();addEventListener('resize',resize);show(current);}
 globalThis.JbpShell={openSection(section){if(!Object.hasOwn(sections,section))return;if(JbpNavigation.externalSections.includes(section))return send({type:'embeddedPage',page:section+'.html'});if(host){show(section);globalThis.JbpCompactPanel?.dismiss();}else{current=section;open();}}};
 function install(){const menu=document.querySelector('#header .aui-header-primary .aui-nav, .aui-header-primary .aui-nav');if(!menu||button?.isConnected)return;for(const [id,title]of Object.entries(sections)){const li=document.createElement('li');li.dataset.jbpSection=id;if(id==='metrics')li.id='jbp-menu-entry';const action=document.createElement('a');action.href='#';action.textContent=title+(JbpNavigation.externalSections.includes(id)?' ↗':'');action.setAttribute('role','button');action.setAttribute('aria-label',title+(JbpNavigation.externalSections.includes(id)?' — в новой вкладке':''));action.title=JbpNavigation.externalSections.includes(id)?'Откроется в новой вкладке':'Откроется здесь, в Jira';action.onclick=e=>{e.preventDefault();globalThis.JbpShell.openSection(id);};li.append(action);menu.append(li);if(id==='metrics')button=action;globalThis.JbpCompactPanel?.registerToolbar(li);}}

 install();let queued=false;new MutationObserver(()=>{if(queued)return;queued=true;queueMicrotask(()=>{queued=false;install();});}).observe(document.querySelector('#header')||document.body,{childList:true,subtree:true});
 addEventListener('popstate',()=>{if(host)close();});addEventListener('pagehide',()=>{if(host)close();});
})();
