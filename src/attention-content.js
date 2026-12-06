(() => {
 if(location.protocol!=='https:'||globalThis.__jbpAttention)return;globalThis.__jbpAttention=true;
 const account=()=>document.querySelector('meta[name="ajs-remote-user"]')?.content?.trim()||'',owner=account();if(!owner)return;
 const selector='.ghx-issue[data-issue-key],.ghx-issue-compact[data-issue-key]',valid=k=>/^[A-Z][A-Z0-9_]*-\d+$/.test(k||'');
 async function send(m){if(account()!==owner)throw Error('Пользователь изменился. Перезагрузите Jira.');const r=await chrome.runtime.sendMessage({type:'attention',account:owner,...m});if(!r?.ok)throw Error(r?.error||'Связь с расширением недоступна.');return r.data;}
 const values=card=>{const out={};for(const [k,s]of [['summary','.ghx-summary'],['status','.ghx-status']]){const n=card.querySelector(s);if(n)out[k]=(n.getAttribute('title')||n.textContent).trim().slice(0,2000);}return out;};
 function mount(parent,label,fn){const h=document.createElement('span');h.dataset.jbpAttention='';const compact=parent.matches('.ghx-issue-compact');if(compact)h.style.cssText='display:inline-flex;vertical-align:middle;position:relative;z-index:3;pointer-events:auto;max-width:100%;box-sizing:border-box';const root=h.attachShadow({mode:'open'}),style=document.createElement('style');style.textContent='button{font:12px system-ui;padding:5px 8px;margin:3px;border:1px solid #8590a2;border-radius:4px;background:#fff;color:#172b4d;cursor:pointer}span{font:12px system-ui;color:#172b4d;background:#fff}';root.append(style);const b=document.createElement('button');b.type='button';b.textContent=compact?'В очередь':label;if(compact){b.setAttribute('aria-label',label);b.title=label;}const status=document.createElement('span');status.setAttribute('role','status');root.append(b,status);for(const type of ['pointerdown','mousedown','keydown','keyup'])h.addEventListener(type,e=>e.stopPropagation());b.onclick=async e=>{e.preventDefault();e.stopPropagation();b.disabled=true;try{await fn(status);}catch(e){status.textContent=e.message;}finally{b.disabled=false;}};parent.append(h);return h;}
 const bar=document.createElement('div');bar.style.cssText='position:fixed;right:8px;bottom:48px;z-index:500';bar.dataset.jbpAttentionBar='';document.body.append(bar);
 mount(bar,'Личная очередь',()=>send({op:'open',observations:[...document.querySelectorAll(selector)].slice(0,100).map(c=>({key:c.dataset.issueKey,values:values(c)}))}));
 function issueKey(){return new URL(location.href).searchParams.get('selectedIssue')||location.pathname.match(/\/browse\/([A-Z][A-Z0-9_]*-\d+)/)?.[1];}
 mount(bar,'Закрепить открытую задачу',async status=>{const key=issueKey();if(!valid(key))throw Error('Откройте задачу или закрепите карточку.');await send({op:'pin',key,values:{}});status.textContent='В очереди';});
 const controlsQueue=new Set(),watchQueue=new Set(),observed=new WeakSet();let controlsTimer,watchTimer,held=false;
 const viewport=new IntersectionObserver(entries=>{
  for(const entry of entries)if(entry.isIntersecting&&entry.target.isConnected)controlsQueue.add(entry.target);
  scheduleControls();
 },{rootMargin:'240px'});
 function watchCard(card){if(observed.has(card)||card.querySelector('[data-jbp-attention]')||!valid(card.dataset.issueKey))return;observed.add(card);viewport.observe(card);}
 function forgetCard(card){viewport.unobserve(card);observed.delete(card);controlsQueue.delete(card);watchQueue.delete(card);}

 function scheduleWatch(){if(!watchTimer&&watchQueue.size&&!document.hidden&&!held)watchTimer=setTimeout(drainWatch,0);}
 function drainWatch(){
  watchTimer=null;if(account()!==owner){scan();return;}if(document.hidden||held)return;
  const start=performance.now();let count=0;
  while(watchQueue.size&&count<150&&performance.now()-start<4){
   const card=watchQueue.values().next().value;watchQueue.delete(card);count++;
   if(card.isConnected)watchCard(card);
  }
  scheduleWatch();
 }

 function scheduleControls(){if(!controlsTimer&&controlsQueue.size&&!document.hidden&&!held)controlsTimer=setTimeout(drainControls,0);}
 function drainControls(){
  clearTimeout(controlsTimer);controlsTimer=null;
  if(account()!==owner){scan();return;}
  if(document.hidden||held)return;
  const start=performance.now();let count=0;
  while(controlsQueue.size&&count<50&&performance.now()-start<6){
   const card=controlsQueue.values().next().value;controlsQueue.delete(card);count++;
   if(!card.isConnected||card.querySelector('[data-jbp-attention]')||!valid(card.dataset.issueKey))continue;
   forgetCard(card);mount(card,'В очередь '+card.dataset.issueKey,async status=>{await send({op:'pin',key:card.dataset.issueKey,values:values(card)});status.textContent='Закреплено';});
  }
  scheduleControls();
 }
 function scan(){
  if(account()!==owner){clearTimeout(controlsTimer);clearTimeout(watchTimer);controlsTimer=watchTimer=null;controlsQueue.clear();watchQueue.clear();viewport.disconnect();bar.remove();document.querySelectorAll('[data-jbp-attention]').forEach(n=>n.remove());return;}
  if(document.hidden)return;
  for(const card of controlsQueue)if(!card.isConnected)controlsQueue.delete(card);
  for(const card of watchQueue)if(!card.isConnected)watchQueue.delete(card);
  document.querySelectorAll(selector).forEach(card=>{if(!observed.has(card))watchQueue.add(card);});
  scheduleControls();scheduleWatch();
 }
 const hold=e=>{if(e.target.closest?.(selector))held=true;};
 const release=()=>{held=false;scheduleControls();scheduleWatch();};
 for(const type of ['pointerdown','mousedown','dragstart'])document.addEventListener(type,hold,true);
 for(const type of ['pointerup','pointercancel','mouseup','dragend','drop'])document.addEventListener(type,release,true);
 addEventListener('blur',release);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden){scan();}});

 globalThis.JbpCompactPanel?.registerToolbar(bar);
 // Release observer targets removed by Jira; moved cards are discovered again below.
 document.addEventListener('focusin',event=>{const card=event.target.closest?.(selector);if(card&&!card.querySelector('[data-jbp-attention]')){controlsQueue.add(card);drainControls();}});
 let pending=false;new MutationObserver(records=>{
  for(const record of records)for(const node of record.removedNodes)if(node.nodeType===1){if(node.matches(selector))forgetCard(node);node.querySelectorAll(selector).forEach(forgetCard);}
  if(!pending&&records.some(r=>[...r.addedNodes].some(n=>n.nodeType===1&&(n.matches?.(selector)||n.querySelector?.(selector))))){pending=true;requestAnimationFrame(()=>{pending=false;scan();});}}).observe(document.body,{childList:true,subtree:true});addEventListener('focus',scan);scan();
})();
