globalThis.JbpBoard ??= (() => {
  const jiraStyles = [
    ['standard','Стандартный',null],
    ['ocean','Океан','#edf4fb','#ffffff','#deebf7','#16324f','#405d78','#0863b9','#ffffff','6px'],
    ['forest','Лес','#edf5ef','#ffffff','#dcebe0','#193b2a','#456452','#216b43','#ffffff','8px'],
    ['lavender','Лаванда','#f3effa','#ffffff','#e7def4','#35234e','#655078','#7044a3','#ffffff','12px'],
    ['sand','Песок','#f7f2e8','#fffdf7','#ede3ce','#443721','#716247','#815b1f','#ffffff','4px'],
    ['rose','Роза','#fcf0f3','#ffffff','#f6dee6','#522938','#7f5061','#ac315c','#ffffff','12px'],
    ['mint','Мята','#eaf7f4','#ffffff','#d2eee6','#163f36','#42685e','#087761','#ffffff','10px'],
    ['graphite','Графит','#20242b','#2b3039','#373e49','#eef1f6','#bcc5d3','#accaff','#172b4d','4px'],
    ['midnight','Полночь','#101b30','#192942','#263a56','#e8efff','#b1c3e0','#94bdff','#132b50','8px'],
    ['nord','Север','#242d3b','#303c4e','#3d4c61','#eef4fb','#c1cfdf','#9edce6','#173d45','6px'],
    ['plum','Слива','#291e32','#382a44','#4b395b','#f7edff','#d4bedf','#dfb1f5','#422253','12px'],
    ['espresso','Эспрессо','#2c241f','#3b3028','#504137','#fff4e7','#d9c4b1','#f1c28d','#422b16','4px'],
    ['contrast','Контраст','#000000','#111111','#292929','#ffffff','#eeeeee','#ffdf60','#000000','0px']
  ].map(([id,name,bg,surface,muted,text,subtle,accent,onAccent,radius])=>({id,name,bg,surface,muted,text,subtle,accent,onAccent,radius,dark:['graphite','midnight','nord','plum','espresso','contrast'].includes(id)}));
  const defaults = { ...JbpWorkCalendar.defaults, jiraStyle: 'standard', cardFieldsBoard: false, cardFieldsBacklog: false, cardFields: '', cardFieldsSource: 'epic', cardFieldsStyle: 'rows', cardFieldsEmpty: false, nativeRefreshMode: 'jira', nativeRefreshSeconds: 300, nativeRefreshPauseHidden: true, teamField: 'customfield_10200', parentBoard: false, parentBacklog: false, parentTypes: "Task, Story", epicLinkField: "Epic Link", componentLinkField: "Parent Link", epicFields: "", componentFields: "", backlog: false, build: false, blockedStatusNames: 'Blocked', unblockingStatusNames: 'Done, Closed, Resolved, Obsolete', buildStatusNames: 'Resolved', buildField: 'Fixed In', visuals: true, sprintTools: false, sprintExport: true, sprintAssignee: true, sprintMetrics: true, sprintHealth: true, team: true, summary: true, stale: true, unassigned: true, overdue: true, dueSoon: false, dueSoonDays: 5, dueDateField: 'duedate', flagged: true, daily: false, scope: false, scopeOutline: true, scopeLabel: true, scopeFill: false, fillColor: '#f0eaff', borderWidth: 2, age: false, agePopup: true, color: '#8b5cf6', staleDays: 3, source: 'timepiece', calendar: 'normalHours', timeUnit: 'hours', timeMode: 'last', workStatusNames: 'In Progress', doneStatusNames: 'Done, Closed, Resolved, Obsolete', doneCategory: true };
  function validate(input) {
    const p = { ...defaults, ...input };
    JbpWorkCalendar.fromPrefs(p);
    if(!jiraStyles.some(style=>style.id===p.jiraStyle))throw Error('Неизвестный стиль Jira.');
    if(!['jira','manual','auto'].includes(p.nativeRefreshMode))throw Error('Неизвестный режим обновления Jira.');
    p.nativeRefreshSeconds=Number(p.nativeRefreshSeconds);
    if(!Number.isInteger(p.nativeRefreshSeconds)||p.nativeRefreshSeconds<30||p.nativeRefreshSeconds>3600)throw Error('Интервал обновления Jira: от 30 до 3600 секунд.');
    if(typeof p.cardFields!=='string'||p.cardFields.length>2000||parentList(p.cardFields).length>8)throw Error('Поля карточек: не более 8 названий / ID.');
    p.cardFields=p.cardFields.trim();
    if((p.cardFieldsBoard||p.cardFieldsBacklog)&&!p.cardFields)throw Error('Выберите поля для карточек.');
    if(!['epic','component'].includes(p.cardFieldsSource))throw Error('Выберите родителя: Epic или Component.');
    if(!['rows','chips'].includes(p.cardFieldsStyle))throw Error('Неизвестный вид полей карточек.');
    p.teamField = String(p.teamField).trim();
    if (!/^customfield_\d+$/.test(p.teamField)) throw Error('Поле Team: укажите ID вида customfield_10107.');
    for(const k of ['parentTypes','epicLinkField','componentLinkField','epicFields','componentFields']){if(typeof p[k]!=='string'||p[k].length>4000)throw Error('Настройки родительских полей: допустим текст до 4000 символов.');p[k]=p[k].trim();}
    if(parentList(p.epicFields).length+parentList(p.componentFields).length>20)throw Error('Выберите не более 20 родительских полей.');
    if((p.parentBoard||p.parentBacklog)&&(!p.parentTypes||!p.epicLinkField||(!p.epicFields&&!p.componentFields)||(p.componentFields&&!p.componentLinkField)))throw Error('Укажите типы карточек, поля связи и хотя бы одно поле родителя.');
    if (!/^#[0-9a-f]{6}$/i.test(p.color)) throw new Error('Выберите цвет подсветки.');
    if (!/^#[0-9a-f]{6}$/i.test(p.fillColor)) throw new Error('Выберите цвет заливки.');
    p.borderWidth = Number(p.borderWidth);
    if (!Number.isInteger(p.borderWidth) || p.borderWidth < 1 || p.borderWidth > 8) throw new Error('Толщина рамки: от 1 до 8 px.');
    p.dueSoonDays = Number(p.dueSoonDays);
    if (!Number.isInteger(p.dueSoonDays) || p.dueSoonDays < 0 || p.dueSoonDays > 365) throw Error('Предупреждение о сроке: от 0 до 365 дней.');
    p.dueDateField = String(p.dueDateField).trim();
    if (!/^(duedate|customfield_\d+)$/.test(p.dueDateField)) throw Error('Поле срока: duedate или ID вида customfield_12345.');
    p.staleDays = Number(p.staleDays);
    if (!Number.isInteger(p.staleDays) || p.staleDays < 1 || p.staleDays > 365) throw new Error('Порог: от 1 до 365 дней.');
    if (!['jira', 'timepiece'].includes(p.source)) throw new Error('Неизвестный источник времени.');
    if(!['hours','days','weeks'].includes(p.timeUnit))throw new Error('Единицы времени: часы, дни или недели.');
    if(!['last','total'].includes(p.timeMode))throw new Error('Режим времени: текущий визит или сумма визитов.');
    for(const key of ['workStatusNames','doneStatusNames','blockedStatusNames','unblockingStatusNames','buildStatusNames']){
      if(typeof p[key]!=='string'||p[key].length>2000)throw new Error('Введите названия статусов через запятую (до 2000 символов).');
      p[key]=[...new Map(p[key].split(',').map(s=>s.trim()).filter(Boolean).map(s=>[normalized(s),s])).values()].join(', ');
    }
    const work=p.workStatusNames.split(',').map(normalized).filter(Boolean),done=p.doneStatusNames.split(',').map(normalized).filter(Boolean);
    if(work.some(name=>done.includes(name)))throw new Error('Один статус не может одновременно быть рабочим и завершённым.');
    p.buildField=String(p.buildField??'').trim();
    if(!p.buildField||p.buildField.length>200)throw new Error('Укажите название или ID поля билда (до 200 символов).');
    p.calendar = String(p.calendar).trim();
    if (!/^(normalHours|\d+)$/.test(p.calendar)) throw new Error('Календарь: normalHours, 0 или ID календаря Timepiece.');
    for (const key of Object.keys(defaults)) if (typeof defaults[key] === 'boolean') p[key] = !!p[key];
    return p;
  }
  function duration(ms) {
    if (!Number.isFinite(ms) || ms < 0) return '?';
    const minutes = Math.floor(ms / 60000);
    if (minutes < 60) return `${minutes}м`;
    const hours = Math.floor(minutes / 60);
    return hours < 24 ? `${hours}ч ${minutes % 60}м` : `${Math.floor(hours / 24)}д ${hours % 24}ч`;
  }
  function statusSince(issue) {
    const log = issue.changelog;
    if (!log || !Array.isArray(log.histories) || log.startAt !== 0 || log.total !== log.histories.length) return null;
    const changes = log.histories.flatMap(h => (h.items || []).filter(i => i.field === 'status').map(item => ({ item, time: Date.parse(h.created) }))).sort((a, b) => b.time - a.time);
    if (changes.some(c => !Number.isFinite(c.time))) return null;
    if (changes.length) return String(changes[0].item.to) === String(issue.fields.status?.id) ? changes[0].time : null;
    const created = Date.parse(issue.fields.created); return Number.isFinite(created) ? created : null;
  }
  const normalized = value => String(value ?? '').trim().toLocaleLowerCase();
  function statusRules(input = defaults){
    const p=validate(input);return {workStatusNames:p.workStatusNames,doneStatusNames:p.doneStatusNames,doneCategory:p.doneCategory,...(input?.workCalendar?{workCalendar:JbpWorkCalendar.calendar(input.workCalendar)}:p.workCalendarEnabled?{workCalendar:JbpWorkCalendar.fromPrefs(p)}:{})};
  }
  function resolveStatusRules(statuses,input){
    if(!Array.isArray(statuses)||statuses.some(s=>!s?.id||typeof s.name!=='string'))throw new Error('Неизвестный формат справочника статусов Jira.');
    const rules=statusRules(input),work=rules.workStatusNames.split(',').map(normalized).filter(Boolean);
    const workMatches=statuses.filter(s=>work.includes(normalized(s.name))),doneMatches=statuses.filter(s=>isDone(s,rules));
    if(workMatches.some(s=>doneMatches.some(d=>String(d.id)===String(s.id))))throw new Error('Рабочий статус также считается завершённым. Проверьте общие названия статусов и галочку категории Done.');
    const names=new Set(statuses.map(s=>normalized(s.name))),warnings=[];
    for(const [label,text] of [['Рабочие',rules.workStatusNames],['Завершённые',rules.doneStatusNames]]){const missing=text.split(',').map(s=>s.trim()).filter(s=>s&&!names.has(normalized(s)));if(missing.length)warnings.push(`${label} статусы не найдены в Jira: ${missing.join(', ')}.`);}
    if(!workMatches.length||!doneMatches.length)warnings.push('Cycle time и возвраты из завершённых статусов недоступны: настройте рабочие и завершённые статусы в меню расширения.');
    return {workStatuses:[...new Set(workMatches.map(s=>String(s.id)))].join(','),doneStatuses:[...new Set(doneMatches.map(s=>String(s.id)))].join(','),statusRules:rules,...(rules.workCalendar?{workCalendar:rules.workCalendar}:{}),warnings};
  }
  function isDone(status, prefs = defaults) {
    return (!!prefs.doneCategory && status?.statusCategory?.key === 'done') || String(prefs.doneStatusNames ?? defaults.doneStatusNames).split(',').map(normalized).filter(Boolean).includes(normalized(status?.name));
  }
  function daily(issue, staleDays, now = Date.now(), prefs = defaults) {
    const f = issue.fields, tags = [];
    if(isDone(f.status,prefs))return tags;
    const updated = Date.parse(f.updated);
    let idle=now-updated;if(prefs.workCalendarEnabled&&Number.isFinite(updated)){try{idle=JbpWorkCalendar.clock(JbpWorkCalendar.fromPrefs(prefs),updated,now)(updated,now)*3600000;}catch{idle=NaN;}}
    if (Number.isFinite(updated) && idle >= staleDays * 86400000) tags.push({ type:'stale', text: `Без обновл. ${duration(idle)}`, title: 'С момента обновления задачи в Jira; это не время последнего перехода статуса. '+JbpWorkCalendar.describe(JbpWorkCalendar.fromPrefs(prefs)) });
    if(Object.hasOwn(f,'assignee') && (!f.assignee || ![f.assignee.key,f.assignee.name,f.assignee.accountId,f.assignee.id].some(v=>v!=null && String(v).trim() && String(v)!=='-1')))tags.push({type:'unassigned',text:'Нет исполнителя',title:'Задача не назначена.'});
    const field=prefs.dueDateField||'duedate', raw=f[field];
    // Compare calendar dates, not elapsed 24-hour periods (DST-safe).
    const match=typeof raw==='string'&&raw.match(/^(\d{4})-(\d{2})-(\d{2})(?:$|T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})$)/);
    if(match){
      const [year,month,day]=match.slice(1).map(Number), due=new Date(0);due.setUTCFullYear(year,month-1,day);due.setUTCHours(0,0,0,0);
      if(year>0&&due.getUTCFullYear()===year&&due.getUTCMonth()===month-1&&due.getUTCDate()===day){
        const today=new Date(now), localDay=new Date(0);localDay.setUTCFullYear(today.getFullYear(),today.getMonth(),today.getDate());localDay.setUTCHours(0,0,0,0);
        const days=(due-localDay)/86400000, title=`${field==='duedate'?'Due Date':field}: ${raw.slice(0,10)}. Календарные дни; дата из поля без пересчёта часового пояса.`;
        if(days<0)tags.push({type:'overdue',text:'Просрочено',title});
        else if(prefs.dueSoon&&days<=(prefs.dueSoonDays??5)){
          const word=days%10===1&&days%100!==11?'ДЕНЬ':days%10>=2&&days%10<=4&&(days%100<12||days%100>14)?'ДНЯ':'ДНЕЙ';
          tags.push({type:'dueSoon',text:days===0?'СРОК СЕГОДНЯ':`${word==='ДЕНЬ'?'ОСТАЛСЯ':'ОСТАЛОСЬ'} ${days} ${word}`,title});
        }
      }
    }
    return tags;
  }
  function matchesStatus(status,names){return String(names).split(',').map(normalized).filter(Boolean).includes(normalized(status?.name));}
  function resolveBuildField(fields,name){
    if(!Array.isArray(fields))throw new Error('Справочник полей Jira недоступен.');
    const found=fields.filter(f=>normalized(f.id)===normalized(name)||normalized(f.name)===normalized(name));
    if(found.length!==1)throw new Error(`Поле «${name}»: ${found.length?'найдено несколько, укажите ID в настройках':'не найдено'}.`);
    if(!/^[a-zA-Z][a-zA-Z0-9_]*$/.test(found[0].id))throw new Error('Некорректный ID поля билда.');
    return found[0].id;
  }
  function hasBuild(issue,field,prefs=defaults){
    if(!matchesStatus(issue.fields?.status,prefs.buildStatusNames??defaults.buildStatusNames))return false;
    if(!Object.hasOwn(issue.fields,field))throw new Error('Jira не вернула поле билда: значение неизвестно.');
    const filled=v=>v!=null&&(typeof v==='string'?!!v.trim():Array.isArray(v)?v.some(filled):typeof v==='object'?Object.values(v).some(filled):v!==false);
    return filled(issue.fields[field]);
  }
  function blockerKeys(issue,prefs=defaults){
    if(!matchesStatus(issue.fields?.status,prefs.blockedStatusNames??defaults.blockedStatusNames))return [];
    if(!Array.isArray(issue.fields.issuelinks))throw new Error('Jira не вернула связи блокировки.');
    const keys=[];
    for(const link of issue.fields.issuelinks){
      if(link.inwardIssue && normalized(link.type?.inward)==='is blocked by')keys.push(link.inwardIssue.key);
      if(link.outwardIssue && normalized(link.type?.outward)==='is blocked by')keys.push(link.outwardIssue.key);
    }
    if(keys.some(k=>! /^[A-Z][A-Z0-9_]*-\d+$/.test(k||'')))throw new Error('Неизвестный ключ блокирующей задачи.');
    return [...new Set(keys)];
  }
  function blockage(blockers,prefs=defaults){
    if(!blockers.length)return null;
    const unresolved=blockers.filter(b=>!b.error && b.status && !matchesStatus(b.status,prefs.unblockingStatusNames??defaults.unblockingStatusNames));
    const unknown=blockers.filter(b=>b.error || !b.status);
    return {type:'flagged',text:unresolved.length?'ЗАБЛОКИРОВАНА':unknown.length?'БЛОКИРОВКА: ?':'РАЗБЛОКИРОВАНА',tone:unresolved.length?'blocked':unknown.length?'unknown':'unblocked',title:blockers.map(b=>`${b.key}: ${b.error||b.status?.name||'Статус неизвестен'}`).join('\n')};
  }
  // Fixed Russian duration notation, with decimal half-expand rounding as Intl uses.
  // Work from the shortest decimal representation: binary toFixed rounds 1.005 incorrectly.
  function durationNumber(value) {
    const [mantissa,exponent='0']=String(value).split('e'),[whole,fraction='']=mantissa.split('.');
    let hundredths=BigInt(whole+fraction);
    const scale=2+Number(exponent)-fraction.length;
    if(scale>=0)hundredths*=10n**BigInt(scale);
    else{const divisor=10n**BigInt(-scale);hundredths=(hundredths+divisor/2n)/divisor;}
    const digits=String(hundredths).padStart(3,'0'),decimal=digits.slice(-2).replace(/0+$/,'');
    const integer=digits.slice(0,-2).replace(/\B(?=(\d{3})+(?!\d))/g,'\u00a0');
    return (Object.is(value,-0)?'-':'')+integer+(decimal?','+decimal:'');
  }
  function formatHours(hours,unit='hours'){
    if(hours==null||!Number.isFinite(hours)||hours<0)return '—';
    const divisor={hours:1,days:24,weeks:168}[unit];
    if(!divisor)throw new Error('Неизвестная единица времени.');
    return `${hours>0&&hours/divisor<0.005?'< 0,01':durationNumber(hours/divisor)} ${{hours:'ч',days:'д',weeks:'нед'}[unit]}`;
  }
  function jiraTimes(issue,mode='last',now=Date.now(),prefs=defaults){
    const h=issue.changelog,f=issue.fields,created=Date.parse(f.created);
    if(!h||h.startAt!==0||!Array.isArray(h.histories)||h.total!==h.histories.length||!Number.isFinite(created)||created>now||!f.status?.id)throw new Error('Jira вернула неполную историю: время неизвестно.');
    const changes=h.histories.flatMap(e=>(e.items||[]).filter(i=>i.field==='status').map(i=>({...i,at:Date.parse(e.created)}))).sort((a,b)=>a.at-b.at);
    if(changes.some(c=>!Number.isFinite(c.at)||c.at<created||c.at>now||c.from==null||c.to==null))throw new Error('Некорректная история статусов.');
    const measure=JbpWorkCalendar.clock(JbpWorkCalendar.fromPrefs(prefs),created,now);
    let id=String(changes[0]?.from??f.status.id),name=changes[0]?.fromString||f.status.name||id,since=created;
    const visits=new Map();
    function add(end){const prior=visits.get(id)||{id,name,total:0,last:0};prior.name=name;prior.last=measure(since,end);prior.total+=prior.last;visits.set(id,prior);}
    for(const c of changes){if(String(c.from)!==id)throw new Error('История переходов не согласована.');add(c.at);id=String(c.to);name=c.toString||id;since=c.at;}
    if(id!==String(f.status.id))throw new Error('Текущий статус не совпадает с историей.');add(now);
    return [...visits.values()].map(v=>({id:v.id,name:v.name,current:v.id===id,hours:mode==='total'?v.total:v.last}));
  }
  function addedKeys(report) {
    const raw = report.contents?.issueKeysAddedDuringSprint;
    if (Array.isArray(raw) && raw.every(k => typeof k === 'string')) return new Set(raw);
    if (raw && typeof raw === 'object' && !Array.isArray(raw) && Object.values(raw).every(v => typeof v === 'boolean')) return new Set(Object.keys(raw).filter(k => raw[k]));
    throw new Error('Sprint Report: неизвестный формат добавленных задач.');
  }
  function timepieceHours(cell,format='hours'){
    if(cell && /^\d+(\.\d+)?$/.test(String(cell.raw)))return Number(cell.raw)/3600000;
    if(!cell || !/^\d+(\.\d+)?$/.test(String(cell.value)))return null;
    const multiplier={hours:1,days:24,minutes:1/60,seconds:1/3600,milliseconds:1/3600000}[format];
    return multiplier==null?null:Number(cell.value)*multiplier;
  }
  function timepieceStatuses(data,key,statusId,mode='last',unit='hours'){
    if(data.multiVisitBehavior && data.multiVisitBehavior!==mode)throw new Error('Timepiece вернул другой режим визитов.');
    if(data.calendar?.calendarSuccessfullyLoaded===false)throw new Error('Timepiece не смог загрузить выбранный календарь.');
    const row=data.table?.body?.rows?.find(r=>r.headerColumns?.some(c=>c.id==='issuekey'&&normalized(c.value)===normalized(key)));
    if(!Array.isArray(row?.valueColumns))throw new Error('Timepiece: задача не найдена в ответе.');
    const names=new Map((data.table.header?.valueColumns||[]).map(c=>[String(c.id),String(c.value)]));
    const values=row.valueColumns.map(cell=>{
      const current=String(cell.id)===String(statusId);
      let hours=timepieceHours(cell,data.viewFormat||'hours');
      // Outside working hours Timepiece may omit the duration but explicitly report a zero current state.
      const state=current&&Array.isArray(row.currentState)?row.currentState.find(s=>String(s.id)===String(statusId)):null;
      if(hours==null&&current&&String(cell.count)==='0'&&timepieceHours(state,data.viewFormat||'hours')===0)hours=0;
      return {id:String(cell.id),name:names.get(String(cell.id))||(current?'Текущий статус':`Статус ${cell.id}`),current,hours,text:formatHours(hours,unit)};
    });
    if(!values.some(v=>v.current&&v.hours!=null))throw new Error('Timepiece: длительность текущего статуса не найдена или формат ответа отличается.');
    return values;
  }
  function timepieceValue(data,key,statusId,mode='last',unit='hours'){return timepieceStatuses(data,key,statusId,mode,unit).find(v=>v.current).text.replace(' ч','ч');}
  function parentList(value){return [...new Set(String(value||'').split(/[\n,]/).map(v=>v.trim()).filter(Boolean))];}
  function parentKey(value){if(value==null||value==='')return null;const v=typeof value==='object'?(value.key||value.data?.key):value;if(!/^[A-Z][A-Z0-9_]*-\d+$/.test(v||''))throw Error('Неизвестный формат ссылки на родителя.');return v;}
  function parentText(value){if(value==null||value==='')return 'Не заполнено';if(Array.isArray(value))return value.length?value.map(parentText).join(', '):'Не заполнено';if(typeof value==='object'){for(const k of ['displayName','name','value','key'])if(value[k]!=null)return parentText(value[k]);return JSON.stringify(value);}return String(value);}
  function cardFieldConfig(fields,names){return parentList(names).map(name=>{try{const id=resolveBuildField(fields,name);return {id,name:fields.find(f=>f.id===id).name};}catch(e){return {name,error:e.message};}});}
  function cardValue(value,depth=0){
    if(depth>8)return '…';
    if(value==null||value===''||(Array.isArray(value)&&!value.length))return '';
    if(typeof value==='boolean')return value?'Да':'Нет';
    if(Array.isArray(value))return value.slice(0,50).map(v=>cardValue(v,depth+1)).filter(Boolean).join(', ')+(value.length>50?'…':'');
    if(typeof value==='object'){
      if(value.type==='doc'||value.type==='paragraph')return (value.content||[]).map(v=>cardValue(v,depth+1)).join(value.type==='doc'?'\n':'');
      if(value.type==='text')return String(value.text||'');
      if(value.type==='hardBreak')return '\n';
      for(const key of ['displayName','name','value','key'])if(value[key]!=null)return cardValue(value[key],depth+1)+(value.child?' / '+cardValue(value.child,depth+1):'');
      return JSON.stringify(value);
    }
    return String(value);
  }
  function cardFieldValues(fields,config){return config.map(f=>{const missing=!f.id||!Object.hasOwn(fields,f.id),value=missing?'':cardValue(fields[f.id]);return {name:f.name,value:value.length>12000?value.slice(0,12000)+'…':value,empty:!missing&&!value,error:f.error||(missing?'Поле недоступно':'')};});}
  async function cardParent(issue,links,source,fetchParent){
    let current=issue;const seen=new Set([issue.key]);
    for(const link of source==='component'?[links.epic,links.component]:[links.epic]){
      if(!link||!Object.hasOwn(current.fields,link))throw Error('Поле связи с родителем недоступно.');
      const key=parentKey(current.fields[link]);if(!key)return null;
      if(seen.has(key))throw Error('Цикл родительских связей.');seen.add(key);current=await fetchParent(key);
    }
    return current;
  }
  function parentConfig(fields,p){const resolve=name=>{const id=resolveBuildField(fields,name);return {id,name:fields.find(f=>f.id===id).name};};return {epic:resolve(p.epicLinkField).id,component:p.componentFields?resolve(p.componentLinkField).id:null,epicFields:parentList(p.epicFields).map(resolve),componentFields:parentList(p.componentFields).map(resolve)};}
  async function parentInfo(issue,p,c,fetchParent){
    if(!matchesStatus({name:issue.fields.issuetype?.name},p.parentTypes))return null;
    const lines=[];let current=issue;
    for(const [label,link,fields] of [['Epic',c.epic,c.epicFields],['Component',c.component,c.componentFields]]){
      if(!link)break;
      if(!Object.hasOwn(current.fields,link)){lines.push(label+': поле связи недоступно');break;}
      const key=parentKey(current.fields[link]);if(!key){lines.push(label+': родитель не назначен');break;}
      if(key===issue.key||key===current.key){lines.push(label+': цикл родительских связей');break;}
      try{current=await fetchParent(key);}catch(e){lines.push(label+' · '+key+': '+e.message);break;}
      lines.push(label+' · '+key);
      for(const field of fields)lines.push(field.name+': '+(Object.hasOwn(current.fields,field.id)?parentText(current.fields[field.id]):'Поле недоступно'));
    }
    return lines.join('\n');
  }
  return {jiraStyles,cardParent,cardFieldConfig,cardValue,cardFieldValues,parentList,parentKey,parentText,parentConfig,parentInfo,defaults,validate,resolveBuildField,hasBuild,statusRules,resolveStatusRules,duration,statusSince,daily,isDone,blockerKeys,blockage,formatHours,jiraTimes,addedKeys,timepieceValue,timepieceStatuses};
})();
