/* Shared, pure working-time engine. No storage, network or automatic activation. */
globalThis.JbpWorkCalendar??=(()=>{
 const H=3600000,DAY=24*H,clockCache=new Map(),validZones=new Set();
 let platformZones;
 const date=s=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s+'T00:00Z'))&&new Date(s+'T00:00Z').toISOString().slice(0,10)===s;
 const defaults={workCalendarEnabled:false,workCalendarZone:'Europe/Moscow',workCalendarDays:'1,2,3,4,5',workCalendarStart:'00:00',workCalendarEnd:'24:00',workCalendarHolidays:'',workCalendarWorkingDates:'',workCalendarShortDates:''};
 const list=value=>String(value||'').split(/[\s,]+/).filter(Boolean);
 function fromPrefs(p={}){p={...defaults,...p};for(const key of Object.keys(defaults).filter(k=>k!=='workCalendarEnabled'))if(typeof p[key]!=='string'||p[key].length>60000)throw Error('Рабочий календарь: некорректное значение '+key);return calendar({mode:p.workCalendarEnabled?'business':'elapsed',zone:p.workCalendarZone,days:list(p.workCalendarDays).map(Number),start:p.workCalendarStart,end:p.workCalendarEnd,holidays:list(p.workCalendarHolidays),workingDates:list(p.workCalendarWorkingDates),shortDates:list(p.workCalendarShortDates)});}
 function describe(c){c=calendar(c);return c.mode==='elapsed'?'Календарное время · 24×7':`Рабочее время · ${c.zone} · ${c.start}–${c.end} · исключены выходные и нерабочие даты`;}
 function effective(local,shared){return shared?.mode==='business'?calendar(shared):calendar(local);}
 function calendar(input={}){
  const c={mode:input.mode||'elapsed',zone:input.zone||'UTC',days:input.days||[1,2,3,4,5],start:input.start||'09:00',end:input.end||'18:00',holidays:input.holidays||[],workingDates:input.workingDates||[],shortDates:input.shortDates||[]};
  if(!['elapsed','business'].includes(c.mode))throw Error('Выберите календарное или рабочее время.');
  if(!platformZones){try{platformZones=new Set(Intl.supportedValuesOf?.('timeZone')||[]);}catch{platformZones=new Set();}}
  if(typeof c.zone!=='string'||!platformZones.has(c.zone)&&!validZones.has(c.zone)){
   try{new Intl.DateTimeFormat('en',{timeZone:c.zone}).format();}catch{throw Error('Укажите часовой пояс, например Europe/Moscow.');}
   // Timezone support is stable within this runtime; calendar values remain mutable.
   if(typeof c.zone==='string'){if(validZones.size>=64)validZones.delete(validZones.values().next().value);validZones.add(c.zone);}
  }
  if(!Array.isArray(c.days)||!c.days.length||c.days.some(d=>!Number.isInteger(d)||d<0||d>6))throw Error('Выберите рабочие дни.');
  c.days=[...new Set(c.days)];
  if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(c.start)||!(/^([01]\d|2[0-3]):[0-5]\d$/.test(c.end)||c.end==='24:00')||c.start>=c.end)throw Error('Начало рабочего дня должно быть раньше окончания. Ночные смены не поддерживаются.');
  for(const key of ['holidays','workingDates','shortDates']){if(!Array.isArray(c[key])||c[key].length>5000||c[key].some(d=>typeof d!=='string'||!date(d)))throw Error('Календарь: даты ГГГГ-ММ-ДД, до 5000 дат каждого вида.');c[key]=[...new Set(c[key])].sort();}
  if(c.holidays.some(d=>c.workingDates.includes(d)))throw Error('Дата не может быть одновременно рабочей и нерабочей.');
  return c;
 }
 // Prefix sums of UTC working windows make interval queries independent of issue lifetime.
 function clock(c,min,max){
  c=calendar(c);if(c.mode==='elapsed')return (a,b)=>Math.max(0,b-a)/H;
  if(!Number.isFinite(min)||!Number.isFinite(max)||max<min)return ()=>0;
  if(max-min>100*366*DAY)throw Error('История длиннее 100 лет: проверьте даты задач.');
  const firstYear=new Date(min).getUTCFullYear(),lastYear=new Date(max).getUTCFullYear();min=Date.UTC(firstYear,0,1);max=Date.UTC(lastYear+1,0,1);
  const cacheKey=JSON.stringify([c,firstYear,lastYear]);if(clockCache.has(cacheKey))return clockCache.get(cacheKey);
  const format=new Intl.DateTimeFormat('en-CA',{timeZone:c.zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
  const parts=t=>Object.fromEntries(format.formatToParts(t).filter(p=>p.type!=='literal').map(p=>[p.type,Number(p.value)]));
  const wall=t=>{const p=parts(t);return Date.UTC(p.year,p.month-1,p.day,p.hour,p.minute,p.second);};
  const utc=(day,time,isEnd=false)=>{const [h,m]=time.split(':').map(Number),target=day+h*H+m*60000;
   const offsets=[...new Set([-12*H,0,12*H].map(delta=>wall(target+delta)-(target+delta)))],candidates=offsets.map(offset=>target-offset),exact=candidates.filter(t=>wall(t)===target).sort((a,b)=>a-b);
   // Repeated times: earliest start/latest end. Missing times shift forward by the DST gap.
   if(exact.length)return isEnd?exact.at(-1):exact[0];return candidates.filter(t=>wall(t)>target).sort((a,b)=>wall(a)-wall(b))[0];
  };
  const windows=[],prefix=[0],holiday=new Set(c.holidays),working=new Set(c.workingDates),short=new Set(c.shortDates);
  for(let d=Math.floor(min/DAY)*DAY-2*DAY;d<=max+2*DAY;d+=DAY){const label=new Date(d).toISOString().slice(0,10);if(holiday.has(label)||!working.has(label)&&!c.days.includes(new Date(d).getUTCDay()))continue;const a=utc(d,c.start),b=utc(d,c.end,true)-(short.has(label)?H:0);if(b>a){windows.push([a,b]);prefix.push(prefix.at(-1)+b-a);}}
  const integral=t=>{let lo=0,hi=windows.length;while(lo<hi){const mid=(lo+hi)>>1;if(windows[mid][1]<=t)lo=mid+1;else hi=mid;}return prefix[lo]+(lo<windows.length?Math.max(0,Math.min(t,windows[lo][1])-windows[lo][0]):0);};
  const measure=(a,b)=>Math.max(0,integral(b)-integral(a))/H;if(clockCache.size>=4)clockCache.delete(clockCache.keys().next().value);clockCache.set(cacheKey,measure);return measure;
 }
 return {defaults,date,list,calendar,clock,fromPrefs,describe,effective};
})();
