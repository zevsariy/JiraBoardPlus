(() => {
  if(location.protocol!=='https:')return;
  // Do not start observers, timers or messaging on Plans and unrelated Jira pages.
  if (!location.pathname.endsWith('/secure/RapidBoard.jspa')) return;
  const responseTimes=new WeakMap(),calendarRows=new WeakMap(),replacedHosts=new WeakSet();
  const B=JbpBoard,keyPattern=/^[A-Z][A-Z0-9_]*-\d+$/;
  const context=document.querySelector('meta[name="ajs-context-path"]')?.content||'';
  if(context&&!/^\/[\w/-]*$/.test(context))return;
  let prefs={...B.defaults},current='',controller,running=false,rerun=false,forceNext=false,timer,rows=new Map(),additions=new Map(),scopeAt=0,scopeError='',errors=[],bar,fetchedAt=0;
  let boardConfiguration,boardAccount=document.querySelector('meta[name="ajs-remote-user"]')?.content||'';
  let tooltip,tooltipAnchor,hideTimer,restoringTooltipFocus=false,controlRules=[],riskCache;
  function hideTooltip(){clearTimeout(hideTimer);tooltip?.remove();tooltip=null;tooltipAnchor?.setAttribute('aria-expanded','false');tooltipAnchor=null;}
  function scheduleHide(event){
    // Leaving the old badge must not dismiss a newer hover or keyboard focus.
    if(!tooltip||event.currentTarget!==tooltipAnchor&&event.currentTarget!==tooltip)return;
    const pending=tooltip;
    clearTimeout(hideTimer);
    hideTimer=setTimeout(()=>{
      if(tooltip===pending&&document.activeElement!==pending&&!pending.matches(':hover')&&!tooltipAnchor?.matches(':hover,:focus-visible'))hideTooltip();
    },220);
  }
  function linkText(container,text){
    const pattern=/https?:\/\/[^\s<>]+|\b[A-Z][A-Z0-9_]*-\d+\b/g;let at=0;
    for(const match of String(text).matchAll(pattern)){
      container.append(document.createTextNode(String(text).slice(at,match.index)));const raw=match[0],value=raw.replace(/[),.;]+$/,'');
      const a=document.createElement('a');a.textContent=value;a.href=value.startsWith('http')?value:`${context}/browse/${encodeURIComponent(value)}`;a.target='_blank';a.rel='noopener noreferrer';a.addEventListener('click',e=>e.stopPropagation());a.addEventListener('pointerdown',e=>e.stopPropagation());container.append(a,document.createTextNode(raw.slice(value.length)));at=match.index+raw.length;
    }
    container.append(document.createTextNode(String(text).slice(at)));
  }
  function showTooltip(anchor,title,description,items=[]){
    hideTooltip();tooltipAnchor=anchor;anchor.setAttribute('aria-expanded','true');tooltip=document.createElement('div');tooltip.dataset.jbpTooltip='';
    Object.assign(tooltip.style,{position:'fixed',zIndex:'2147483647',width:'330px',maxWidth:'calc(100vw - 16px)',pointerEvents:'auto'});
    const root=tooltip.attachShadow({mode:'open'});root.innerHTML='<style>:host{font:12px "Segoe UI",sans-serif;color:#172b4d}.box{box-sizing:border-box;overflow-wrap:anywhere;background:white;border:1px solid #d9ddf0;border-radius:7px;box-shadow:0 8px 30px #172b4d33;padding:14px;max-height:min(360px,calc(100vh - 24px));overflow:auto}h3{margin:0 0 5px;font-size:13px}p{overflow-wrap:anywhere;white-space:pre-line;font-size:11px;color:#667085;line-height:1.5;margin:5px 0 10px}table{font:inherit;width:100%;border-collapse:collapse}td{padding:6px 3px;border-top:1px solid #eef0f7;overflow-wrap:anywhere}td:last-child{white-space:nowrap;text-align:right}.current{background:#eef0ff;color:#303bba;font-weight:600}a{color:#0052cc;text-decoration:underline}a:focus-visible{outline:2px solid #0052cc;outline-offset:2px}</style><section class="box" role="tooltip"><h3></h3><p></p><table><tbody></tbody></table></section>';globalThis.JbpUI?.mount(root,true);
    root.querySelector('h3').textContent=title;linkText(root.querySelector('p'),description);
    for(const item of items){const tr=document.createElement('tr');if(item.current)tr.className='current';for(const value of [item.name,B.formatHours(item.hours,prefs.timeUnit)]){const td=document.createElement('td');td.textContent=value;tr.append(td);}root.querySelector('tbody').append(tr);}
    tooltip.addEventListener('focusin',()=>clearTimeout(hideTimer));tooltip.addEventListener('focusout',scheduleHide);tooltip.addEventListener('pointerenter',()=>clearTimeout(hideTimer));tooltip.addEventListener('pointerleave',scheduleHide);document.body.append(tooltip);
    positionTooltip();
  }
  function positionTooltip(){
    if(!tooltip)return;
    const rect=tooltipAnchor.getBoundingClientRect();
    if(!tooltipAnchor.isConnected||!rect.width||rect.bottom<=0||rect.top>=innerHeight||rect.right<=0||rect.left>=innerWidth)return hideTooltip();
    const height=tooltip.offsetHeight;tooltip.style.left=`${Math.max(8,Math.min(rect.left,innerWidth-tooltip.offsetWidth-8))}px`;tooltip.style.top=`${Math.max(8,rect.bottom+height+8<=innerHeight?rect.bottom+6:rect.top-height-6)}px`;
  }
  addEventListener('keydown',e=>{if(e.key==='Escape'&&tooltip){e.stopPropagation();e.preventDefault();const anchor=tooltipAnchor,returnFocus=document.activeElement===tooltip;hideTooltip();if(returnFocus&&anchor?.isConnected){restoringTooltipFocus=true;try{anchor.focus();}finally{restoringTooltipFocus=false;}}}},true);addEventListener('resize',positionTooltip);addEventListener('scroll',e=>{if(!tooltip||e.composedPath().includes(tooltip))return;
    const host=tooltipAnchor?.getRootNode().host;
    if(e.target===window||e.target===document||e.target.contains?.(host||tooltipAnchor)){
      if(tooltipAnchor.matches(':hover,:focus')||document.activeElement===tooltip)positionTooltip();
      else hideTooltip();
    }},true);
  function route(){const u=new URL(location.href),id=u.searchParams.get('rapidView');return u.pathname.endsWith('/secure/RapidBoard.jspa')&&/^\d+$/.test(id||'')&&['work','detail','planning','planning.nodetail',null].includes(u.searchParams.get('view'))?id:null;}
  function planning(){return ['planning','planning.nodetail'].includes(new URL(location.href).searchParams.get('view'));}
  function cardPool(){return planning()?document.querySelector('#ghx-plan, #ghx-backlog'):document.querySelector('#ghx-pool');}
  function cards(pool){return [...pool.querySelectorAll('.ghx-issue[data-issue-key], .ghx-issue-compact[data-issue-key]')].filter(el=>keyPattern.test(el.dataset.issueKey)&&(el.getClientRects().length||el.hasAttribute('data-jbp-view-hidden')||el.hasAttribute('data-jbp-compact-hidden')));}
  function clearCardStyle(el){el.removeAttribute('data-jbp-risk');el.style.removeProperty('--jbp-risk');el.removeAttribute('data-jbp-added');el.removeAttribute('data-jbp-filled');for(const key of ['--jbp-added','--jbp-width','--jbp-fill'])el.style.removeProperty(key);}
  let drawJob,drawChannel,drawCallback,drawHeld=false;
  // Posted tasks yield to input/paint without nested timeout clamping. Keep only the latest continuation.
  function queueDraw(callback){
    if(!drawChannel){drawChannel=new MessageChannel();drawChannel.port1.onmessage=()=>{const next=drawCallback;drawCallback=null;next?.();};}
    drawCallback=callback;drawChannel.port2.postMessage(null);
  }
  function cancelDraw(){drawCallback=null;drawJob=null;}
  const holdDraw=event=>{if(event.target.closest?.('.ghx-issue[data-issue-key],.ghx-issue-compact[data-issue-key]'))drawHeld=true;};
  const releaseDraw=()=>{if(!drawHeld)return;drawHeld=false;if(drawJob?.step)queueDraw(drawJob.step);};
  for(const name of ['pointerdown','mousedown','dragstart'])document.addEventListener(name,holdDraw,true);
  for(const name of ['pointerup','mouseup','pointercancel','dragend','drop'])document.addEventListener(name,releaseDraw,true);
  addEventListener('blur',releaseDraw);
  function clean(){cancelDraw();riskCache=null;hideTooltip();document.querySelectorAll('[data-jbp-card],[data-jbp-board]').forEach(el=>el.remove());document.querySelectorAll('[data-jbp-added],[data-jbp-filled],[data-jbp-risk]').forEach(clearCardStyle);bar=null;}
  const css=document.createElement('style');css.textContent='[data-jbp-risk]{box-shadow:inset 5px 0 var(--jbp-risk)!important}[data-jbp-added]{outline:var(--jbp-width) solid var(--jbp-added)!important;outline-offset:calc(-1 * var(--jbp-width))}[data-jbp-filled]{background-color:var(--jbp-fill)!important}[data-jbp-card]{display:block;clear:both;padding:4px 7px;pointer-events:auto!important;position:relative;z-index:2}#ghx-pool .ghx-card-footer>[data-jbp-card]{box-sizing:border-box;flex:1 1 100px;min-width:0;padding:0 32px 0 6px;max-width:100%}[data-jbp-board]{display:block;clear:both;margin:6px 10px}';document.head.append(css);
  // The origin-wide lock also covers other Jira tabs. No issue data is stored in page storage.
  let retryAt=0,failures=0,lastLocation=location.href;
  async function get(path,signal){
    const run=async()=>{
      signal.throwIfAborted();
      if(document.hidden)throw new DOMException('Вкладка скрыта','AbortError');
      if(Date.now()<retryAt)throw new Error('Jira временно недоступна. Следующая попытка после '+new Date(retryAt).toLocaleTimeString());
      try{
        const res=await (globalThis.JbpNetwork?.fetch || fetch)(`${context}/rest/${path}`,{credentials:'same-origin',cache:'no-store',redirect:'error',headers:{Accept:'application/json'},signal:AbortSignal.any([signal,AbortSignal.timeout(15000)])});
        if(!res.ok){
          if([401,429].includes(res.status)||res.status>=500){
            const header=res.headers.get('retry-after'),seconds=header==null?NaN:Number(header);
            const retry=Number.isFinite(seconds)?Date.now()+seconds*1000:Date.parse(header);
            retryAt=Math.max(Date.now()+Math.min(900000,60000*2**Math.min(failures++,4)),Number.isFinite(retry)?retry:0);
          }
          throw new Error(`HTTP ${res.status}: ${res.status===401?'войдите в Jira':res.status===403?'нет доступа':'данные недоступны'}`);
        }
        if(!res.headers.get('content-type')?.includes('application/json')){
          retryAt=Date.now()+300000;
          throw new Error('Ответ не JSON: проверьте сессию Jira.');
        }
        const data=await res.json(),serverTime=Date.parse(res.headers.get('date'));
        failures=0;
        if(data&&typeof data==='object')responseTimes.set(data,Number.isFinite(serverTime)?serverTime+999:Date.now());
        return data;
      }catch(e){
        if(!signal.aborted&&(e.name==='TypeError'||e.name==='TimeoutError'))retryAt=Date.now()+Math.min(900000,60000*2**Math.min(failures++,4));
        throw e;
      }finally{
        // Bound request rate even when Jira responds immediately (or fails fast).
        await new Promise(resolve=>setTimeout(resolve,100));
      }
    };
    return navigator.locks? navigator.locks.request('jbp-board-rest',{signal},run):run();
  }
  async function loadScope(id, signal) {
    const result = new Map(); let start = 0;
    for (let page = 0; page < 20; page++) {
      const data = await get(`agile/1.0/board/${id}/sprint?state=active&startAt=${start}&maxResults=50`, signal);
      if (!Array.isArray(data.values) || data.startAt !== start) throw new Error('Неизвестный формат списка спринтов.');
      for (const sprint of data.values) {
        if (!Number.isInteger(sprint.id) || sprint.state !== 'active') continue;
        const report = await get(`greenhopper/1.0/rapid/charts/sprintreport?rapidViewId=${id}&sprintId=${sprint.id}`, signal);
        const added = B.addedKeys(report);
        // Exclude tasks removed from this sprint, including tasks moved between parallel sprints.
        const contents = report.contents;
        if (!Array.isArray(contents.completedIssues) || !Array.isArray(contents.issuesNotCompletedInCurrentSprint)) throw new Error('Sprint Report: не удалось определить текущий состав.');
        const members = new Set([...contents.completedIssues, ...contents.issuesNotCompletedInCurrentSprint, ...(contents.issuesCompletedInAnotherSprint || [])].map(i => i.key));
        for (const key of added) if (members.has(key)) result.set(key, [...(result.get(key) || []), sprint.name]);
      }
      start += data.values.length;
      if (data.isLast === true || (Number.isInteger(data.total) && start >= data.total)) return result;
      if (!data.values.length) throw new Error('Неполный список спринтов.');
    }
    throw new Error('Слишком много активных спринтов.');
  }

  function cardFieldsEnabled(p=prefs){return planning()?p.cardFieldsBacklog:p.cardFieldsBoard;}
  function parentEnabled(p=prefs){return planning()?p.parentBacklog:p.parentBoard;}
  function fetchKey(p){return JSON.stringify([(p.daily&&p.flagged)||controlRules.some(r=>r.metric==='blockers'),cardFieldsEnabled(p),p.cardFields,p.cardFieldsSource,parentEnabled(p),p.parentTypes,p.epicLinkField,p.componentLinkField,p.epicFields,p.componentFields,p.build,p.buildField,p.buildStatusNames,p.blockedStatusNames,p.unblockingStatusNames,p.daily,p.dueDateField,p.staleDays,p.flagged,p.doneStatusNames,p.doneCategory,p.age,p.workCalendarEnabled?'jira':p.source,p.workCalendarEnabled?'normalHours':p.calendar,p.timeMode]);}
  function cardAttribute(card,name,on){if(on){if(!card.hasAttribute(name))card.setAttribute(name,'');}else if(card.hasAttribute(name))card.removeAttribute(name);}
  function cardProperty(card,name,value){if(value){if(card.style.getPropertyValue(name)!==value)card.style.setProperty(name,value);}else if(card.style.getPropertyValue(name))card.style.removeProperty(name);}
  function risksForCards(){
    if(!globalThis.JbpControl||!controlRules.length)return new Map();
    // DOM redraws do not change issue data. Time-based rules still advance every 15 seconds.
    const now=Date.now(),tick=Math.floor(now/15000),calendar=JSON.stringify(JbpWorkCalendar.fromPrefs(prefs));
    if(!riskCache||riskCache.rows!==rows||riskCache.rules!==controlRules||riskCache.done!==prefs.doneStatusNames||riskCache.tick!==tick||riskCache.calendar!==calendar){
      const issues=[...rows.values()].map(r=>r.controlIssue).filter(Boolean);
      const analyzed=JbpControl.analyze({at:new Date(now).toISOString(),issues},{rules:controlRules,workCalendar:JbpWorkCalendar.fromPrefs(prefs),doneNames:B.parentList(prefs.doneStatusNames)}).rows;
      riskCache={calendar,rows,rules:controlRules,done:prefs.doneStatusNames,tick,risks:new Map(analyzed.map(r=>[r.key,r.signals]))};
    }
    return riskCache.risks;
  }
  function jiraAgeValue(data,p,statuses){return {...data,statuses,hours:statuses.find(v=>v.current)?.hours,ageError:null,source:'jira',ageStamp:data.at,ageStampMode:'date',ageTitle:JbpWorkCalendar.describe(JbpWorkCalendar.fromPrefs(p))+` · ${p.timeMode==='total'?'сумма визитов':'последний визит'} · день = 24 учитываемых часа. Данные на `};}
  function draw(pool,visible=cards(pool)){
    if(drawJob&&drawJob.pool===pool&&drawJob.href===location.href&&drawJob.prefs===prefs&&drawJob.rows===rows&&drawJob.additions===additions&&drawJob.account===boardAccount&&drawJob.rules===controlRules&&drawJob.cards.length===visible.length&&visible.every((card,i)=>card===drawJob.cards[i]&&card.dataset.issueKey===drawJob.keys[i])){drawJob.again=true;return;}
    cancelDraw();
    globalThis.JbpBoardWorkspace?.update(current,rows,boardConfiguration);
    if(tooltip&&!tooltipAnchor?.isConnected)hideTooltip();
    let attention=0,added=0,calendarSignature;const risks=risksForCards();
    const renderCard=card=>{
      const key=card.dataset.issueKey,tags=[];let data=rows.get(key);
      if(data&&prefs.age&&(prefs.workCalendarEnabled||prefs.source==='jira')){
        const signature=calendarSignature??=JSON.stringify([JbpWorkCalendar.fromPrefs(prefs),prefs.timeMode]),cached=calendarRows.get(data);
        if(cached?.signature===signature)data=cached.value;
        else{const source=data;try{const statuses=B.jiraTimes(data.controlIssue,prefs.timeMode,data.observedAt??data.at,prefs);data=jiraAgeValue(data,prefs,statuses);}catch(e){data={...data,hours:null,statuses:[],ageError:e.message,source:'jira'};}calendarRows.set(source,{signature,value:data});}
      }
      const signals=risks.get(key)||[];
      cardAttribute(card,'data-jbp-risk',signals.length>0);cardProperty(card,'--jbp-risk',signals[0]?.color);
      if(signals.length){tags.push({type:'risk',text:'Риск: '+signals[0].name+(signals.length>1?' +'+(signals.length-1):''),title:signals.map(s=>s.reason).join('\n')+'\nПо данным карточек, загруженным ',stamp:data.at});}
      const scoped=prefs.scope&&additions.has(key);if(scoped)added++;
      cardAttribute(card,'data-jbp-added',scoped&&prefs.scopeOutline);
      cardProperty(card,'--jbp-added',scoped&&prefs.scopeOutline?prefs.color:null);
      cardProperty(card,'--jbp-width',scoped&&prefs.scopeOutline?`${prefs.borderWidth}px`:null);
      cardAttribute(card,'data-jbp-filled',scoped&&prefs.scopeFill);
      cardProperty(card,'--jbp-fill',scoped&&prefs.scopeFill?prefs.fillColor:null);
      if(scoped&&prefs.scopeLabel)tags.push({type:'scope',text:'+ После старта',title:`Добавлена после старта: ${additions.get(key).join(', ')}.\nИсточник: Jira Sprint Report.${scopeError?'\nПоследние доступные данные; обновление не удалось.':''}`});
      if(data){
        if(cardFieldsEnabled()&&data.cardFields)for(const f of data.cardFields){if(!f.empty||prefs.cardFieldsEmpty)tags.push({type:'custom',tone:f.error?'unknown':'',text:f.name+': '+(f.error?'?':f.value||'Не заполнено'),title:(f.parent?f.parent+' · ':'')+f.name+'\n'+(f.error||f.value||(f.parentMissing?'Родитель не назначен':'Не заполнено')),fieldValue:f.error?'Недоступно':f.value||(f.parentMissing?'Нет родителя':'Не заполнено'),fieldName:f.name});}
        if(parentEnabled()&&data.parents)tags.push({type:"parents",text:"↥ Родители",title:data.parents});
        if(prefs.daily){const daily=[...(data.controlIssue?B.daily(data.controlIssue,prefs.staleDays,Date.now(),prefs):(data.daily||[]).filter(t=>t.type!=='flagged')),...(data.daily||[]).filter(t=>t.type==='flagged')].filter(t=>prefs[t.type]);if(daily.length)attention++;tags.push(...daily);}
        if(prefs.build&&data.build)tags.push({type:'build',text:'Есть билд',title:`Поле ${prefs.buildField} заполнено; статус соответствует настройкам.`});
        if(prefs.build&&data.buildError)tags.push({type:'error',text:'Билд: ?',title:data.buildError});
        if(prefs.age)tags.push({type:'age',text:data.hours==null?'Время: ?':B.formatHours(data.hours,prefs.timeUnit),title:data.ageError||data.ageTitle||'Нет данных о времени.',items:data.ageError?[]:data.statuses,source:data.source||prefs.source,stamp:data.ageError?undefined:data.ageStamp,stampMode:data.ageStampMode,stampEnd:'.'});
        if(data.error)tags.push({type:'error',text:'Данные: ?',title:`${data.error}${data.daily||data.hours!=null?'\nПоказаны последние доступные данные.':''}`});
      }
      const old=card.querySelector('[data-jbp-card]');
      const signature=JSON.stringify([tags,prefs.cardFieldsStyle,prefs.cardFieldsEmpty,prefs.agePopup,prefs.timeUnit,prefs.timeMode,prefs.source]);
      if(old?.shadowRoot&&old.dataset.signature===signature)return;
      if(old&&tooltipAnchor&&old.shadowRoot?.contains(tooltipAnchor))hideTooltip();if(old){replacedHosts.add(old);old.remove();}if(!tags.length)return;
      const host=document.createElement('div');host.dataset.jbpCard='';host.dataset.signature=signature;
      const root=host.attachShadow({mode:'open'});root.innerHTML='<style>:host{font:11px "Segoe UI",sans-serif;pointer-events:auto!important}.tags{display:flex;flex-wrap:wrap;gap:3px;pointer-events:auto}:host-context(.ghx-card-footer) button:not(.custom.row){box-sizing:border-box;max-width:100%;overflow-wrap:anywhere;padding-block:1px;line-height:16px}button{font:inherit;border:0;padding:2px 5px;background:#fff0ce;color:#694600;border-radius:3px;line-height:1.4;pointer-events:auto!important;cursor:help;display:inline-flex;align-items:center;gap:4px}.risk{max-width:100%;overflow-wrap:anywhere}.dueSoon{background:#fff0ce;color:#694600;font-weight:600}.age{background:#edf0ff;color:#333e8a}.scope{background:#eee8ff;color:#422d73}.overdue,.blocked{background:#ffebe6;color:#a02018}.build,.unblocked{background:#dcf5e7;color:#155c37}.error,.unknown{background:#fff0ce;color:#694600}.custom{background:#f1f4f9;color:#344563;max-width:100%;min-width:0;overflow:hidden;text-align:left}.custom .name{font-weight:600;flex-shrink:0;max-width:45%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.custom .value{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}.custom.row{flex-basis:100%;justify-content:space-between;padding:4px 6px;border-left:2px solid #b8c6d9}.custom.row .value{text-align:right}:host-context(#ghx-pool[data-jbp-compact]) .custom{display:none!important}:host-context(#ghx-pool[data-jbp-compact]) .tags{gap:2px}.custom.unknown{background:#fff0ce;color:#694600}</style><div class="tags"></div>';globalThis.JbpUI?.mount(root,true);
      for(const tag of tags){
        const button=document.createElement('button');button.type='button';button.textContent=tag.text;button.className=`${tag.type||''} ${tag.tone||''}`;button.title='';
        let description;const describeTag=()=>description??=tag.title+(tag.stamp===undefined?'':(tag.stampMode==='time'?new Date(tag.stamp).toLocaleTimeString():new Date(tag.stamp).toLocaleString())+(tag.stampEnd||''));
        if(tag.type==='custom'){button.classList.toggle('row',prefs.cardFieldsStyle==='rows');const name=document.createElement('span'),value=document.createElement('span');name.className='name';name.textContent=tag.fieldName;value.className='value';value.textContent=tag.fieldValue;button.replaceChildren(name,value);button.setAttribute('aria-label',tag.text);}
        if(tag.type==='age'){const icon=document.createElementNS('http://www.w3.org/2000/svg','svg');icon.setAttribute('viewBox','0 0 16 16');icon.setAttribute('width','13');icon.setAttribute('height','13');icon.setAttribute('aria-hidden','true');icon.innerHTML='<circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M8 4v4l3 2" fill="none" stroke="currentColor" stroke-width="1.4"/>';button.prepend(icon);}
        const popup=tag.type!=='age'||prefs.agePopup;
        const show=()=>{if(!popup||restoringTooltipFocus)return;showTooltip(button,tag.type==='age'?`${tag.source==='timepiece'?'Timepiece':'Jira'} · ${key}`:tag.type==='custom'?`${tag.fieldName} · ${key}`:`${tag.text} · ${key}`,describeTag(),tag.items||[]);};
        for(const type of ['pointerdown','mousedown','dblclick'])button.addEventListener(type,e=>e.stopPropagation());
        button.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();show();});
        if(popup){button.title='';button.setAttribute('aria-expanded','false');button.addEventListener('pointerenter',show);button.addEventListener('pointerleave',scheduleHide);button.addEventListener('focus',show);button.addEventListener('blur',scheduleHide);}
        if(!popup){const updateTitle=()=>{button.title=describeTag();};button.addEventListener('pointerenter',updateTitle);button.addEventListener('focus',updateTitle);}
        root.querySelector('.tags').append(button);
      }
      // Share Jira's icon row; keep the standalone placement for backlog and legacy cards.
      const footer=pool.id==='ghx-pool' && card.querySelector(':scope > .ghx-card-footer');
      (footer||card).append(host);
    };
    const finish=()=>{
    if(!prefs.summary){bar?.remove();bar=null;return;}
    if(!bar?.isConnected){bar=document.createElement('div');bar.dataset.jbpBoard='';const root=bar.attachShadow({mode:'open'});root.innerHTML='<style>:host{font:12px "Segoe UI",sans-serif;color:#344269}.bar{display:flex;align-items:center;gap:10px;padding:7px 10px;background:#f0f2ff;border:1px solid #dfe3f4;border-radius:4px}button{font:inherit;padding:3px 8px;border:1px solid #bec5df;background:white;color:#303bea;cursor:pointer}p{margin:4px 0;color:#a32720;white-space:pre-wrap}</style><div class="bar"><span id="text" role="status"></span><button>Обновить</button></div><p id="error" role="status"></p>';globalThis.JbpUI?.mount(root,true);root.querySelector('button').title='Обновить данные дополнений карточек сейчас. Расписание задаётся в настройках обновления доски.';root.querySelector('button').onclick=()=>{forceNext=true;refresh();};globalThis.JbpCompactPanel?.mount(root,'Данные карточек',{board:true});pool.before(bar);}
    // Other JBP panels may sit between this host and the pool. Moving a connected
    // host dismisses its native popover, so only relocate after a parent change.
    if(bar.parentNode!==pool.parentNode)pool.before(bar);
    const text=`Board Plus · карточек: ${visible.length}${prefs.daily?` · требуют внимания: ${attention}`:''}${prefs.scope?` · после старта: ${added}`:''} · ${running?'обновление…':fetchedAt?`обновлено ${new Date(fetchedAt).toLocaleTimeString()}`:'ожидание'}`;
    if(bar.shadowRoot.getElementById('text').textContent!==text)bar.shadowRoot.getElementById('text').textContent=text;
    const errorText=errors.join('\n');if(bar.shadowRoot.getElementById('error').textContent!==errorText)bar.shadowRoot.getElementById('error').textContent=errorText;
    };
    if(visible.length<=20&&!drawHeld){for(const card of visible)renderCard(card);finish();return;}
    const job={pool,href:location.href,prefs,rows,additions,account:boardAccount,rules:controlRules,cards:visible,keys:visible.map(card=>card.dataset.issueKey)};drawJob=job;
    let index=0;
    const step=()=>{
      if(drawJob!==job)return;
      if(document.hidden||(prefs.nativeRefreshPauseHidden&&!document.hasFocus())||!pool.isConnected||location.href!==job.href||prefs!==job.prefs||rows!==job.rows||controlRules!==job.rules||boardAccount!==job.account||!prefs.visuals){cancelDraw();return;}
      if(drawHeld)return;
      const start=performance.now();let count=0;
      while(index<visible.length&&count<20&&(count===0||performance.now()-start<4)){
        const card=visible[index++];count++;
        if(card.isConnected&&pool.contains(card))renderCard(card);
      }
      if(index<visible.length)queueDraw(step);
      else{drawJob=null;finish();if(job.again)draw(pool);}
    };
    job.step=step;queueDraw(step);
  }
  async function refresh(){
    lastLocation=location.href;
    const id=route(),account=document.querySelector('meta[name="ajs-remote-user"]')?.content||'';
    if(account!==boardAccount){controller?.abort();rows.clear();additions.clear();scopeAt=0;boardConfiguration=undefined;boardAccount=account;}
    if(!id||!prefs.visuals||(planning()&&!prefs.backlog)||!(prefs.daily||prefs.scope||prefs.age||prefs.build||parentEnabled()||cardFieldsEnabled()||controlRules.length)){
      controller?.abort();if(current){clean();rows.clear();additions.clear();scopeAt=0;current='';errors=[];}return;
    }
    if(current!==id){controller?.abort();clean();rows.clear();additions.clear();scopeAt=0;scopeError='';fetchedAt=0;errors=[];boardConfiguration=undefined;current=id;}
    const pool=cardPool();
    // Jira can temporarily detach/hide the pool while opening Details. Keep the cache.
    if(!pool||!pool.getClientRects().length||document.hidden||(prefs.nativeRefreshPauseHidden&&!document.hasFocus()))return;
    const visible=cards(pool);draw(pool,visible);if(Date.now()<retryAt)return;if(running){rerun=true;return;}
    const ttl=prefs.nativeRefreshMode==='auto'?prefs.nativeRefreshSeconds*1000:300000,auto=prefs.nativeRefreshMode!=='manual';
    const signature=fetchKey(prefs),keys=[...new Set(visible.map(c=>c.dataset.issueKey))].slice(0,300);
    const queue=(prefs.daily||prefs.age||prefs.build||parentEnabled()||cardFieldsEnabled()||controlRules.length)?keys.filter(k=>forceNext||!rows.has(k)||rows.get(k).config!==signature||(auto&&Date.now()-rows.get(k).at>=ttl)):[];
    const scopeDue=prefs.scope&&(forceNext||!scopeAt||(auto&&Date.now()-scopeAt>=ttl));
    if(!queue.length&&!scopeDue){if(keys.length&&Date.now()-(globalThis.jbpLastCacheNotice||0)>60000){globalThis.jbpLastCacheNotice=Date.now();globalThis.JbpNetwork?.rpc({op:'cacheHit'}).catch(()=>{});}return;}
    forceNext=false;running=true;controller=new AbortController();const signal=controller.signal,p=prefs,nextRows=new Map(rows);let nextScope=additions,nextScopeAt=scopeAt,nextScopeError=scopeError,nextBoardConfiguration=boardConfiguration;const nextErrors=[];
    if(visible.length>300)nextErrors.push('Обрабатываются первые 300 карточек. Уточните фильтр доски.');draw(pool,visible);
    try{
      if(scopeDue){try{const config=await get(`agile/1.0/board/${id}/configuration`,signal);nextBoardConfiguration=config;nextScope=config.type==='kanban'?new Map():await loadScope(id,signal);nextScopeError='';}catch(e){if(signal.aborted)throw e;nextScopeError=e.message;}nextScopeAt=Date.now();}
      if(nextScopeError)nextErrors.push(`Состав спринта: ${nextScopeError}`);
      let fieldsPromise;
      const fields=()=>fieldsPromise||(fieldsPromise=get('api/2/field',signal));
      let buildField,buildError;
      if(p.build&&queue.length){try{buildField=B.resolveBuildField(await fields(),p.buildField);}catch(e){if(signal.aborted)throw e;buildError=e.message;}}
      let parentConfig,parentError;const parentCache=new Map();
      if(parentEnabled(p)&&queue.length){try{parentConfig=B.parentConfig(await fields(),p);}catch(e){if(signal.aborted)throw e;parentError=e.message;}}
      let cardConfig=[],cardLinks,cardError;
      if(cardFieldsEnabled(p)&&queue.length){try{const catalog=await fields();cardConfig=B.cardFieldConfig(catalog,p.cardFields);cardLinks={epic:B.resolveBuildField(catalog,p.epicLinkField),component:p.cardFieldsSource==='component'?B.resolveBuildField(catalog,p.componentLinkField):null};}catch(e){if(signal.aborted)throw e;cardError=e.message;cardConfig=B.parentList(p.cardFields).map(name=>({name,error:e.message}));}}
      const fetchParent=key=>{if(!parentCache.has(key)){const fields=[...new Set(['issuetype',parentConfig?.component,cardLinks?.component,...(parentConfig?.epicFields||[]).map(f=>f.id),...(parentConfig?.componentFields||[]).map(f=>f.id),...cardConfig.filter(f=>f.id).map(f=>f.id)].filter(Boolean))];parentCache.set(key,get(`api/2/issue/${key}?fields=${fields.join(',')}`,signal).then(i=>{if(!i.fields)throw Error('Поля родителя недоступны');return i;}));}return parentCache.get(key);};
      const linked=new Map();
      const linkedStatus=key=>{if(!linked.has(key))linked.set(key,get(`api/2/issue/${key}?fields=status`,signal).then(v=>{if(!v.fields?.status?.name)throw new Error('Статус недоступен');return {key,status:v.fields.status};}).catch(e=>{if(signal.aborted)throw e;return {key,error:e.message};}));return linked.get(key);};
      await (async()=>{while(queue.length&&!signal.aborted&&Date.now()>=retryAt){const key=queue.shift();try{
        const fields=['issuetype',...(cardLinks?[cardLinks.epic]:[]),...(parentConfig?[parentConfig.epic]:[]),...(buildField?[buildField]:[]),'updated','assignee',...(p.daily&&p.dueDateField!=='duedate'?[p.dueDateField]:[]),'duedate','status','created',...((p.daily&&p.flagged)||controlRules.some(r=>r.metric==='blockers')?['issuelinks']:[])];
        const issue=await get(`api/2/issue/${key}?fields=${fields.join(',')}${p.age&&(p.source==='jira'||p.workCalendarEnabled)?'&expand=changelog':''}`,signal);if(!issue.fields)throw new Error('Ответ Jira не содержит fields.');
        const entry={controlIssue:{...issue,key},observedAt:responseTimes.get(issue),at:Date.now(),config:signature,source:p.workCalendarEnabled?'jira':p.source,daily:p.daily?B.daily(issue,p.staleDays,Date.now(),p):[]};
        if(cardFieldsEnabled(p)){try{if(cardError)throw Error(cardError);const parent=await B.cardParent(issue,cardLinks,p.cardFieldsSource,fetchParent);entry.cardFields=parent?B.cardFieldValues(parent.fields,cardConfig).map(f=>({...f,parent:parent.key})):cardConfig.map(f=>({name:f.name,value:'',empty:true,parentMissing:true}));}catch(e){if(signal.aborted)throw e;entry.cardFields=cardConfig.map(f=>({name:f.name,error:e.message}));}}
        if(parentEnabled(p)&&B.parentList(p.parentTypes).some(t=>t.toLowerCase()===String(issue.fields.issuetype?.name).toLowerCase())){try{if(parentError)throw Error(parentError);entry.parents=await B.parentInfo(issue,p,parentConfig,fetchParent);}catch(e){if(signal.aborted)throw e;entry.parents='Родительские поля: '+e.message;}}
        if(p.daily&&!Object.hasOwn(issue.fields,'assignee'))entry.error='Jira не вернула assignee: исполнитель неизвестен.';
        if(p.daily&&p.flagged){try{const blockers=[];for(const linkedKey of B.blockerKeys(issue,p))blockers.push(await linkedStatus(linkedKey));const tag=B.blockage(blockers,p);if(tag)entry.daily.push(tag);}catch(e){if(signal.aborted)throw e;entry.daily.push({type:'flagged',tone:'unknown',text:'БЛОКИРОВКА: ?',title:e.message});}}
        if(p.build){try{if(buildError)throw new Error(buildError);entry.build=B.hasBuild(issue,buildField,p);}catch(e){entry.buildError=e.message;}}
        if(p.age){try{
          if(p.source==='timepiece'&&!p.workCalendarEnabled){const params=new URLSearchParams({issueKey:key,columnsBy:'statusDuration',multiVisitBehavior:p.timeMode,calendar:p.calendar,dayLength:'24HourDays',viewFormat:'hours',outputType:'json'});const report=await get(`tis/report/1.0/api/issue?${params}`,signal);entry.statuses=B.timepieceStatuses(report,key,issue.fields.status?.id,p.timeMode,p.timeUnit);}
          else entry.statuses=B.jiraTimes(issue,p.timeMode,responseTimes.get(issue),p);
          entry.hours=entry.statuses.find(v=>v.current)?.hours;
          entry.ageTitle=`${entry.source==='timepiece'?'Timepiece':'Jira'} · ${issue.fields.status?.name}\n${p.timeMode==='last'?'Текущий визит (для других статусов — последний)':'Сумма всех визитов в каждый статус'} · календарь ${p.workCalendarEnabled?JbpWorkCalendar.describe(JbpWorkCalendar.fromPrefs(p)):p.source==='timepiece'?p.calendar:'24×7'}\nДень = 24 ч, неделя = 168 ч. Данные на `;entry.ageStamp=entry.at;entry.ageStampMode='time';
        }catch(e){if(signal.aborted)throw e;entry.ageError=e.message;}}
        if(p.age&&(p.workCalendarEnabled||p.source==='jira')){
          const calendarSignature=JSON.stringify([JbpWorkCalendar.fromPrefs(p),p.timeMode]);
          const value=entry.ageError?{...entry,hours:null,statuses:[],source:'jira'}:jiraAgeValue(entry,p,entry.statuses);
          calendarRows.set(entry,{signature:calendarSignature,value});
        }
        nextRows.set(key,entry);
      }catch(e){if(!signal.aborted)nextRows.set(key,{...rows.get(key),at:Date.now(),config:signature,error:e.message,ageError:e.message});}}})();
      if(Date.now()<retryAt)nextErrors.push('Запросы приостановлены до '+new Date(retryAt).toLocaleTimeString()+'. Показаны последние доступные данные.');
      if(!signal.aborted&&current===id&&boardAccount===account&&fetchKey(prefs)===signature){boardConfiguration=nextBoardConfiguration;rows=nextRows;additions=nextScope;scopeAt=nextScopeAt;scopeError=nextScopeError;errors=nextErrors;fetchedAt=Date.now();}
    }catch(e){if(!signal.aborted)errors=[e.message];}
    finally{if(signal.aborted&&(document.hidden||(prefs.nativeRefreshPauseHidden&&!document.hasFocus()))&&current===id&&boardAccount===account&&fetchKey(prefs)===signature){boardConfiguration=nextBoardConfiguration;rows=nextRows;additions=nextScope;scopeAt=nextScopeAt;scopeError=nextScopeError;}running=false;const live=cardPool();if(current===id&&route()===id&&live&&!document.hidden)draw(live);if(rerun||forceNext){rerun=false;setTimeout(refresh,0);}}
  }
  function apply(value){try{const next=B.validate(value);if(fetchKey(prefs)!==fetchKey(next))controller?.abort();prefs=next;refresh();}catch(e){console.warn('Board Plus:',e.message);}}
  const setControlRules=value=>{try{controlRules=globalThis.JbpControl?JbpControl.rules(value):[];refresh();}catch{controlRules=[];}};
  chrome.runtime.onMessage.addListener(m=>{if(m.type==='boardPrefsChanged')apply(m.prefs);if(m.type==='controlRulesChanged')setControlRules(m.rules);});
  if(globalThis.JbpControl)chrome.runtime.sendMessage({type:'controlRulesGet'}).then(r=>{if(r?.ok)setControlRules(r.data);}).catch(()=>{});chrome.runtime.sendMessage({type:'boardPrefsGet'}).then(r=>{if(r?.ok)apply(r.data);}).catch(()=>{});
  const poolSelector='#ghx-pool, #ghx-plan, #ghx-backlog',ownedSelector='[data-jbp-panel-hub],[data-jbp-card],[data-jbp-board],[data-jbp-tooltip],[data-jbp-workspace],[data-jbp-context],[data-jbp-workspace-dialog]';
  const containsPool=node=>node.nodeType===1&&(node.matches(poolSelector)||node.querySelector(poolSelector));
  new MutationObserver(records=>{
    if(document.hidden)return;
    const relevant=location.href!==lastLocation||records.some(r=>{
      if(r.target.closest?.(ownedSelector))return false;
      if(r.type==='attributes')return r.target.closest?.(poolSelector)||containsPool(r.target);
      const changed=[...r.addedNodes,...r.removedNodes].filter(n=>n.nodeType===1);
      // Restore externally removed hosts; our own replacements must not restart a sliced draw.
      if(r.target.closest?.(poolSelector))return changed.some(n=>!n.matches(ownedSelector))||[...r.removedNodes].some(n=>n.matches?.('[data-jbp-card]')&&!replacedHosts.has(n));
      return changed.some(containsPool);
    });
    if(!relevant||timer)return;
    timer=setTimeout(()=>{timer=null;refresh();},80);
  }).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['data-issue-key','id']});
  addEventListener('focus',refresh);addEventListener('blur',()=>{if(prefs.nativeRefreshPauseHidden){controller?.abort();rerun=false;}});
  setInterval(refresh,15000);addEventListener('popstate',refresh);document.addEventListener('visibilitychange',()=>{if(document.hidden){drawHeld=false;cancelDraw();controller?.abort();rerun=false;}else refresh();});
})();
