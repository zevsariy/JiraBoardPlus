// The worker searches first. Only native Jira can edit the board, in a fresh tab.
const JbpLaneSchedule = (() => {
  const prefix='jbpLaneTimer:', cleanup='jbpLaneClose:';
  const running=new Set();
  const durations=[30,60,180,360,720,1440];
  const get=async (key,area=chrome.storage.local)=>(await area.get(key))[key];
  const set=(key,value)=>chrome.storage.local.set({[key]:value});
  const profileKey=(base,board)=>'jbpSwimlanes:'+base+':'+board;
  const timerKey=(base,board)=>prefix+base+':'+board;
  const stable=value=>JSON.stringify(value,(_,v)=>v && typeof v==='object' && !Array.isArray(v)
    ? Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])) : v);
  const same=(a,b)=>stable(a)===stable(b);
  const current=async()=>JbpConnection.from(await read()).baseUrl;
  async function restore(all) {
    for(const [key,value] of Object.entries(all)){
      if(!key.startsWith(prefix) || !durations.includes(value?.minutes) ||
         timerKey(value.base,value.board)!==key || await chrome.alarms.get(key)) continue;
      await chrome.alarms.create(key,{periodInMinutes:value.minutes});
    }
  }
  async function configure(base,board,minutes,config){
    const key=timerKey(base,board);
    if(minutes===0){
      await chrome.storage.local.remove(key);
      await chrome.alarms.clear(key);
      return null;
    }
    const profile=await get(profileKey(base,board));
    if(!durations.includes(minutes) || !profile?.config?.jql || !same(profile.config,config))
      throw Error('Сначала примените настройки группировки к доске.');
    const value={base,board,minutes,config:profile.config,revision:crypto.randomUUID()};
    await set(key,value);
    try {await chrome.alarms.create(key,{periodInMinutes:minutes});}
    catch(error){await chrome.storage.local.remove(key);throw error;}
    return value;
  }
  async function record(key,job,message){
    const value=await get(key);
    if(value?.revision===job.revision)
      await set('result:'+key,{revision:job.revision,last:Date.now(),message});
  }
  async function finish(id,message){
    const k=cleanup+id;
    const job=await get(k,chrome.storage.session);
    if(!job)return;
    await chrome.storage.session.remove(k);
    await chrome.alarms.clear(k);
    await record(job.key,job,message);
    const tab=await chrome.tabs.get(id).catch(()=>null);
    if(tab && !tab.active && tab.url===job.url && !tab.pendingUrl) await chrome.tabs.remove(id);
  }
  async function tick(key){
    if(key.startsWith(cleanup))return finish(Number(key.slice(cleanup.length)),'Нет ответа Jira. Проверьте вход и настройки доски.');
    if(!key.startsWith(prefix) || running.has(key))return;
    running.add(key);
    let timer;
    try {
      timer=await get(key);
      if(!timer)return chrome.alarms.clear(key);
      const {base,board,minutes,config}=timer;
      if(!durations.includes(minutes) || !/^\d+$/.test(board) || key!==timerKey(base,board) ||
        base!==await current() || !await chrome.permissions.contains({origins:[new URL(base).origin+'/*']})) return;
      const profile=await get(profileKey(base,board));
      const report=msg=>record(key,timer,msg);
      if(!profile?.config || !same(profile.config,config))
        return report('Пауза. Настройки изменены, сохраните расписание заново.');
      if((await chrome.tabs.query({url:base+'/secure/RapidView.jspa*'})).some(t=>
        t.url && new URL(t.url).searchParams.get('rapidView')===board))
        return report('Пропуск. Открыта настройка этой доски.');
      let budget=12;
      async function reserve(){
        if((await get(key))?.revision!==timer.revision)throw Error('Расписание остановлено');

        if(--budget<0) throw Error('Превышен лимит запросов');
      }
      const groups=await JbpSwimlanes.load(config,JbpSwimlanes.client(base,reserve));
      const estimated=JbpSwimlanes.plan(groups,Object.values(profile.saved).filter(r=>r.id),profile.saved,config.components);
      const changes=JbpSwimlanes.automatic(estimated);
      if(!changes.length)
        return report(estimated.some(a=>['Удалить','Конфликт'].includes(a.kind))?'Нужна ручная проверка строк.':'Состав групп не изменился.');
      if(changes.length>20)return report('Больше 20 изменений. Примените вручную.');
      if((await get(key))?.revision!==timer.revision || !same(profile,await get(profileKey(base,board))))return;
      const url=base+'/secure/RapidView.jspa?rapidView='+board+'&tab=swimlanes';
      const tab=await chrome.tabs.create({active:false,url:'about:blank'});
      const k=cleanup+tab.id;
      await chrome.storage.session.set({[k]:{key,url,revision:timer.revision,groups,expires:Date.now()+120000}});
      await chrome.alarms.create(k,{when:Date.now()+120000});
      try {await chrome.tabs.update(tab.id,{url});}
      catch {await finish(tab.id,'Не удалось открыть настройки доски.');}
    } catch {
      if(timer)await record(key,timer,'Не удалось завершить проверку. Проверьте вход, права и JQL.');
    } finally {running.delete(key);}
  }
  async function message(msg,sender,base){
    const key=timerKey(base,msg.board);
    if(msg.op==='set')return configure(base,msg.board,msg.minutes,msg.config);
    const timer=await get(key);
    if(msg.op==='status'){
      const result=await get('result:'+key);
      return timer ? {...timer,...(result?.revision===timer.revision?result:{})} : null;
    }
    const id=sender.tab.id;
    const job=await get(cleanup+id,chrome.storage.session);
    if(!job || job.key!==key){
      if(msg.op==='job')return null;
      throw Error('Нет активного задания');
    }
    if(msg.op==='finish')return finish(id,msg.result);
    if(!timer || timer.revision!==job.revision || Date.now()>=job.expires ||
       !same(timer.config,(await get(profileKey(base,msg.board)))?.config))
      throw Error('Расписание остановлено или изменено.');
    const tab=await chrome.tabs.get(id);
    if(tab.active || tab.url!==job.url)throw Error('Вкладка используется.');
    if(msg.op==='job')return {groups:job.groups,config:timer.config};
    if(msg.op==='check')return true;
    throw Error('Неизвестная команда');
  }
  return {restore,tick,message};
})();
