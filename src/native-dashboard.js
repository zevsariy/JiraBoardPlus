/* Native Jira Server/DC dashboard: visual geometry only; never move gadget nodes. */
(()=>{
 if(window.top!==window||globalThis.jbpNativeDashboardUI)return;globalThis.jbpNativeDashboardUI=true;
 const C=JbpNativeDashboard,el=(tag,text)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;return n;};
 let identity='',account='',dashboard='',key='',saved=C.profile(),draft=null,inventory=null,host,root,editor,editorRoot,style,loading=false,busy=false,notice='',generation=0,timer,drag,resizing,stopped=false;
 const dirty=()=>!!draft&&JSON.stringify({...draft,revision:0})!==JSON.stringify({...C.reconcile(saved,inventory.rows),revision:0});
 const controls=new Map(),resizeControls=new Map(),marked=new Set();
 const css=`
 :host{display:block;font:14px/1.45 var(--ui-font,system-ui);color:var(--ds-text,var(--ui-text,#172b4d));--dash-rule:var(--ds-border,var(--ui-line,#dfe1e6));--dash-bg:var(--ds-surface,var(--ui-surface,#fff));--dash-muted:var(--ds-text-subtle,var(--ui-muted,#44546f));--dash-blue:var(--ds-link,var(--ui-primary,#0052cc))}
 *{box-sizing:border-box}
 button,select,input{font:inherit;max-width:100%;min-width:0}
 button,summary{cursor:pointer}
 button:disabled{opacity:.55;cursor:default}
 :is(button,input,select,summary):focus-visible{outline:2px solid var(--ds-border-focused,var(--ui-primary,#0052cc));outline-offset:2px}
 select,input[type=number]{height:32px;padding:4px 8px;border:1px solid var(--ds-border-input,var(--dash-rule));border-radius:3px;background:var(--ds-background-input,var(--dash-bg));color:inherit}
 section.bar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:0!important;padding:12px!important}
 .bar .status,.bar .hint,.bar p{margin:0;color:var(--dash-muted);font-size:13px;overflow-wrap:anywhere}
 .bar .hint{flex-basis:100%}
 .bar .status:empty{display:none}
 .bar .status{margin:0!important;flex:0 1 auto!important}
 .bar .status.warning{color:var(--ds-text-warning,#974f0c)}
 .bar .status.error{color:var(--ds-text-danger,#ae2e24)}
 .bar label,.gadget-options label{display:flex;align-items:center;gap:8px}
 .actions{display:flex;align-items:center;gap:4px;padding:4px!important;border:0!important;border-bottom:1px solid var(--dash-rule)!important;border-radius:3px 3px 0 0!important;background:var(--ds-surface-sunken,var(--ui-soft,#f7f8f9))!important}
 .actions .handle{touch-action:none;cursor:grab;min-width:32px;padding:0!important;font-size:18px!important}
 .dimensions{margin-inline-start:auto;font-size:12px;color:var(--dash-muted);padding-inline:4px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
 .gadget-options{position:fixed;inset:auto;margin:0;padding:16px;width:min(320px,calc(100vw - 24px));max-height:calc(100dvh - 24px);overflow:auto;border:1px solid var(--dash-rule);border-radius:6px;background:var(--ds-surface-overlay,var(--dash-bg));color:inherit;box-shadow:var(--ds-shadow-overlay,0 8px 24px #091e4233)}
 .gadget-options:popover-open{display:grid;grid-template-columns:1fr auto auto;gap:12px 8px;align-items:center}
 .gadget-options strong{overflow-wrap:anywhere;min-width:0}
 .gadget-options select{grid-column:2/-1;width:116px}
 .gadget-options label{grid-column:1/-1}
 .gadget-options input[type=number]{margin-inline-start:auto;width:116px}
 .gadget-options .auto-height{grid-column:1/3;justify-self:start}
 .gadget-options .primary{grid-column:3}
 .gadget-options button:not(.primary){min-width:32px}
 .gadget-options button[aria-label]{width:32px;justify-self:end;padding-inline:4px!important}
 .gadget-options button[aria-label]:nth-child(2){grid-column:2/4;grid-row:1;margin-inline-end:40px!important}
 .gadget-options button[aria-label]:nth-child(3){grid-column:3;grid-row:1}
 .gadget-options button.primary{background:var(--ds-background-brand-bold,var(--ui-primary,#0052cc))!important;color:var(--ds-text-inverse,#fff)!important}
 .gadget-options input[type=number]{flex-shrink:0}
 @media(max-width:350px){.gadget-options select,.gadget-options input[type=number]{width:88px}.gadget-options label{flex-wrap:wrap}}
 .editor-options{font-size:14px;min-width:0}
 .editor-options>summary{color:var(--dash-blue);padding:6px 8px}
 .editor-options[open]{flex-basis:100%;border-top:1px solid var(--dash-rule);padding-top:4px;max-height:50dvh;overflow:auto}
 .editor-options[open]>summary{margin-bottom:8px}
 .editor-options .hint{display:flex;gap:12px;flex-wrap:wrap;margin:8px 0}
 .editor-options .list{padding:0;margin:12px 0 0;max-width:800px;list-style:none}
 .list li{display:flex;align-items:center;gap:4px;padding:6px 0;border-top:1px solid var(--dash-rule);flex-wrap:wrap}
 .list li span{flex:1 1 160px;overflow-wrap:anywhere}
 .bar button.primary{font-weight:600}
 @media(max-width:540px){section.bar{padding:8px!important}.list li span{flex-basis:100%}.dimensions{display:none}}
 `;
 function shadow(node){const r=node.attachShadow({mode:'open'});globalThis.JbpUI?.mount(r,true);globalThis.JbpJiraUI?.surface(r);r.append(el('style',css));for(const t of ['keydown','keyup','keypress','mousedown','click'])r.addEventListener(t,e=>e.stopPropagation());return r;}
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
 function clearGeometry(){finishDrag();finishResize(false,false);inventory?.area.removeAttribute('data-jbp-native-layout');for(const node of marked)node.removeAttribute('data-jbp-native-item');marked.clear();document.querySelectorAll('[data-jbp-native-layout]').forEach(n=>n.removeAttribute('data-jbp-native-layout'));for(const node of controls.values())node.remove();controls.clear();for(const node of resizeControls.values())node.remove();resizeControls.clear();style?.remove();style=null;}
 function paint(){
  const p=draft||saved;if(!inventory||!p.enabled){clearGeometry();return;}
  const ids=new Set(inventory.rows.map(x=>x.node));for(const node of marked)if(!ids.has(node)){node.removeAttribute('data-jbp-native-item');marked.delete(node);}
  inventory.area.setAttribute('data-jbp-native-layout','renderbox');for(const row of inventory.rows){row.node.setAttribute('data-jbp-native-item',row.id);marked.add(row.node);}
  if(!style){style=el('style');style.dataset.jbpDashboardStyle='';document.head.append(style);}
  const items=C.reconcile(p,inventory.rows).items,geometry=C.layout({...p,items},inventory.rows.map(x=>x.id));
  const headerRows=inventory.area.querySelector(':scope > .aui-page-header')?1:0;
  style.textContent=`[data-jbp-native-layout="renderbox"]{display:grid!important;grid-template-columns:${geometry.tracks.map(f=>`${f*100}%`).join(' ')}!important;gap:16px 0!important;align-items:start!important;position:relative!important;height:auto!important;min-height:0!important;width:auto!important}
  [data-jbp-native-layout="renderbox"]>.aui-page-header{grid-row:1!important;grid-column:1 / -1!important;order:-1!important;min-width:0!important}
  [data-jbp-native-layout="renderbox"]>.dashboard-shim{display:none!important}
  [data-jbp-native-layout="renderbox"]>.layout{position:absolute!important;top:0!important;left:0!important;width:100%!important;visibility:hidden!important;pointer-events:none!important}
  [data-jbp-native-layout]>[data-jbp-native-item]{position:relative!important;inset:auto!important;float:none!important;width:auto!important;min-width:0!important;max-width:none!important;height:auto!important;margin:0!important;transform:none!important;align-self:start!important}
  [data-jbp-native-item]>.gadget-container,[data-jbp-native-item]>.dashboard-item-frame{width:100%!important;max-width:100%!important}
  [data-jbp-native-item] iframe{width:100%!important;max-width:100%!important}
  [data-jbp-native-item] .maximize{display:none!important}
  [data-jbp-native-item][data-jbp-drop]{outline:3px solid #0052cc!important;outline-offset:3px}
  ${geometry.items.map((x,i)=>`[data-jbp-native-layout]>[data-jbp-native-item="${x.id}"]{order:${i}!important;margin-left:${16*x.start/x.columns}px!important;margin-right:${16*(1-(x.start+x.width)/x.columns)}px!important;grid-row:${x.row+headerRows}!important;grid-column:${x.columnStart} / ${x.columnEnd}!important}`).join('\n')}
  ${geometry.items.filter(x=>x.height!=null).map(x=>`[data-jbp-native-item="${x.id}"] .dashboard-item-content{box-sizing:border-box!important;height:${x.height}px!important;min-height:${x.height}px!important;max-height:${x.height}px!important;overflow:auto!important;overscroll-behavior:contain}
  [data-jbp-native-item="${x.id}"] .dashboard-item-content iframe{min-height:100%!important;display:block!important}
  [data-jbp-native-item="${x.id}"]>.gadget-container,[data-jbp-native-item="${x.id}"]>.dashboard-item-frame{height:auto!important;max-height:none!important}`).join('\n')}
  @media(max-width:800px){[data-jbp-native-layout]>[data-jbp-native-item]{grid-column:1 / -1!important;grid-row:auto!important;margin:0!important}}`;
  for(const [id,node]of controls)if(!draft||!inventory.rows.some(r=>r.id===id&&r.node===node.parentNode)){node.remove();controls.delete(id);}
  if(draft)for(const row of inventory.rows){if(controls.has(row.id))continue;const h=el('div');h.dataset.jbpDashboardControl='';h.dataset.gadgetId=row.id;const r=shadow(h),bar=el('div');bar.className='actions';
   const handle=button('⠿',()=>{});handle.className='handle';handle.setAttribute('aria-label','Переместить '+row.title);handle.title='Перетащите на другой гаджет или нажмите ↑ и ↓ для перемещения';
   handle.addEventListener('keydown',e=>{
    if(!drag&&['ArrowUp','ArrowDown'].includes(e.key)){
     e.preventDefault();step(row.id,e.key==='ArrowUp'?-1:1);
    }
   });handle.addEventListener('pointerdown',e=>startDrag(e,row.id,handle));const options=el('div');options.className='gadget-options';options.setAttribute('popover','auto');options.setAttribute('role','region');options.setAttribute('aria-label','Параметры '+row.title);const settings=button('Параметры',()=>{});settings.setAttribute('aria-label','Параметры '+row.title);settings.popoverTargetElement=options;const dimensions=el('span');dimensions.className='dimensions';
   bar.append(handle,settings,dimensions);
   options.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&!event.isComposing){
     event.preventDefault();event.stopPropagation();options.hidePopover();settings.focus({preventScroll:true});
    }
   });
   options.append(el('strong',row.title));options.append(button('↑',()=>step(row.id,-1)),button('↓',()=>step(row.id,1)));options.children[1].setAttribute('aria-label','Выше '+row.title);options.children[2].setAttribute('aria-label','Ниже '+row.title);
   const size=el('select');size.setAttribute('aria-label','Ширина '+row.title);size.addEventListener('change',()=>change(row.id,{width:Number(size.value)}));options.append(el('span','Ширина в ряду'),size);
   const label=el('label','Начать новый ряд'),check=el('input');check.type='checkbox';check.addEventListener('change',()=>change(row.id,{newRow:check.checked}));label.prepend(check);options.append(label);
   const heightLabel=el('label','Высота содержимого, px'),height=el('input');height.type='number';height.min='120';height.max='3000';height.step='1';height.placeholder='Авто';height.setAttribute('aria-label','Высота содержимого '+row.title);height.addEventListener('change',()=>{if(!height.checkValidity()){height.reportValidity();return;}change(row.id,{height:height.value===''?null:Number(height.value)});});heightLabel.append(height);options.append(heightLabel,button('Авто-высота',()=>{height.value='';change(row.id,{height:null});}));const done=button('Готово',()=>{options.hidePopover();settings.focus();});done.className='primary';
   options.lastElementChild.className='auto-height';
   options.append(done);h.positionOptions=()=>{
    if(!options.matches(':popover-open'))return;
    const b=settings.getBoundingClientRect(),box=row.node.getBoundingClientRect();
    const w=options.offsetWidth,h=options.offsetHeight,pad=12;
    let x=b.left,y=b.bottom+8;
    // Keep resize handles usable even with a short or narrow gadget.
    if((y+h>box.bottom-24&&x+w>box.left+box.width/2-24)||x+w>box.right-12){
     if(box.right+8+w<=innerWidth-pad)x=box.right+8;
     else if(box.bottom+8+h<=innerHeight-pad)y=box.bottom+8;
     else if(box.top-8-h>=pad)y=box.top-8-h;
     else if(box.left-8-w>=pad)x=box.left-8-w;
    }
    // A neighbouring gadget can start anywhere in a custom grid. Keep Jira's
    // header actions reachable, even when they only appear on hover.
    const clampX=v=>Math.max(pad,Math.min(v,innerWidth-w-pad));
    const left=clampX(x),bottom=innerHeight-pad;
    const blocks=[...document.querySelectorAll('[data-jbp-native-item] .dashboard-item-header,[data-jbp-native-item] .gadget-header,#jbp-dashboard-editor')]
     .map(n=>n.getBoundingClientRect()).filter(r=>r.height&&r.bottom>0&&r.top<innerHeight);
    // Preserve the active gadget's resize edges as well as Jira controls.
    blocks.push(b,
     {left:box.left,right:box.right,top:box.bottom-22,bottom:box.bottom},
     {left:box.right-12,right:box.right,top:box.top,bottom:box.bottom});
    const natural=Math.min(options.scrollHeight+2,innerHeight-2*pad);
    let best;
    for(const start of new Set([left,clampX(b.left),pad,clampX(innerWidth)])){
     const obstacles=blocks.filter(r=>r.right>start-4&&r.left<start+w+4).sort((a,b)=>a.top-b.top);
     let top=pad;
     for(const r of [...obstacles,{top:bottom+6,bottom:bottom}]){
      const end=Math.min(bottom,r.top-6),height=Math.min(natural,end-top);
      if(height>0){
       const pos=Math.max(top,Math.min(y,end-height));
       const cost=(natural-height)*20+Math.abs(pos-y)+Math.abs(start-left);
       if(!best||cost<best.cost)best={start,pos,height,cost};
      }
      top=Math.max(top,r.bottom+6);
     }
    }
    options.style.left=(best?.start??left)+'px';
    options.style.top=(best?.pos??pad)+'px';
    options.style.maxHeight=best&&best.height<natural?Math.floor(best.height)+'px':'';
   };
   options.addEventListener('toggle',()=>h.positionOptions());r.append(bar,options);row.node.prepend(h);controls.set(row.id,h);
  }
  for(const [id,node]of resizeControls)if(!draft||!inventory.rows.some(r=>r.id===id&&r.node===node.parentNode)){node.remove();resizeControls.delete(id);}
  if(draft)for(const row of inventory.rows){if(resizeControls.has(row.id))continue;const h=el('div');h.dataset.jbpDashboardControl='';h.dataset.jbpResize=row.id;h.style.cssText='position:absolute;inset:0;pointer-events:none;z-index:8';const r=shadow(h);r.append(el('style',':host{position:absolute;inset:0;pointer-events:none}.edge{min-height:0!important;padding:0!important;position:absolute;pointer-events:auto;touch-action:none;padding:0;border:0;border-radius:4px;background:color-mix(in srgb,var(--ui-primary,#0052cc) 35%,transparent);color:#fff}.edge:hover,.edge:focus-visible{background:#0052cc}.right{right:0;top:32px;bottom:22px;width:10px;cursor:ew-resize}.bottom{left:12px;right:22px;bottom:0;height:10px;cursor:ns-resize}.corner{right:0;bottom:0;width:22px;height:22px;cursor:nwse-resize}@media(max-width:800px){.right,.corner{display:none}}'));
   for(const [axis,label]of [['right','Изменить ширину'],['bottom','Изменить высоту'],['corner','Изменить ширину и высоту']]){const handle=button(axis==='corner'?'◢':'',()=>{});handle.className='edge '+axis;handle.setAttribute('aria-label',label+' '+row.title);handle.title=label+' · перетащите край; стрелки — точная настройка; Escape — отмена';handle.addEventListener('pointerdown',e=>startResize(e,row.id,axis,handle));handle.addEventListener('keydown',e=>resizeKey(e,row.id,axis));r.append(handle);}row.node.append(h);resizeControls.set(row.id,h);
  }
  for(const node of resizeControls.values())for(const b of node.shadowRoot.querySelectorAll('button'))b.disabled=busy;
  const visibleIds=items.filter(item=>controls.has(item.id)).map(item=>item.id);
  for(const item of items){const r=controls.get(item.id)?.shadowRoot;if(!r)continue;const dimensions=r.querySelector('.dimensions');
   const description=(item.width===item.columns?'Весь ряд':item.width+' из '+item.columns)+' · '+(item.height?item.height+' px':'Авто');
   if(dimensions.textContent!==description)dimensions.textContent=description;
   const select=r.querySelector('select');if(select.dataset.columns!==String(item.columns)){select.replaceChildren();for(let i=1;i<=item.columns;i++){const option=el('option',i===item.columns?'Весь ряд':i+' из '+item.columns);option.value=i;select.append(option);}select.dataset.columns=String(item.columns);}select.value=String(item.width);r.querySelector('input[type=checkbox]').checked=item.newRow;const height=r.querySelector('input[type=number]');if(r.activeElement!==height&&height.validity.valid)height.value=item.height??'';for(const n of r.querySelectorAll('button,select,input'))n.disabled=busy;
   const [up,down]=r.querySelectorAll('.gadget-options button[aria-label]');
   up.disabled=busy||item.id===visibleIds[0];
   down.disabled=busy||item.id===visibleIds.at(-1);
  }
  for(const control of controls.values())control.positionOptions?.();
 }
 function change(id,patch){if(!draft||busy)return;draft.items=draft.items.map(x=>x.id===id?{...x,...patch}:x);paint();render();}
 function step(id,delta){if(!draft||busy)return;const visible=draft.items.filter(x=>inventory.rows.some(r=>r.id===x.id)),i=visible.findIndex(x=>x.id===id),j=i+delta;if(i<0||j<0||j>=visible.length)return;draft=C.move(draft,id,delta<0?visible[j].id:visible[j+1]?.id);paint();render();}
 function resizeValue(item,axis,dx,dy,baseHeight,unit){const patch={};if(axis!=='bottom')patch.width=Math.max(1,Math.min(item.columns,Math.round(item.width+dx/unit)));if(axis!=='right'&&Math.abs(dy)>=3)patch.height=Math.max(120,Math.min(3000,Math.round(baseHeight+dy)));return patch;}
 function finishResize(commit=false,repaint=true){
  if(!resizing)return;const r=resizing;resizing=null;cancelAnimationFrame(r.frame);r.overlay.remove();for(const [type,fn]of [['pointermove',r.move],['pointerup',r.up],['pointercancel',r.cancel],['lostpointercapture',r.cancel]])r.handle.removeEventListener(type,fn);window.removeEventListener('keydown',r.escape,true);window.removeEventListener('blur',r.cancel);window.removeEventListener('resize',r.cancel);try{r.handle.releasePointerCapture(r.pointer);}catch{}if(!commit&&draft)draft=r.before;if(repaint){paint();render();}
 }
 function startResize(e,id,axis,handle){
  if(!draft||busy||e.button!==0||e.isPrimary===false||axis!=='bottom'&&matchMedia('(max-width:800px)').matches)return;
  e.preventDefault();e.stopPropagation();finishDrag();finishResize(false);handle.focus({preventScroll:true});const row=inventory.rows.find(x=>x.id===id),item=draft.items.find(x=>x.id===id),content=row?.node.querySelector('.dashboard-item-content');if(!item||!content)return;
  const overlay=el('div');overlay.dataset.jbpDashboardControl='';overlay.dataset.jbpDragShield='';overlay.dataset.jbpResizeShield='';overlay.style.cssText='position:fixed;inset:0;z-index:2147483647;background:transparent;cursor:'+({right:'ew-resize',bottom:'ns-resize',corner:'nwse-resize'}[axis]);document.body.append(overlay);
  const r=resizing={id,handle,overlay,pointer:e.pointerId,before:C.profile(draft),scope:identity,frame:0,x:e.pageX,y:e.pageY,baseHeight:content.getBoundingClientRect().height,unit:(inventory.area.getBoundingClientRect().width+16)/item.columns,patch:{}};
  const apply=()=>{r.frame=0;if(resizing!==r||!draft)return;if(scope()?.identity!==r.scope){finishResize(false);return;}const next={...r.before.items.find(x=>x.id===id),...r.patch},current=draft.items.find(x=>x.id===id),input=controls.get(id)?.shadowRoot.querySelector('input[type=number]');if(input&&r.patch.height!=null)input.value=String(r.patch.height);if(current?.width===next.width&&(current.height??null)===(next.height??null))return;draft={...r.before,items:r.before.items.map(x=>x.id===id?next:x)};paint();};
  r.move=event=>{if(event.pointerId!==r.pointer)return;const dx=event.pageX-r.x,dy=event.pageY-r.y;if(!r.moved&&Math.abs(dx)<3&&Math.abs(dy)<3)return;r.moved=true;r.patch=resizeValue(item,axis,dx,dy,r.baseHeight,r.unit);if(!r.frame)r.frame=requestAnimationFrame(apply);};
  r.up=event=>{if(event.pointerId!==r.pointer)return;r.move(event);cancelAnimationFrame(r.frame);apply();finishResize(true);};r.cancel=()=>finishResize(false);r.escape=event=>{event.preventDefault();event.stopImmediatePropagation();if(event.key==='Escape')finishResize(false);};
  for(const [type,fn]of [['pointermove',r.move],['pointerup',r.up],['pointercancel',r.cancel],['lostpointercapture',r.cancel]])handle.addEventListener(type,fn);window.addEventListener('keydown',r.escape,true);window.addEventListener('blur',r.cancel);window.addEventListener('resize',r.cancel);try{handle.setPointerCapture(e.pointerId);}catch{finishResize(false);}
 }
 function resizeKey(e,id,axis){
  if(!draft||busy||resizing||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;const horizontal=e.key==='ArrowLeft'||e.key==='ArrowRight';if(horizontal&&(axis==='bottom'||matchMedia('(max-width:800px)').matches)||!horizontal&&axis==='right')return;e.preventDefault();e.stopPropagation();const item=draft.items.find(x=>x.id===id),node=inventory.rows.find(x=>x.id===id)?.node;if(!item||!node)return;const unit=(inventory.area.getBoundingClientRect().width+16)/item.columns,dx=horizontal?(e.key==='ArrowRight'?unit:-unit):0,dy=horizontal?0:(e.key==='ArrowDown'?1:-1)*(e.shiftKey?50:10);change(id,resizeValue(item,axis,dx,dy,node.querySelector('.dashboard-item-content').getBoundingClientRect().height,unit));
 }
 function finishDrag(){if(!drag)return;drag.overlay.remove();try{drag.handle.releasePointerCapture(drag.pointer);}catch{}drag.handle.removeEventListener('pointermove',drag.move);drag.handle.removeEventListener('pointerup',drag.up);drag.handle.removeEventListener('pointercancel',drag.cancel);drag.handle.removeEventListener('lostpointercapture',drag.cancel);window.removeEventListener('blur',drag.cancel);window.removeEventListener('keydown',drag.escape,true);document.querySelectorAll('[data-jbp-drop]').forEach(n=>n.removeAttribute('data-jbp-drop'));drag=null;}
 function startDrag(e,id,handle){
  if(!draft||busy||e.button!==0)return;e.preventDefault();e.stopPropagation();finishResize(false);finishDrag();const overlay=el('div');overlay.dataset.jbpDashboardControl='';overlay.dataset.jbpDragShield='';overlay.style.cssText='position:fixed;inset:0;z-index:2147483647;cursor:grabbing;background:transparent';document.body.append(overlay);handle.setPointerCapture(e.pointerId);
  drag={id,handle,overlay,pointer:e.pointerId,target:null,after:false};
  drag.move=event=>{if(!drag)return;drag.target=null;for(const row of inventory.rows){row.node.removeAttribute('data-jbp-drop');const b=row.node.getBoundingClientRect();if(row.id!==id&&event.clientX>=b.left&&event.clientX<=b.right&&event.clientY>=b.top&&event.clientY<=b.bottom){drag.target=row.id;drag.after=event.clientY>b.top+b.height/2;row.node.setAttribute('data-jbp-drop','');}}};
  drag.up=()=>{const d=drag;if(d?.target&&draft){const visible=draft.items.filter(x=>inventory.rows.some(r=>r.id===x.id)&&x.id!==id),i=visible.findIndex(x=>x.id===d.target);draft=C.move(draft,id,d.after?visible[i+1]?.id:d.target);}finishDrag();paint();render();};drag.cancel=()=>finishDrag();drag.escape=event=>{if(event.key==='Escape'){event.preventDefault();event.stopImmediatePropagation();finishDrag();}};
  handle.addEventListener('pointermove',drag.move);handle.addEventListener('pointerup',drag.up);handle.addEventListener('pointercancel',drag.cancel);handle.addEventListener('lostpointercapture',drag.cancel);window.addEventListener('blur',drag.cancel);window.addEventListener('keydown',drag.escape,true);
 }
 function render(){
  if(!host){host=el('div');host.dataset.jbpDashboardControl='';host.id='jbp-native-dashboard';root=shadow(host);globalThis.JbpCompactPanel?.mount(root,'Раскладка дашборда',{hub:true});}
  const area=document.querySelector('#dashboard')||document.querySelector('#dashboard-content');if(area&&!host.isConnected)area.before(host);if(!host.isConnected)return;
  if(!editor){editor=el('div');editor.id='jbp-dashboard-editor';editor.dataset.jbpDashboardControl='';editor.style.cssText='position:sticky;top:0;z-index:500;display:block';editorRoot=shadow(editor);editorRoot.append(el('style',':host{max-height:85vh;overflow:auto}:host([hidden]){display:none!important}.bar{padding:8px 20px!important;border-inline:0!important;border-radius:0!important;background:var(--dash-bg)!important}'));}
  if(area&&editor.nextSibling!==area)area.before(editor);const feedback=!draft&&['Личная раскладка сохранена.','Изменения отменены.'].includes(notice);editor.hidden=!draft&&!feedback;
  const wasOptionsOpen=!!editorRoot.querySelector('details[open]');const surface=draft?editorRoot:root;
  const focused=editorRoot.activeElement||root.activeElement,focusText=focused?.textContent,focusId=focused?.closest('li')?.dataset.id||'';
  root.querySelector('.bar')?.remove();editorRoot.querySelector('.bar')?.remove();const bar=el('section');bar.className='bar';bar.setAttribute('aria-label','Личная раскладка Jira');bar.append(el('strong','Личная раскладка'));
  if(!account||!dashboard)bar.append(el('p','Нужны пользователь Jira и стабильный ID дашборда. Раскладка не изменена.'));
  else if(loading)bar.append(el('p','Загрузка локальной раскладки…'));
  else if(!inventory)bar.append(el('p','Ожидается классический дашборд Jira Server/Data Center. Для этой разметки раскладка не применяется.'));
  else{
   if(draft){const save=button(busy?'Сохранение…':'Сохранить',()=>persist(draft));save.className='primary';save.disabled=busy||!dirty();bar.append(save,button('Отменить',()=>{draft=null;notice='Изменения отменены.';paint();render();globalThis.JbpCompactPanel?.focus();}));}
   else{bar.append(button('Настроить раскладку',()=>{draft=C.reconcile({...saved,enabled:true},inventory.rows);notice='';paint();render();root.querySelector('[popover]')?.hidePopover();editor.scrollIntoView({block:'start'});editorRoot.querySelector('button:enabled')?.focus({preventScroll:true});}));if(saved.items.length)bar.append(button(saved.enabled?'Вид Jira':'Включить личную',()=>persist({...saved,enabled:!saved.enabled})));}
   if(!draft)bar.append(button('Перечитать сохранённое',()=>load(true)));
   const hint=el('p',(draft?'Перетащите гаджет или потяните за его край. Escape отменяет жест. ':'')+'Раскладка сохраняется только у вас; общий дашборд Jira не меняется.');hint.className='hint';bar.append(hint);
   if(draft){const options=el('details');options.className='editor-options';options.open=wasOptionsOpen;options.append(el('summary','Ряды и порядок гаджетов'),hint,button('Перечитать сохранённое',()=>load(true)));bar.append(options);const rowSettings=el('div');rowSettings.className='hint';const rows=C.layout(draft,inventory.rows.map(x=>x.id)).rows;rows.forEach((row,i)=>{const label=el('label','Ряд '+(i+1)+' · колонок '),select=el('select');select.setAttribute('aria-label','Колонки ряда '+(i+1));select.disabled=busy;for(let n=1;n<=12;n++){const option=el('option',String(n));option.value=n;select.append(option);}select.value=String(row.columns);select.addEventListener('change',()=>{draft=C.setColumns(draft,row.items[0].id,Number(select.value),inventory.rows.map(x=>x.id));paint();render();editorRoot.querySelector('[aria-label="Колонки ряда '+(i+1)+'"]')?.focus({preventScroll:true});});label.append(select);rowSettings.append(label);});options.append(rowSettings,el('p','Ширина задаётся в колонках своего ряда. При переполнении или смене числа колонок начинается следующий ряд.'));
   const list=el('ol');list.className='list';for(const item of draft.items){const row=inventory.rows.find(x=>x.id===item.id);if(!row)continue;const li=el('li');li.append(el('span',(list.childElementCount+1)+'. '+row.title));li.dataset.id=item.id;li.append(button('Выше',()=>step(item.id,-1)),button('Ниже',()=>step(item.id,1)),button('К гаджету',()=>{options.open=false;row.node.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});controls.get(item.id)?.shadowRoot.querySelector('button')?.focus({preventScroll:true});}));list.append(li);}
   if(list.children.length){
    list.firstElementChild.querySelector('button').disabled=true;
    list.lastElementChild.querySelectorAll('button')[1].disabled=true;
   }
   options.append(list);}
  }
  const currentLayout=!loading&&inventory&&account&&dashboard
   ?(saved.enabled?'Применена ваша личная раскладка.':'Используется раскладка Jira.'):'';
  const status=el('p',feedback?currentLayout:notice||(draft?(dirty()?'Изменения ещё не сохранены.':'Раскладка не изменена.') : currentLayout));status.className='status';status.setAttribute('role','status');if(draft){
   if(notice)status.classList.add('error');
   else if(dirty())status.classList.add('warning');
   if(bar.querySelector('details'))bar.querySelector('details').before(status);else bar.append(status);
  }else bar.append(status);
  surface.append(bar);if(feedback){const message=el('section');message.className='bar';const text=el('p',notice);text.setAttribute('role','status');message.append(text,button('Закрыть сообщение',()=>{notice='';render();globalThis.JbpCompactPanel?.focus();}));editorRoot.append(message);}if(focusText)[...bar.querySelectorAll('button')].find(n=>n.textContent===focusText&&(n.closest('li')?.dataset.id||'')===focusId)?.focus({preventScroll:true});
 }
 async function send(op,value){const s=scope();if(s?.identity!==identity)throw Error('Дашборд или пользователь изменился.');const response=await chrome.runtime.sendMessage({type:'nativeDashboard',op,account,dashboard,revision:saved.revision,value});if(scope()?.identity!==s.identity)throw Error('Дашборд или пользователь изменился.');if(!response?.ok)throw Error(response?.error||'Расширение недоступно. Перезагрузите страницу.');return response.data;}
 async function load(explicit=false){if(busy)return;const token=++generation;loading=true;if(explicit)draft=null;render();try{const data=await send('get');if(token!==generation)return;key=data.key;saved=C.profile(data.profile);notice=explicit?'Сохранённая раскладка прочитана.':saved.enabled?'Применена ваша личная раскладка.':'Используется раскладка Jira.';}catch(e){if(token===generation)notice=e.message;}finally{if(token===generation){loading=false;paint();render();}}}
 async function persist(value){if(busy||loading||resizing)return;for(const control of controls.values()){const input=control.shadowRoot.querySelector('input[type=number]');if(input&&!input.checkValidity()){const options=control.shadowRoot.querySelector('[popover]');if(options&&!options.matches(':popover-open'))options.showPopover();control.positionOptions?.();input.focus();input.reportValidity();return;}}const token=generation;busy=true;paint();render();try{const data=await send('set',value);if(token!==generation)return;saved=C.profile(data.profile);key=data.key;draft=null;globalThis.JbpCompactPanel?.focus();notice=saved.enabled?'Личная раскладка сохранена.':'Восстановлен вид Jira. Личная раскладка сохранена для повторного включения.';}catch(e){if(token===generation)notice=e.message;}finally{if(token===generation){busy=false;paint();render();}}}
 function scan(){
  if(stopped)return;const s=scope();if((s?.identity||'')!==identity){generation++;clearGeometry();saved=C.profile();draft=null;key='';loading=false;busy=false;account=s?.user||'';dashboard=s?.id||'';identity=s?.identity||'';notice='';inventory=inspect();render();if(s)void load();return;}
  const next=inspect();if(!same(inventory,next)){clearGeometry();inventory=next;if(draft&&inventory){try{draft=C.reconcile(draft,inventory.rows);}catch(e){draft=null;notice=e.message;}}paint();render();}
  if(host&&!host.isConnected)render();
 }
 function schedule(){if(!stopped){clearTimeout(timer);timer=setTimeout(scan,80);}}
 const structuralSelector='#dashboard,#dashboard-content,meta[name="ajs-remote-user"],meta[name="ajs-dashboard-id"],#jbp-native-dashboard';
 const observer=new MutationObserver(records=>{if(records.some(r=>{
  if(r.type==='attributes')return r.target.matches('meta[name="ajs-remote-user"],meta[name="ajs-dashboard-id"],#dashboard,#dashboard-content,.gadget,.layout,ul.column');
  if(r.target.closest?.('[data-jbp-dashboard-control],[data-jbp-dashboard-style]'))return false;
  const inside=r.target.closest?.('#dashboard,#dashboard-content');
  return [...r.addedNodes,...r.removedNodes].some(n=>n.nodeType===1&&!n.matches('[data-jbp-dashboard-control],[data-jbp-dashboard-style]')&&(inside||n.matches(structuralSelector)||n.querySelector(structuralSelector)));
 }))schedule();});
 observer.observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:['content','class','id','data-id']});
 const changed=m=>{if(m.type!=='nativeDashboardChanged'||m.key!==key||m.revision===saved.revision||busy)return;if(draft){notice='Раскладка изменена в другой вкладке. Сохранение защищено от перезаписи; перечитайте сохранённое.';render();}else void load();};chrome.runtime.onMessage.addListener(changed);
 for(const event of ['popstate','hashchange','pageshow'])window.addEventListener(event,schedule);globalThis.navigation?.addEventListener('currententrychange',schedule);
 window.addEventListener('pagehide',event=>{if(event.persisted){finishDrag();finishResize(false);return;}generation++;stopped=true;clearTimeout(timer);observer.disconnect();clearGeometry();host?.remove();editor?.remove();chrome.runtime.onMessage.removeListener(changed);for(const event of ['popstate','hashchange','pageshow'])window.removeEventListener(event,schedule);globalThis.navigation?.removeEventListener('currententrychange',schedule);});
 const reposition=()=>{for(const control of controls.values())control.positionOptions?.();};window.addEventListener('scroll',reposition,true);window.addEventListener('resize',reposition);window.addEventListener('pagehide',e=>{if(!e.persisted){window.removeEventListener('scroll',reposition,true);window.removeEventListener('resize',reposition);}});
 scan();render();
})();
