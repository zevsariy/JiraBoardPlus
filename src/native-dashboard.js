/* Native Jira Server/DC dashboard: visual geometry only; never move gadget nodes. */
(()=>{
 if(window.top!==window||globalThis.jbpNativeDashboardUI)return;globalThis.jbpNativeDashboardUI=true;
 const C=JbpNativeDashboard,el=(tag,text)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;return n;};
 let identity='',account='',dashboard='',key='',saved=C.profile(),draft=null,inventory=null,host,root,style,loading=false,busy=false,notice='',generation=0,timer,drag,stopped=false;
 const controls=new Map(),marked=new Set();
 const css=':host{display:block;font:13px/1.5 system-ui,sans-serif;color:#172b4d}*{box-sizing:border-box}button,select{font:inherit;padding:5px 8px;border:1px solid #b3bac5;border-radius:4px;background:#fff;color:#172b4d}button{cursor:pointer}button:hover{background:#ebf2ff}button:disabled{opacity:.5;cursor:default}button:focus-visible,select:focus-visible,input:focus-visible{outline:2px solid #0052cc;outline-offset:2px}.bar{background:#f4f5f7;border:1px solid #dfe1e6;border-radius:6px;padding:10px;margin:12px 0;display:flex;gap:8px;align-items:center;flex-wrap:wrap}.hint{flex-basis:100%;margin:0;color:#505f79}.actions{display:flex;gap:6px;align-items:center;flex-wrap:wrap;padding:6px;background:#e9f2ff;border:1px solid #85b8ff;border-radius:4px}label{display:flex;align-items:center;gap:4px}.handle{touch-action:none;cursor:grab}.list{flex-basis:100%;margin:0;padding-left:24px}.list button{margin:2px 4px}.status{flex-basis:100%;margin:0}.title{font-weight:600}';
 function shadow(node){const r=node.attachShadow({mode:'open'});r.append(el('style',css));for(const t of ['keydown','keyup','keypress','mousedown','click'])r.addEventListener(t,e=>e.stopPropagation());return r;}
 function button(text,fn){const b=el('button',text);b.type='button';b.disabled=busy;b.addEventListener('click',fn);return b;}
 function scope(){const user=document.querySelector('meta[name="ajs-remote-user"]')?.content?.trim()||'',id=C.dashboardId(location.href,document.querySelector('meta[name="ajs-dashboard-id"]')?.content?.trim()||'');return user&&id?{user,id,identity:location.origin+location.pathname+'|'+user+'|'+id}:null;}
 function inspect(){
  const area=document.querySelector('#dashboard-content');if(!area||document.querySelector('#dashboard.initializing'))return null;
  const layouts=[...area.children].filter(n=>n.matches('.layout')),nodes=[...area.children].filter(n=>n.matches('.gadget[id$="-renderbox"]'));
  if(layouts.length!==1||!nodes.length||nodes.length>100)return null;
  const placeholders=[...layouts[0].querySelectorAll(':scope > ul.column > li.gadget[id^="rep-"]')],ids=new Set();
  if(placeholders.length!==nodes.length||layouts[0].querySelectorAll('.gadget').length!==nodes.length)return null;
  const rows=[];for(const node of nodes){const id=node.getAttribute('data-id');if(!C.validId(id)||node.id!==`gadget-${id}-renderbox`||ids.has(id)||!node.querySelector('.dashboard-item-header')||!placeholders.some(p=>p.id==='rep-'+id))return null;ids.add(id);const rect=node.getBoundingClientRect();rows.push({id,node,title:node.querySelector('.dashboard-item-title')?.textContent?.trim().slice(0,150)||'Гаджет '+id,rect,width:[4,6,8,12].reduce((a,b)=>Math.abs(b-rect.width/Math.max(1,area.clientWidth)*12)<Math.abs(a-rect.width/Math.max(1,area.clientWidth)*12)?b:a,6)});}
  rows.sort((a,b)=>Math.abs(a.rect.top-b.rect.top)>10?a.rect.top-b.rect.top:a.rect.left-b.rect.left);
  return {area,layout:layouts[0],rows};
 }
 function same(a,b){if(!a||!b)return a===b;return a?.area===b?.area&&a?.layout===b?.layout&&a?.rows.length===b?.rows.length&&a?.rows.every(x=>b.rows.some(y=>x.id===y.id&&x.node===y.node&&x.title===y.title));}
 function clearGeometry(){finishDrag();inventory?.area.removeAttribute('data-jbp-native-layout');for(const node of marked)node.removeAttribute('data-jbp-native-item');marked.clear();document.querySelectorAll('[data-jbp-native-layout]').forEach(n=>n.removeAttribute('data-jbp-native-layout'));for(const node of controls.values())node.remove();controls.clear();style?.remove();style=null;}
 function paint(){
  const p=draft||saved;if(!inventory||!p.enabled){clearGeometry();return;}
  const ids=new Set(inventory.rows.map(x=>x.node));for(const node of marked)if(!ids.has(node)){node.removeAttribute('data-jbp-native-item');marked.delete(node);}
  inventory.area.setAttribute('data-jbp-native-layout','renderbox');for(const row of inventory.rows){row.node.setAttribute('data-jbp-native-item',row.id);marked.add(row.node);}
  if(!style){style=el('style');style.dataset.jbpDashboardStyle='';document.head.append(style);}
  const items=C.reconcile(p,inventory.rows).items,geometry=C.layout({...p,items},inventory.rows.map(x=>x.id));
  style.textContent=`[data-jbp-native-layout="renderbox"]{display:grid!important;grid-template-columns:${geometry.tracks.map(f=>`${f*100}%`).join(' ')}!important;gap:16px 0!important;align-items:start!important;position:relative!important;height:auto!important;min-height:0!important;width:auto!important}
  [data-jbp-native-layout="renderbox"]>.layout{position:absolute!important;top:0!important;left:0!important;width:100%!important;visibility:hidden!important;pointer-events:none!important}
  [data-jbp-native-layout]>[data-jbp-native-item]{position:relative!important;inset:auto!important;float:none!important;width:auto!important;min-width:0!important;max-width:none!important;height:auto!important;margin:0!important;transform:none!important;align-self:start!important}
  [data-jbp-native-item]>.gadget-container,[data-jbp-native-item]>.dashboard-item-frame{width:100%!important;max-width:100%!important}
  [data-jbp-native-item] iframe{width:100%!important;max-width:100%!important}
  [data-jbp-native-item] .maximize{display:none!important}
  [data-jbp-native-item][data-jbp-drop]{outline:3px solid #0052cc!important;outline-offset:3px}
  ${geometry.items.map((x,i)=>`[data-jbp-native-layout]>[data-jbp-native-item="${x.id}"]{order:${i}!important;margin-left:${16*x.start/x.columns}px!important;margin-right:${16*(1-(x.start+x.width)/x.columns)}px!important;grid-row:${x.row}!important;grid-column:${x.columnStart} / ${x.columnEnd}!important}`).join('\n')}
  @media(max-width:800px){[data-jbp-native-layout]>[data-jbp-native-item]{grid-column:1 / -1!important;grid-row:auto!important;margin:0!important}}`;
  for(const [id,node]of controls)if(!draft||!inventory.rows.some(r=>r.id===id&&r.node===node.parentNode)){node.remove();controls.delete(id);}
  if(draft)for(const row of inventory.rows){if(controls.has(row.id))continue;const h=el('div');h.dataset.jbpDashboardControl='';h.dataset.gadgetId=row.id;const r=shadow(h),bar=el('div');bar.className='actions';
   const handle=button('⠿ Переместить',()=>{});handle.className='handle';handle.setAttribute('aria-label','Переместить '+row.title);handle.title='Перетащите на другой гаджет. С клавиатуры используйте кнопки выше/ниже.';handle.addEventListener('pointerdown',e=>startDrag(e,row.id,handle));bar.append(handle,button('↑',()=>step(row.id,-1)),button('↓',()=>step(row.id,1)));bar.children[1].setAttribute('aria-label','Выше '+row.title);bar.children[2].setAttribute('aria-label','Ниже '+row.title);
   const size=el('select');size.setAttribute('aria-label','Ширина '+row.title);size.addEventListener('change',()=>change(row.id,{width:Number(size.value)}));bar.append(size);
   const label=el('label','С новой строки'),check=el('input');check.type='checkbox';check.addEventListener('change',()=>change(row.id,{newRow:check.checked}));label.prepend(check);bar.append(label);r.append(bar);row.node.prepend(h);controls.set(row.id,h);
  }
  for(const item of items){const r=controls.get(item.id)?.shadowRoot;if(!r)continue;const select=r.querySelector('select');if(select.dataset.columns!==String(item.columns)){select.replaceChildren();for(let i=1;i<=item.columns;i++){const option=el('option',i===item.columns?'Весь ряд':i+' / '+item.columns+' ряда');option.value=i;select.append(option);}select.dataset.columns=String(item.columns);}select.value=String(item.width);r.querySelector('input').checked=item.newRow;for(const n of r.querySelectorAll('button,select,input'))n.disabled=busy;}
 }
 function change(id,patch){if(!draft||busy)return;draft.items=draft.items.map(x=>x.id===id?{...x,...patch}:x);paint();render();}
 function step(id,delta){if(!draft||busy)return;const visible=draft.items.filter(x=>inventory.rows.some(r=>r.id===x.id)),i=visible.findIndex(x=>x.id===id),j=i+delta;if(i<0||j<0||j>=visible.length)return;draft=C.move(draft,id,delta<0?visible[j].id:visible[j+1]?.id);paint();render();}
 function finishDrag(){if(!drag)return;drag.overlay.remove();try{drag.handle.releasePointerCapture(drag.pointer);}catch{}drag.handle.removeEventListener('pointermove',drag.move);drag.handle.removeEventListener('pointerup',drag.up);drag.handle.removeEventListener('pointercancel',drag.cancel);window.removeEventListener('keydown',drag.escape,true);document.querySelectorAll('[data-jbp-drop]').forEach(n=>n.removeAttribute('data-jbp-drop'));drag=null;}
 function startDrag(e,id,handle){
  if(!draft||busy||e.button!==0)return;e.preventDefault();e.stopPropagation();finishDrag();const overlay=el('div');overlay.dataset.jbpDashboardControl='';overlay.style.cssText='position:fixed;inset:0;z-index:2147483647;cursor:grabbing;background:transparent';document.body.append(overlay);handle.setPointerCapture(e.pointerId);
  drag={id,handle,overlay,pointer:e.pointerId,target:null,after:false};
  drag.move=event=>{if(!drag)return;drag.target=null;for(const row of inventory.rows){row.node.removeAttribute('data-jbp-drop');const b=row.node.getBoundingClientRect();if(row.id!==id&&event.clientX>=b.left&&event.clientX<=b.right&&event.clientY>=b.top&&event.clientY<=b.bottom){drag.target=row.id;drag.after=event.clientY>b.top+b.height/2;row.node.setAttribute('data-jbp-drop','');}}};
  drag.up=()=>{const d=drag;if(d?.target&&draft){const visible=draft.items.filter(x=>inventory.rows.some(r=>r.id===x.id)&&x.id!==id),i=visible.findIndex(x=>x.id===d.target);draft=C.move(draft,id,d.after?visible[i+1]?.id:d.target);}finishDrag();paint();render();};drag.cancel=()=>finishDrag();drag.escape=event=>{if(event.key==='Escape'){event.preventDefault();event.stopImmediatePropagation();finishDrag();}};
  handle.addEventListener('pointermove',drag.move);handle.addEventListener('pointerup',drag.up);handle.addEventListener('pointercancel',drag.cancel);window.addEventListener('keydown',drag.escape,true);
 }
 function render(){
  if(!host){host=el('div');host.dataset.jbpDashboardControl='';host.id='jbp-native-dashboard';root=shadow(host);}
  const area=document.querySelector('#dashboard-content');if(area&&host.nextSibling!==area)area.before(host);if(!host.isConnected)return;
  const focused=root.activeElement,focusText=focused?.textContent,focusId=focused?.closest('li')?.dataset.id||'';
  root.querySelector('.bar')?.remove();const bar=el('section');bar.className='bar';bar.setAttribute('aria-label','Личная раскладка Jira');bar.append(el('strong','JBP · Личная раскладка'));
  if(!account||!dashboard)bar.append(el('p','Нужны пользователь Jira и стабильный ID дашборда. Раскладка не изменена.'));
  else if(loading)bar.append(el('p','Загрузка локальной раскладки…'));
  else if(!inventory)bar.append(el('p','Ожидается классический дашборд Jira Server/Data Center. Для этой разметки раскладка не применяется.'));
  else{
   if(draft){bar.append(button('Сохранить',()=>persist(draft)),button('Отменить',()=>{draft=null;notice='Изменения отменены.';paint();render();}));}
   else{bar.append(button('Настроить раскладку',()=>{draft=C.reconcile({...saved,enabled:true},inventory.rows);notice='Редактирование: сохраните результат или отмените изменения.';paint();render();}));if(saved.items.length)bar.append(button(saved.enabled?'Вид Jira':'Включить личную',()=>persist({...saved,enabled:!saved.enabled})));}
   bar.append(button('Перечитать сохранённое',()=>load(true)));
   const hint=el('p','Только в этом браузере для вашего пользователя и этого дашборда. Общая раскладка Jira не меняется. Гаджеты обновляются по своим штатным правилам.');hint.className='hint';bar.append(hint);
   if(draft){const rowSettings=el('div');rowSettings.className='hint';const rows=C.layout(draft,inventory.rows.map(x=>x.id)).rows;rows.forEach((row,i)=>{const label=el('label','Ряд '+(i+1)+' · колонок '),select=el('select');select.setAttribute('aria-label','Колонки ряда '+(i+1));select.disabled=busy;for(let n=1;n<=12;n++){const option=el('option',String(n));option.value=n;select.append(option);}select.value=String(row.columns);select.addEventListener('change',()=>{draft=C.setColumns(draft,row.items[0].id,Number(select.value),inventory.rows.map(x=>x.id));paint();render();root.querySelector('[aria-label="Колонки ряда '+(i+1)+'"]')?.focus({preventScroll:true});});label.append(select);rowSettings.append(label);});bar.append(rowSettings,el('p','Ширина задаётся в колонках своего ряда. При переполнении или смене числа колонок начинается следующий ряд.'));
   const list=el('ol');list.className='list';for(const item of draft.items){const row=inventory.rows.find(x=>x.id===item.id);if(!row)continue;const li=el('li',row.title+' ');li.dataset.id=item.id;li.append(button('Выше',()=>step(item.id,-1)),button('Ниже',()=>step(item.id,1)),button('К гаджету',()=>{row.node.scrollIntoView({block:'center',behavior:'smooth'});controls.get(item.id)?.shadowRoot.querySelector('button')?.focus({preventScroll:true});}));list.append(li);}bar.append(list);}
  }
  const status=el('p',notice);status.className='status';status.setAttribute('role','status');bar.append(status);root.append(bar);if(focusText)[...bar.querySelectorAll('button')].find(n=>n.textContent===focusText&&(n.closest('li')?.dataset.id||'')===focusId)?.focus({preventScroll:true});
 }
 async function send(op,value){const s=scope();if(s?.identity!==identity)throw Error('Дашборд или пользователь изменился.');const response=await chrome.runtime.sendMessage({type:'nativeDashboard',op,account,dashboard,revision:saved.revision,value});if(scope()?.identity!==s.identity)throw Error('Дашборд или пользователь изменился.');if(!response?.ok)throw Error(response?.error||'Расширение недоступно. Перезагрузите страницу.');return response.data;}
 async function load(explicit=false){if(busy)return;const token=++generation;loading=true;if(explicit)draft=null;render();try{const data=await send('get');if(token!==generation)return;key=data.key;saved=C.profile(data.profile);notice=explicit?'Сохранённая раскладка прочитана.':saved.enabled?'Применена ваша личная раскладка.':'Используется раскладка Jira.';}catch(e){if(token===generation)notice=e.message;}finally{if(token===generation){loading=false;paint();render();}}}
 async function persist(value){if(busy||loading)return;const token=generation;busy=true;paint();render();try{const data=await send('set',value);if(token!==generation)return;saved=C.profile(data.profile);key=data.key;draft=null;notice=saved.enabled?'Личная раскладка сохранена.':'Восстановлен вид Jira. Личная раскладка сохранена для повторного включения.';}catch(e){if(token===generation)notice=e.message;}finally{if(token===generation){busy=false;paint();render();}}}
 function scan(){
  if(stopped)return;const s=scope();if((s?.identity||'')!==identity){generation++;clearGeometry();saved=C.profile();draft=null;key='';loading=false;busy=false;account=s?.user||'';dashboard=s?.id||'';identity=s?.identity||'';notice='';inventory=inspect();render();if(s)void load();return;}
  const next=inspect();if(!same(inventory,next)){clearGeometry();inventory=next;if(draft&&inventory){try{draft=C.reconcile(draft,inventory.rows);}catch(e){draft=null;notice=e.message;}}paint();render();}
  if(host&&!host.isConnected)render();
 }
 function schedule(){if(!stopped){clearTimeout(timer);timer=setTimeout(scan,80);}}
 const observer=new MutationObserver(records=>{if(records.some(r=>r.type==='attributes'?r.target.matches('meta[name="ajs-remote-user"],meta[name="ajs-dashboard-id"],#dashboard,#dashboard-content,.gadget,.layout,ul.column'):!r.target.closest?.('[data-jbp-dashboard-control],[data-jbp-dashboard-style]')&&[...r.addedNodes,...r.removedNodes].some(n=>n.nodeType===1&&!n.matches('[data-jbp-dashboard-control],[data-jbp-dashboard-style]'))))schedule();});
 observer.observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:['content','class','id','data-id']});
 const changed=m=>{if(m.type!=='nativeDashboardChanged'||m.key!==key||m.revision===saved.revision||busy)return;if(draft){notice='Раскладка изменена в другой вкладке. Сохранение защищено от перезаписи; перечитайте сохранённое.';render();}else void load();};chrome.runtime.onMessage.addListener(changed);
 for(const event of ['popstate','hashchange','pageshow'])window.addEventListener(event,schedule);globalThis.navigation?.addEventListener('currententrychange',schedule);
 window.addEventListener('pagehide',event=>{if(event.persisted){finishDrag();return;}generation++;stopped=true;clearTimeout(timer);observer.disconnect();clearGeometry();host?.remove();chrome.runtime.onMessage.removeListener(changed);for(const event of ['popstate','hashchange','pageshow'])window.removeEventListener(event,schedule);globalThis.navigation?.removeEventListener('currententrychange',schedule);});
 scan();render();
})();
