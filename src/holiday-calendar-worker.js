/* Optional external calendar. Only the standalone settings page can authorize/download. */
(() => {
 const ORIGIN='https://calendar.kuzyak.in/*',KEY='jbpHolidayConsent',CACHE='jbpHolidayCache',pending=new Map();
 const clean=(data,year)=>{
  if(!data||data.year!==year)throw Error('Календарь вернул другой год.');
  const dates=key=>{if(!Array.isArray(data[key])||data[key].length>366)throw Error('Некорректный список дат: '+key);return data[key].map(item=>{const value=item?.date;if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}(?:T00:00:00(?:\.000)?Z)?$/.test(value)||!JbpWorkCalendar.date(value.slice(0,10))||Number(value.slice(0,4))!==year)throw Error('Некорректная дата производственного календаря.');return value.slice(0,10);});};
  const holidays=[...new Set([...dates('holidays'),...dates('transferredHolidays')])].sort(),workingDates=[...new Set(dates('workingWeekends'))].sort(),shortDates=[...new Set(dates('shortDays'))].sort();
  JbpWorkCalendar.calendar({holidays,workingDates,shortDates});return {year,holidays,workingDates,shortDates,source:'https://calendar.kuzyak.in/api/calendar/'+year+'/holidays',loadedAt:new Date().toISOString()};
 };
 async function message(m,sender){
  if(sender.id!==chrome.runtime.id||String(sender.url||'').split(/[?#]/)[0]!==chrome.runtime.getURL('settings.html'))throw Error('Откройте отдельную страницу настроек расширения.');
  if(m.op==='get')return {allowed:(await chrome.storage.local.get(KEY))[KEY]?.allowed===true};
  if(m.op==='consent'){
   if(typeof m.allowed!=='boolean')throw Error('Некорректное разрешение.');
   await JbpStorage.transaction(async raw=>{await raw.set({[KEY]:{allowed:m.allowed,revision:crypto.randomUUID()}});});
   return {allowed:m.allowed};
  }
  if(m.op!=='load'||!Number.isInteger(m.year)||m.year<2000||m.year>2100)throw Error('Выберите год от 2000 до 2100.');
  const consent=(await chrome.storage.local.get(KEY))[KEY];if(consent?.allowed!==true)throw Error('Сначала явно разрешите загрузку календаря.');
  if(!await chrome.permissions.contains({origins:[ORIGIN]}))throw Error('Нет разрешения браузера на calendar.kuzyak.in.');
  const key=consent.revision+':'+m.year;if(pending.has(key))return pending.get(key);
  const task=(async()=>{
   const all=(await chrome.storage.local.get(CACHE))[CACHE]||{},cached=all[m.year];
   if(cached&&Date.now()-Date.parse(cached.loadedAt)>=0&&Date.now()-Date.parse(cached.loadedAt)<86400000)return {...cached,cached:true};
   const response=await fetch('https://calendar.kuzyak.in/api/calendar/'+m.year+'/holidays',{credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',cache:'no-cache',headers:{Accept:'application/json'},signal:AbortSignal.timeout(15000)});
   if(!response.ok)throw Error('Календарь: HTTP '+response.status+'. Сохранённые даты не изменены.');
   if(!response.headers.get('content-type')?.includes('application/json'))throw Error('Календарь вернул не JSON.');
   const reader=response.body.getReader(),chunks=[];let length=0;try{for(;;){const {done,value}=await reader.read();if(done)break;length+=value.byteLength;if(length>1048576){await reader.cancel();throw Error('Ответ календаря больше 1 МБ.');}chunks.push(value);}}finally{reader.releaseLock();}
   const bytes=new Uint8Array(length);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}const value=clean(JSON.parse(new TextDecoder().decode(bytes)),m.year);
   await JbpStorage.transaction(async raw=>{const latest=(await chrome.storage.local.get(KEY))[KEY];if(latest?.allowed!==true||latest.revision!==consent.revision)throw Error('Разрешение отозвано. Даты не применены.');const cache=(await chrome.storage.local.get(CACHE))[CACHE]||{};await raw.set({[CACHE]:{...cache,[m.year]:value}});});return value;
  })();pending.set(key,task);try{return await task;}finally{pending.delete(key);}
 }
 globalThis.JbpHolidayCalendar={message,clean};
 chrome.runtime.onMessage.addListener((m,sender,reply)=>{if(m?.type!=='holidayCalendar')return;message(m,sender).then(data=>reply({ok:true,data}),e=>reply({ok:false,error:e.message}));return true;});
})();
