(() => {
  const board = new URL(location.href).searchParams.get('rapidView');
  if (!/^\d+$/.test(board)) return;
  const base = location.origin + location.pathname.split('/secure/RapidView.jspa')[0];

  const tableId = 'ghx-swimlane-table';
  const selector = 'tr[data-id][data-query].aui-restfultable-readonly';
  function ready() {
    const table = document.getElementById(tableId);
    if (!table || !table.getClientRects().length || document.getElementById('jbp-lanes')) return;
    mount(table);
  }
  window.addEventListener('hashchange',ready);
  document.addEventListener('click',event=>{
    if (event.target.closest('a[href*="tab=swimlanes"]')) watch();
  });
  function watch(){
    ready();
    if (document.getElementById('jbp-lanes')) return;
    const observer = new MutationObserver(()=>{
      ready();
      if (document.getElementById('jbp-lanes')) observer.disconnect();
    });
    observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['class','style']});
    setTimeout(()=>observer.disconnect(),10000);
  }
  watch();

  const search = JbpSwimlanes.client(base);

  function mount(table) {
    const bar=JbpJiraUI.bar('jbp-lanes');
    bar.innerHTML=`<span class="jbp-tag">JBP</span><strong>Свимлейны</strong>
      <span class="jbp-subtle" role="status"></span>
      <button type="button" class="jbp-link" disabled>Правила</button>
      <button type="button" class="jbp-link" disabled>Расписание</button>
      <button type="button" class="jbp-primary" disabled>Проверить изменения</button>`;
    const [rulesBtn,timeBtn,checkBtn]=bar.querySelectorAll('button');
    const summary=bar.querySelector('[role=status]');
    const {node:panel,body,footer,show}=JbpJiraUI.dialog('jbp-lane-dialog');
    body.innerHTML=`
      <div class="jbp-stack" data-rules>
        <div><label class="jbp-label" for="jbp-source">Группировать по</label>
          <select id="jbp-source"><option value="parents">Родительской задаче</option><option value="components">Полю Components в Jira</option></select></div>
        <div><label class="jbp-label" for="jbp-root-jql">JQL родительских задач</label><input id="jbp-root-jql" aria-describedby="jbp-source-help">
          <div class="jbp-subtle" id="jbp-source-help"></div></div>
        <div class="lane-parent"><label class="jbp-label" for="jbp-parent-id">Связь эпика с родителем</label>
          <div class="jbp-row"><div style="flex:1 1 170px"><input id="jbp-parent-id" placeholder="ID поля, например customfield_12345"></div>
            <button type="button">Выбрать поле</button>
            <button type="button" class="jbp-link" data-manual>Ввести ID</button></div>
          <select hidden aria-label="Поле связи из Jira"></select></div>
        <label><input type="checkbox"> Только незакрытые родительские задачи</label>
        <label><input type="checkbox"> Только группы с открытыми задачами в эпиках
          <div class="jbp-subtle">Учитываются доступные вам задачи, в том числе вне доски.</div></label>
      </div>
      <div class="jbp-stack" data-time hidden>
        <div><label class="jbp-label" for="jbp-lane-time">Автообновление</label>
          <select id="jbp-lane-time">
            <option value="0">Выключено</option><option value="30">Каждые 30 минут</option>
            <option value="60">Каждый час</option><option value="180">Каждые 3 часа</option>
            <option value="360">Каждые 6 часов</option><option value="720">Каждые 12 часов</option>
            <option value="1440">Раз в сутки</option>
          </select></div>
        <span role="status"></span>
        <div class="jbp-subtle">JBP добавляет и обновляет строки при запущенном Chrome. После сохранения закройте настройки доски. Удаление подтверждается вручную.</div>
      </div>
      <div role="status" class="jbp-message"></div><div class="results"></div>`;
    footer.innerHTML=`<button type="button" class="jbp-link">Назад</button>
      <button type="button" class="jbp-primary">Проверить изменения</button>
      <button type="button" class="jbp-primary">Применить</button>
      <button type="button" class="jbp-primary">Сохранить расписание</button>
      <button type="button" class="jbp-link">Отмена</button>`;
    table.before(bar,panel);
    const [back,preview,apply,commit,cancel]=footer.children;
    const rules=body.querySelector('[data-rules]'),schedule=body.querySelector('[data-time]');
    const [jql,field,openRoots,activeOnly]=rules.querySelectorAll('input');
    const [mode,picker,interval]=body.querySelectorAll('select');
    const lookup=rules.querySelector('button'),notice=schedule.querySelector('[role=status]');
    const status=body.querySelector('.jbp-message'),results=body.querySelector('.results');
    const manual=rules.querySelector('[data-manual]');
    function editId(){
      field.parentElement.hidden=false;
      manual.hidden=true;
      field.focus();
    }
    manual.onclick=editId;
    let state, snapshot, actions=[], config, timer, busy=false;
    function page(view,title){
      rules.hidden=preview.hidden=view!=='rules';
      schedule.hidden=commit.hidden=view!=='time';
      results.hidden=back.hidden=view!=='review';
      apply.hidden=true;
      cancel.textContent=view==='done'?'Закрыть':'Отмена';
      status.textContent='';
      show(title);
    }
    function describe(){
      const count=Object.entries(state.saved).filter(([id,r])=>r.id && id.startsWith('component-')===!!state.config?.components).length;
      bar.querySelector('strong').textContent=!state.config?'Свимлейны':state.config.components?'По компонентам':'По родителям эпиков';
      const unit=count%100>=11 && count%100<=14?'групп':count%10===1?'группа':[2,3,4].includes(count%10)?'группы':'групп';
      summary.textContent=state.config?count+' '+unit+' · '+(timer?.minutes?interval.selectedOptions[0].textContent:'Вручную'):'Настройте группировку';
      checkBtn.hidden=!state.config;
      rulesBtn.textContent=state.config?'Правила':'Настроить правила';
      rulesBtn.className=state.config?'jbp-link':'jbp-primary';
      timeBtn.hidden=!state.config && !timer?.minutes;
    }
    function showMode(){
      const components = mode.value==='components';
      field.closest('.lane-parent').hidden=openRoots.parentElement.hidden=components;
      jql.previousElementSibling.textContent=components?'JQL для эпиков без ORDER BY':'JQL родительских задач';
      jql.placeholder=components?'project = ABC':'key in (ABC-1, ABC-2)';
      panel.querySelector('#jbp-source-help').textContent=components?
        'Группировка по полю Components на эпике. Эпики без компонента пропускаются.':
        'Одна строка на каждую родительскую задачу из запроса.';
    }
    mode.onchange=showMode;
    lookup.onclick=async()=>{
      status.textContent='Загружаем поля…';lock(true);
      try {
        const fields=(await search.fields()).filter(f=>/^customfield_\d+$/.test(f.id) && f.searchable!==false);
        if (!fields.length) throw Error('Нет доступных полей');
        fields.sort((a,b)=>a.name.localeCompare(b.name));
        picker.replaceChildren(new Option('Ввести ID вручную',''),...fields.map(f=>new Option(f.name+' · '+f.id,f.id)));
        if (fields.some(f=>f.id===field.value)) picker.value=field.value;
        else {
          const placeholder=new Option('Выберите поле связи','');
          placeholder.disabled=true;
          picker.prepend(placeholder);
          picker.selectedIndex=0;
        }
        status.textContent='';
        picker.hidden=false;

        field.closest('.jbp-row').hidden=true;
        field.closest('.lane-parent').querySelector('label').htmlFor=picker.id='jbp-parent-choice';
        picker.focus();
      } catch(error){status.textContent=error.message+' Введите ID поля вручную.';}
      finally {lock(false);if(!picker.hidden)picker.focus();}
    };
    picker.onchange=()=>{
      if (picker.value) field.value=picker.value;
      else {
        picker.hidden=true;
        field.closest('.jbp-row').hidden=false;
        field.closest('.lane-parent').querySelector('label').htmlFor=field.id;
        editId();
      }
    };
    async function command(op,params={}){
      const response=await chrome.runtime.sendMessage({type:'swimlaneProfile',board,op,...params});
      if(!response?.ok)throw Error(response?.error || 'Нет связи с расширением');
      return response.data;
    }
    function settings(){
      return {components:mode.value==='components',jql:jql.value.trim(),field:field.value.trim(),openRoots:openRoots.checked,activeOnly:activeOnly.checked};
    }
    function updateScheduleButton(){
      commit.disabled=busy || Number(interval.value)===(Number(timer?.minutes)||0);
    }
    interval.onchange=updateScheduleButton;
    function displayTimer(timer){
      interval.value=String(timer?.minutes || 0);
      updateScheduleButton();
      notice.textContent=timer ? timer.last ? new Date(timer.last).toLocaleString()+' · '+timer.message :
        'Включено · интервал '+timer.minutes+' мин.' : 'Автообновление выключено';
    }
    async function profile(value){
      const response=await chrome.runtime.sendMessage({type:'swimlaneProfile',board,profile:value});
      if(!response?.ok) throw Error(response?.error || 'Нет связи с расширением');
      return response.data || {saved:{}};
    }
    const read = ()=>profile();
    const save = ()=>profile(state);
    function restoreRules(){
      mode.value=state.config?.components?'components':'parents';
      showMode();
      jql.value=state.config?.jql || '';
      field.value=state.config?.field || '';
      field.parentElement.hidden=true;
      manual.hidden=false;
      manual.textContent=field.value?'Показать ID':'Ввести ID';
      lookup.textContent=field.value?'Изменить поле':'Выбрать поле';
      picker.hidden=true;
      field.closest('.jbp-row').hidden=false;
      field.closest('.lane-parent').querySelector('label').htmlFor=field.id;
      openRoots.checked=!!state.config?.openRoots;
      activeOnly.checked=!!state.config?.activeOnly;
    }
    function lock(value){
      busy=value;
      for(const button of bar.querySelectorAll('button'))button.disabled=value;
      for(const control of panel.querySelectorAll('button,input,select'))control.disabled=value;
      updateScheduleButton();
      panel.setAttribute('aria-busy',String(value));
    }
    async function init(){
      lock(true);
      try {
        const job=await command('job');
        if(job?.groups){await scheduled(job);return;}
        [state,timer]=await Promise.all([read(),command('status')]);
        displayTimer(timer);
        describe();
        lock(false);
      }catch(error){summary.textContent=error.message;}
    }
    let origin;
    bar.addEventListener('click',event=>{origin=event.target.closest('button') || origin;},true);
    panel.addEventListener('close',()=>{if(!busy && !panel.open)origin?.focus();});
    // Keep Jira shortcuts from cancelling the browser's native Escape handling.
    panel.addEventListener('keydown',event=>{
      if(event.key==='Escape')event.stopPropagation();
    });
    panel.oncancel=event=>{if(busy)event.preventDefault();};
    cancel.onclick=()=>panel.close();
    rulesBtn.onclick=()=>{restoreRules();page('rules','Правила группировки');};
    timeBtn.onclick=()=>{displayTimer(timer);page('time','Расписание обновлений');};
    checkBtn.onclick=()=>{restoreRules();preview.onclick();};
    back.onclick=()=>page('rules','Правила группировки');
    commit.onclick=async()=>{
      lock(true);
      try{
        timer=await command('set',{minutes:Number(interval.value),config:state.config});
        displayTimer(timer);
        describe();
        panel.close();
        summary.textContent+=' · Расписание сохранено';
      }catch(error){notice.textContent=error.message;}
      finally{lock(false);if(!panel.open)origin?.focus();}
    };
    function rows() {
      if (!table.isConnected || !table.getClientRects().length ||
          new URL(location.href).searchParams.get('rapidView')!==board ||
          !table.querySelector('#ghx-swimlane-jql-create') ||
          table.querySelector('tr[data-id] input[name=name]') ||
          [...table.querySelectorAll('input[name=name],textarea')].some(e=>e.value.trim()))
        throw Error('Откройте Queries и завершите ручное редактирование.');
      return [...table.querySelectorAll(selector)].map(e=>({
        id:e.dataset.id,name:e.dataset.name,query:e.dataset.query,description:e.dataset.description
      }));
    }
    function updateCount(){
      const count=actions.filter(a=>a.box?.checked).length;
      const moves=results.querySelector('[data-moves]');
      if(moves)moves.hidden=actions.some(a=>a.box && !a.box.checked && a.kind!=='Удалить');
      apply.hidden=!count;
      apply.textContent='Применить ('+count+')';
      cancel.textContent=count?'Отмена':'Закрыть';
    }
    function render(){
      results.replaceChildren();
      const keys=q=>q?.match(/[A-Z][A-Z0-9_]*-\d+/gi)||[];
      for(const action of actions){
        const item=document.createElement('div');
        item.className='jbp-item';
        const label=document.createElement('label');
        if(['Добавить','Обновить','Удалить'].includes(action.kind)){
          action.box=document.createElement('input');
          action.box.type='checkbox';
          action.box.checked=action.kind!=='Удалить';
          action.box.onchange=updateCount;
          label.append(action.box);
        }
        const name=document.createElement('strong');
        name.textContent=action.kind+' · '+action.name;
        label.append(name);
        item.append(label);
        const info=document.createElement('div');
        info.className='jbp-subtle';
        info.textContent=action.kind==='Конфликт'?'Изменено вручную или отсутствует. Проверьте строку в Jira.':action.reason;
        if(!info.textContent){
          const before=keys(action.row?.query),after=keys(action.query);
          const added=after.filter(k=>!before.includes(k)),removed=before.filter(k=>!after.includes(k));
          info.textContent=[added.length?'+ '+added.join(', '):'',removed.length?'− '+removed.join(', '):''].filter(Boolean).join(' · ');
        }
        if(action.key && !config.components && !action.name.startsWith(action.key+' — '))
          info.textContent=[action.key,info.textContent].filter(Boolean).join(' · ');
        item.append(info);
        if(action.query || action.row?.query){
          const details=document.createElement('details'),caption=document.createElement('summary');
          caption.textContent='Показать JQL';
          details.ontoggle=()=>{caption.textContent=details.open?'Скрыть JQL':'Показать JQL';};
          details.append(caption);
          const lines=action.kind==='Обновить'?['Было · '+action.row.query,'Станет · '+action.query]:[action.kind==='Удалить'?action.row.query:action.query || action.row.query];
          for(const text of lines){
            const line=document.createElement('div');
            line.textContent=text;
            details.append(line);
          }
          item.append(details);
        }
        results.append(item);
      }
      const moves=[];
      const owners=new Map();
      for(const a of actions.filter(a=>a.kind==='Обновить')){
        for(const key of keys(a.row.query))owners.set(key,a.name);
      }
      for(const a of actions.filter(a=>a.kind==='Обновить' || a.kind==='Добавить')){
        for(const key of keys(a.query)){
          if(owners.has(key) && owners.get(key)!==a.name)moves.push(key+' · '+owners.get(key)+' → '+a.name);
        }
      }
      if(moves.length){
        const note=document.createElement('div');
        note.className='jbp-item';
        note.dataset.moves='';
        for(const move of moves){
          const line=document.createElement('strong');
          line.textContent=move;
          line.style.display='block';
          note.append(line);
        }
        results.prepend(note);
      }
      status.textContent=!actions.length?'Групп нет. Проверьте JQL и связи эпиков.':
        actions.every(a=>a.kind==='Без изменений')?'Все строки актуальны. Ручные названия сохранены.':
        'Изменения увидят все участники доски. Названия сохранятся.'+(actions.some(a=>a.kind==='Удалить')?' Удаление подтверждается в Jira.':'');
      updateCount();
    }
    async function run(fn){
      lock(true);
      try {await fn();}
      catch(error){
        actions=[];results.replaceChildren();apply.hidden=true;
        if(!panel.open)page('done','Изменения не завершены');
        status.textContent=error.message;
      }finally{lock(false);if(!panel.open)origin?.focus();}
    }
    preview.onclick=()=>run(async()=>{
      results.replaceChildren();
      back.textContent=origin===checkBtn?'К правилам':'Назад';
      page('review','Проверка изменений');
      if(mode.value==='parents' && !(picker.hidden ? field.value.trim() : picker.value))throw Error('Выберите поле связи или введите ID вручную.');
      status.textContent='Проверяем связи…';
      state=await read();
      snapshot=rows();
      config=settings();
      actions=JbpSwimlanes.plan(await JbpSwimlanes.load(config,search),snapshot,state.saved,config.components);
      render();
    });
    apply.onclick=()=>run(async()=>{
      const selected=actions.filter(a=>a.box?.checked);
      if(!selected.length)return;
      // Native Jira confirmations need an interactive page outside the modal.
      if(selected.some(a=>a.kind==='Удалить')){
        summary.textContent='Подтвердите удаление в Jira';
        panel.close();
      }
      await applyRows(selected,false);
      describe();
      summary.textContent+=' · Изменено строк: '+selected.length;
      panel.close();
    });
    async function applyRows(selected,automatic){
      if (JSON.stringify(await read())!==JSON.stringify(state)) throw Error('Настройки изменились в другой вкладке.');

      for (const action of selected) {
        if (JSON.stringify(rows())!==JSON.stringify(snapshot)) throw Error('Доска изменилась.');
        status.textContent=action.kind+' · '+action.name;
        if(automatic){
          await command('check');
          if (action!==selected[0] && JSON.stringify(await read())!==JSON.stringify(state))throw Error('Профиль изменён.');
        }
        state.config=config;
        if (action===selected[0]) state.backup={rows:snapshot,saved:{...state.saved}};
        await save();
        if(automatic){
          await command('check');
          if (JSON.stringify(rows())!==JSON.stringify(snapshot))
            throw Error('Доска изменилась.');
        }
        const target = [...table.querySelectorAll(selector)].find(e=>e.dataset.id===action.row?.id);
        const removing = action.kind==='Удалить';
        if (removing) target.querySelector('.aui-restfultable-delete').click();
        else {
          target?.querySelector('[data-field-name=query]').click();
          const editor = target ? table.querySelector('#ghx-swimlane-jql-'+action.row.id) : table.querySelector('#ghx-swimlane-jql-create');
          const form = editor.closest('tr');
          if (!target) form.querySelector('input[name=name]').value=action.name;
          editor.value=action.query;
          editor.dispatchEvent(new Event('input',{bubbles:true}));
          form.querySelector('[type=submit]').click();
        }
        const updated = await new Promise((resolve,reject)=>{
          const timer = setTimeout(()=>{observer.disconnect();reject(Error('Jira не подтвердила изменение.'));},removing?60000:15000);
          const observer = new MutationObserver(check);
          observer.observe(table,{childList:true,subtree:true,attributes:true});
          function check(){
            let list;
            try {list=rows();} catch {return;}
            const matches = list.filter(r=>r.name===action.name && r.query===action.query &&
              (action.row ? r.id===action.row.id : !snapshot.some(s=>s.id===r.id)));
            if (removing ? list.some(r=>r.id===action.row.id) || list.length!==snapshot.length-1 : matches.length!==1) return;
            clearTimeout(timer);
            observer.disconnect();
            resolve(matches[0]);
          }
          check();
        });
        state.saved[action.id]=removing ? {name:action.name} : updated;
        await save();
        if(automatic)state=await read();
        snapshot=rows();
      }
      actions=[];
      results.replaceChildren();
      status.textContent='Изменено строк: '+selected.length+'. Обновите доску для просмотра.';
    }
    async function scheduled(job){
      let result='Не удалось обновить строки. Проверьте доску вручную.';
      try {
        state=await read();
        config=job.config;
        await command('check');
        snapshot=rows();
        actions=JbpSwimlanes.plan(job.groups,snapshot,state.saved,config.components);
        const selected=JbpSwimlanes.automatic(actions);
        const review=actions.some(a=>['Конфликт','Удалить'].includes(a.kind));
        if(selected.length>20)throw Error('Слишком много изменений');
        if(selected.length)await applyRows(selected,true);
        result='Изменено строк: '+selected.length+(review?'. Есть строки для ручной проверки.':'.');
      } catch(error){
        if(error instanceof Error && !error.name.includes('TypeError'))result=error.message;
      } finally {await command('finish',{result});}
    }
    init();
  }
})();
