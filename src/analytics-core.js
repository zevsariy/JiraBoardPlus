/* Pure calculations shared by the flow dashboard and metric preview. Times are milliseconds UTC. */
globalThis.JbpAnalytics=(()=>{
 const H=3600000,DAY=24*H,MAX_METRICS=20;
 const ids=v=>{if(!Array.isArray(v)||v.length>100||v.some(x=>typeof x!=='string'||!/^\d+$/.test(x)))throw Error('Выберите статусы из списка Jira.');return [...new Set(v)];};

 const calendar=(input={})=>JbpWorkCalendar.calendar(input);
 const clock=(c,min,max)=>JbpWorkCalendar.clock(c,min,max);
 function metric(input){
  if(!input||typeof input.name!=='string'||!input.name.trim()||input.name.length>80)throw Error('Название метрики: от 1 до 80 символов.');
  const m={id:String(input.id||''),name:input.name.trim(),start:ids(input.start||[]),end:ids(input.end||[]),created:input.created===true,rule:input.rule||'final',measure:input.measure||'elapsed',counted:ids(input.counted||[]),excluded:ids(input.excluded||[]),types:input.types||[],sle:Number(input.sle??0)};
  if(!/^[\w-]{1,80}$/.test(m.id)||m.id.startsWith('hist-')||['process-map','type-comparison','bug-relations','cross-statistics','throughput','aging','cfd','wip','velocity','plan','burnup','burndown'].includes(m.id))throw Error('Некорректный идентификатор метрики.');
  if(!m.created&&!m.start.length||!m.end.length)throw Error('Выберите хотя бы один начальный и конечный статус.');
  if(m.start.some(id=>m.end.includes(id)))throw Error('Начальные и конечные статусы не должны совпадать.');
  if(!['final','first','each'].includes(m.rule)||!['elapsed','statuses'].includes(m.measure))throw Error('Выберите правило возвратов и способ расчёта.');
  if(m.created&&m.rule==='each')throw Error('Для каждого прохождения выберите начальные статусы вместо даты создания.');
  if(m.measure==='statuses'&&!m.counted.length)throw Error('Выберите статусы, время в которых нужно суммировать.');
  if(!Array.isArray(m.types)||m.types.length>50||m.types.some(t=>typeof t!=='string'||t.length>100))throw Error('Некорректный список типов задач.');
  if(!Number.isFinite(m.sle)||m.sle<0||m.sle>100000)throw Error('Ориентир SLE: от 0 до 100000 часов; 0 — автоматически по P85.');
  return m;
 }
 function layout(input={}){
  if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).length>60)throw Error('Раскладка: не более 60 блоков.');
  return Object.fromEntries(Object.entries(input).map(([id,value])=>{
   if(!/^[-\w]{1,100}$/.test(id)||['__proto__','constructor','prototype'].includes(id)||!value||typeof value!=='object'||Array.isArray(value)||![4,6,8,12].includes(value.width)||typeof value.newRow!=='boolean')throw Error('Раскладка: выберите допустимую ширину и начало ряда.');
   return [id,{width:value.width,newRow:value.newRow}];
  }));
 }
 function crossConfig(input={}){
  if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Некорректная настройка перекрёстной статистики.');
  const c={row:input.row||'type',column:input.column||'status',scope:input.scope||'all',measure:input.measure||'count',types:input.types||[]};
  if(!['type','status','assignee'].includes(c.row)||!['type','status','assignee'].includes(c.column)||c.row===c.column||!['all','created','completed'].includes(c.scope)||!['count','median','p85'].includes(c.measure)||!Array.isArray(c.types)||c.types.length>50||c.types.some(v=>typeof v!=='string'||!v||v.length>100))throw Error('Перекрёстная статистика: выберите разные оси, выборку и показатель.');
  return {...c,types:[...new Set(c.types)]};
 }
 function cross(rows,input,range,result){
  const config=crossConfig(input),completed=new Map();
  for(const sample of result?.samples||[]){const previous=completed.get(sample.key);if(!previous||sample.completedAt>previous.completedAt)completed.set(sample.key,sample);}
  const eligible=[...new Map(rows.filter(r=>!config.types.length||config.types.includes(r.type)).map(r=>[r.key,r])).values()],selected=eligible.filter(r=>config.scope==='created'?Number.isFinite(r.created)&&r.created>=range.start&&r.created<range.end:config.scope==='completed'?completed.has(r.key):true);
  const dimension=(r,key)=>{const value=key==='type'?r.type:key==='status'?r.status:r.assignee,id=key==='type'?r.typeId:key==='status'?r.statusId:r.assigneeId;return {id:JSON.stringify(value==null||value===''?null:id!=null&&id!==''?['id',String(id)]:['label',value]),label:value==null||value===''?'Не задано':String(value)};};
  const rowGroups=new Map(),columnGroups=new Map(),cells=new Map();
  for(const issue of selected){const a=dimension(issue,config.row),b=dimension(issue,config.column);rowGroups.set(a.id,a);columnGroups.set(b.id,b);const key=JSON.stringify([a.id,b.id]);if(!cells.has(key))cells.set(key,[]);cells.get(key).push(issue);}
  if(rowGroups.size>30||columnGroups.size>20)throw Error('Слишком много групп (максимум 30 строк × 20 столбцов). Сузьте выборку или смените оси.');
  const summarizeCell=items=>{const values=items.map(r=>completed.get(r.key)?.value).filter(Number.isFinite),stats=summarize(values);return {count:items.length,known:values.length,value:config.measure==='count'?items.length:config.measure==='median'?stats.median:stats.p85,items};};
  const columns=[...columnGroups.values()].sort((a,b)=>a.label.localeCompare(b.label)||a.id.localeCompare(b.id)),table=[...rowGroups.values()].sort((a,b)=>a.label.localeCompare(b.label)||a.id.localeCompare(b.id)).map(row=>{const rowCells=columns.map(col=>summarizeCell(cells.get(JSON.stringify([row.id,col.id]))||[]));return {...row,cells:rowCells,total:summarizeCell(rowCells.flatMap(c=>c.items))};});
  return {config,columns,rows:table,totals:columns.map((_,i)=>summarizeCell(table.flatMap(r=>r.cells[i].items))),total:summarizeCell(selected),excluded:eligible.length-selected.length,metric:result?.metric?.name||'Основной процесс'};
 }
 function comparisonConfig(input={}){
  if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Некорректная настройка сравнения типов.');
  const c={release:input.release??'',process:input.process??'lead',unit:input.unit??'days'};
  if(typeof c.release!=='string'||c.release.length>250||c.release&&!/^(none|id:\d+|name:.+)$/.test(c.release)||!['lead','cycle'].includes(c.process)||!['hours','days'].includes(c.unit))throw Error('Выберите релиз, процесс и единицы времени.');
  return c;
 }
 function compareTypes(rows,input,cal,range,now,rules){
  const config=comparisonConfig(input),c=calendar(cal),unique=[...new Map(rows.map(r=>[r.key,r])).values()],releaseUnknown=unique.filter(r=>r.releasesKnown!==true).length;
  const eligible=unique.filter(r=>!config.release||r.releasesKnown===true&&(config.release==='none'?!r.releases.length:r.releases.some(v=>v.key===config.release)));
  const end=String(rules.doneStatuses||'').split(',').filter(Boolean),start=String(rules.workStatuses||'').split(',').filter(Boolean);
  if(!end.length)throw Error('Настройте конечные статусы для подсчёта завершённых задач.');
  const m={id:'comparison-lead',name:'От создания до завершения',created:true,start:[],end,rule:'final',measure:'elapsed',counted:[],excluded:[],types:[],sle:0};
  const closed=calculate(eligible,m,c,range,now),timed=config.process==='lead'?closed:start.length?calculate(eligible,{...m,id:'comparison-cycle',name:'Cycle Time',created:false,start},c,range,now):{samples:[]};
  const measurements=new Map(timed.samples.map(r=>[r.key,r.value])),grouped=new Map();
  for(const row of eligible){const id=row.typeId!=null?'id:'+row.typeId:'name:'+row.type;if(!grouped.has(id))grouped.set(id,{id,type:row.type,rows:[]});grouped.get(id).rows.push(row);}
  const completions=new Map(closed.samples.map(r=>[r.key,r]));
  const summarizeGroup=items=>{const completed=items.filter(r=>completions.has(r.key)),measured=completed.filter(r=>Number.isFinite(measurements.get(r.key))),values=measured.map(r=>measurements.get(r.key));return {completed:completed.length,n:values.length,mean:values.length?values.reduce((a,b)=>a+b,0)/values.length:null,...summarize(values),unknown:items.filter(r=>!r.visits).length,missingTime:completed.length-measured.length,items:completed,measured};};
  const minutes=t=>Number(t.slice(0,2))*60+Number(t.slice(3)),dayHours=c.mode==='business'?(minutes(c.end)-minutes(c.start))/60:24,divisor=config.unit==='hours'?1:dayHours;
  return {config,groups:[...grouped.values()].map(g=>({id:g.id,type:g.type,...summarizeGroup(g.rows)})).sort((a,b)=>a.type.localeCompare(b.type)||a.id.localeCompare(b.id)),total:summarizeGroup(eligible),releaseUnknown,selected:eligible.length,divisor,unit:config.unit==='hours'?'ч':c.mode==='business'?`раб. дни (${dayHours} ч)`:'дни (24 ч)',process:config.process==='lead'?m.name:'Cycle Time',cycleUnavailable:config.process==='cycle'&&!start.length};
 }
 function comparisonSnapshot(report){const {divisor,...rest}=report,project=g=>{const {items,measured,...stats}=g;for(const k of ['mean','median','p85','p95'])stats[k]=stats[k]==null?null:stats[k]/divisor;return {...stats,keys:items.map(r=>r.key),measuredKeys:measured.map(r=>r.key)};};return {...rest,total:project(report.total),groups:report.groups.map(project)};}

 function migrateWidgets(value){
  const result={...value},rename=id=>id==='bug-relations'?'type-comparison':id;
  for(const k of ['hidden','order'])if(Array.isArray(result[k]))result[k]=[...new Set(result[k].map(rename))];
  if(result.layout&&Object.hasOwn(result.layout,'bug-relations')){result.layout={...result.layout};if(!Object.hasOwn(result.layout,'type-comparison'))result.layout['type-comparison']=result.layout['bug-relations'];delete result.layout['bug-relations'];}
  delete result.bugs;return result;
 }
 function profile(input){
  if(input)input=migrateWidgets(input);
  if(!input||input.schema!==1||!Array.isArray(input.metrics)||!input.metrics.length||input.metrics.length>MAX_METRICS)throw Error('Профиль должен содержать от 1 до 20 метрик.');
  if(input.revision!=null&&(!Number.isSafeInteger(input.revision)||input.revision<1))throw Error('Некорректная версия профиля.');
  const metrics=input.metrics.map(metric);if(new Set(metrics.map(m=>m.id)).size!==metrics.length)throw Error('Идентификаторы метрик повторяются.');
  const p={schema:1,revision:Number(input.revision)||1,template:input.template==='scrum'?'scrum':'kanban',calendar:calendar(input.calendar),metrics,primary:String(input.primary||metrics[0].id),hidden:input.hidden||[],order:input.order||[],views:input.views||[],statusRoles:input.statusRoles||{},layout:layout(input.layout),cross:crossConfig(input.cross),comparison:comparisonConfig(input.comparison)};
  if(!p.statusRoles||typeof p.statusRoles!=='object'||Array.isArray(p.statusRoles)||Object.keys(p.statusRoles).length>200||Object.entries(p.statusRoles).some(([id,role])=>!/^\d+$/.test(id)||!['active','wait','unknown'].includes(role)))throw Error('Роли статусов: выберите активную работу, ожидание или не задано.');
  if(!metrics.some(m=>m.id===p.primary))throw Error('Основная метрика не найдена.');
  for(const list of [p.hidden,p.order])if(!Array.isArray(list)||list.length>60||list.some(x=>typeof x!=='string'||!/^[-\w]{1,100}$/.test(x)))throw Error('Некорректный список графиков.');
  if(!Array.isArray(p.views)||p.views.length>10||p.views.some(v=>!v||typeof v.name!=='string'||!v.name.trim()||v.name.length>60||!Array.isArray(v.hidden)||!Array.isArray(v.order)||[...v.hidden,...v.order].some(x=>typeof x!=='string'||!/^[-\w]{1,100}$/.test(x))||v.hidden.length>60||v.order.length>60))throw Error('Можно сохранить до 10 представлений с названием до 60 символов.');
  p.views=p.views.map(v=>({...migrateWidgets(v),...(v.layout!==undefined?{layout:layout(migrateWidgets(v).layout)}:{}),...(v.cross!==undefined?{cross:crossConfig(v.cross)}:{}),...(v.comparison!==undefined?{comparison:comparisonConfig(v.comparison)}:{})}));
  return p;
 }
 function template(mode,rules){
  const start=String(rules.workStatuses||'').split(',').filter(Boolean),end=String(rules.doneStatuses||'').split(',').filter(Boolean);
  return {schema:1,revision:1,layout:{},cross:crossConfig(),comparison:comparisonConfig(),template:mode==='scrum'?'scrum':'kanban',calendar:calendar(),primary:'cycle',hidden:[],order:mode==='scrum'?['velocity','plan','burnup','burndown','cycle','process-map','throughput','aging','cfd','wip']:['cycle','process-map','throughput','aging','cfd','wip'],views:[],metrics:[{id:'cycle',name:'Cycle Time',start,end,created:false,rule:'final',measure:'elapsed',counted:[],excluded:[],types:[],sle:0},{id:'lead',name:'Lead Time',start:[],end,created:true,rule:'final',measure:'elapsed',counted:[],excluded:[],types:[],sle:0}].filter(m=>m.id==='cycle'||end.length)};
 }
 function intervals(visits,m,cutoff){
  if(!visits?.length)return {complete:[],active:null};
  const list=visits.filter(v=>v.from<cutoff),complete=[];if(!list.length)return {complete,active:null};
  const starts=new Set(m.start),ends=new Set(m.end);let first=m.created?list[0].from:null,active=first,finish=null,previous=null;
  for(const v of list){
   if(first==null&&starts.has(v.status)){first=v.from;active=v.from;}
   if(m.rule==='each'&&active==null&&starts.has(v.status))active=v.from;
   if(ends.has(v.status)&&!ends.has(previous)&&first!=null){finish=v.from;if(m.rule==='first')return {complete:[{from:first,to:finish}],active:null};if(m.rule==='each'&&active!=null){complete.push({from:active,to:finish});active=null;}}
   previous=v.status;
  }
  if(m.rule==='final')return {complete:ends.has(list.at(-1).status)&&finish!=null?[{from:first,to:finish}]:[],active:ends.has(list.at(-1).status)?null:first};
  return {complete,active};
 }
 function summarize(values){const a=values.filter(Number.isFinite).sort((a,b)=>a-b),q=p=>a.length?a[Math.ceil(a.length*p)-1]:null;return {n:a.length,median:a.length?(a[Math.floor((a.length-1)/2)]+a[Math.floor(a.length/2)])/2:null,p85:q(.85),p95:q(.95)};}
 function calculate(rows,input,cal,range,now){
  const m=metric(input),eligible=rows.filter(r=>!m.types.length||m.types.includes(r.type)),known=eligible.filter(r=>r.visits),min=Math.min(now,...known.map(r=>r.visits[0]?.from??now)),hours=clock(cal,min,now),samples=[],active=[],unknown=eligible.filter(r=>!r.visits);
  const duration=(visits,span)=>visits.reduce((sum,v)=>{if(m.excluded.includes(v.status)||m.measure==='statuses'&&!m.counted.includes(v.status))return sum;const a=Math.max(v.from,span.from),b=Math.min(v.to,span.to);return b>a?sum+hours(a,b):sum;},0);
  for(const row of known){
   const spans=intervals(row.visits,m,range.end);
   for(const span of spans.complete)if(span.to>=range.start&&span.to<range.end)samples.push({...row,completedAt:span.to,value:duration(row.visits,span),span});
   const live=intervals(row.visits,m,now+1);if(live.active!=null){const span={from:live.active,to:now};active.push({...row,value:duration(row.visits,span),span});}
  }
  const stats=summarize(samples.map(s=>s.value));return {metric:m,samples,active,unknown,eligible:eligible.length,stats,sle:m.sle||stats.p85,calendar:calendar(cal)};
 }
 function history(rows,m,range){
  const result=[],known=rows.filter(r=>r.visits&&(!m.types.length||m.types.includes(r.type))).map(row=>({row,index:-1,started:m.created})),starts=new Set(m.start),ends=new Set(m.end);
  for(let day=Math.floor(range.start/DAY)*DAY;day<range.end;day+=DAY){const at=Math.min(day+DAY,range.end)-1,groups={queue:[],work:[],done:[]};
   for(const item of known){const visits=item.row.visits;while(item.index+1<visits.length&&visits[item.index+1].from<=at){item.index++;if(starts.has(visits[item.index].status))item.started=true;}if(item.index<0)continue;const status=visits[item.index].status;groups[ends.has(status)?'done':item.started?'work':'queue'].push(item.row);}
   result.push({at,label:new Date(day).toISOString().slice(5,10),groups});
  }
  return result;
 }
 function histogram(samples){if(!samples.length)return [];const max=Math.max(...samples.map(s=>s.value),1),count=Math.min(10,Math.max(1,Math.ceil(Math.sqrt(samples.length)))),step=max/count;return Array.from({length:count},(_,i)=>({label:`${(i*step).toFixed(1)}–${((i+1)*step).toFixed(1)} ч`,rows:samples.filter(s=>s.value>=i*step&&(i===count-1?s.value<=max:s.value<(i+1)*step))}));}

 function sprintIds(value){
  if(value==null||value==='')return [];
  if(Array.isArray(value)){const result=[];for(const v of value){const ids=sprintIds(v);if(ids==null)return null;result.push(...ids);}return [...new Set(result)];}
  if(typeof value==='object')return /^\d+$/.test(String(value.id))?[String(value.id)]:null;
  const text=String(value);if(/^\s*\[?\s*\d+(?:\s*,\s*\d+)*\s*\]?\s*$/.test(text))return text.match(/\d+/g);
  const legacy=text.match(/(?:\[|,)id=(\d+)(?:,|\])/);return legacy?[legacy[1]]:null;
 }
 function sprintHistory(dataset){
  const start=Date.parse(dataset.sprint.startDate),end=Math.min(Date.parse(dataset.sprint.completeDate||dataset.sprint.endDate),Date.parse(dataset.loadedAt)||Date.now());
  if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start||end-start>366*DAY)return [];
  const done=new Set(String(dataset.profile.doneStatuses||'').split(','));
  const sources=dataset.issues.map(row=>{const detail=dataset.details?.[row.key],issue=detail?.historyIssue;return {row,issue,field:detail?.sprintField,visits:issue&&globalThis.JbpDashboard?.timeline(issue,Math.max(end,Date.parse(dataset.loadedAt)||Date.now()))};});
  function member(source,at){
   if(!source.issue)return null;
   if(Date.parse(source.issue.fields.created)>at)return false;
   if(!source.field||!Object.hasOwn(source.issue.fields,'sprint')||source.issue.fields.sprint===undefined||!source.visits)return null;
   let ids=sprintIds(source.issue.fields.sprint);if(ids==null)return null;
   for(const h of [...source.issue.changelog.histories].sort((a,b)=>Date.parse(b.created)-Date.parse(a.created))){if(Date.parse(h.created)<=at)continue;for(const c of [...(h.items||[])].reverse())if(c.fieldId===source.field||String(c.field).toLowerCase()==='sprint'){ids=sprintIds(c.from);if(ids==null)return null;}}
   return ids.includes(String(dataset.sprint.id));
  }
  const points=[];const dates=[start];for(let day=Math.floor(start/DAY)*DAY+DAY;day<end;day+=DAY)dates.push(day-1);dates.push(end);
  for(const at of dates){let total=0,completed=0,unknown=0;const rows=[];for(const source of sources){const inSprint=member(source,at);if(inSprint==null){unknown++;continue;}if(!inSprint)continue;total++;rows.push(source.row);const visit=source.visits.filter(v=>v.from<=at).at(-1);if(!visit){unknown++;continue;}if(done.has(visit.status))completed++;}points.push({at,label:new Date(at).toISOString().slice(5,10),total:unknown?null:total,done:unknown?null:completed,remaining:unknown?null:total-completed,unknown,rows});}
  return points;
 }
 return {H,DAY,layout,crossConfig,cross,comparisonConfig,compareTypes,comparisonSnapshot,calendar,metric,profile,template,clock,intervals,summarize,calculate,history,histogram,sprintIds,sprintHistory};
})();
