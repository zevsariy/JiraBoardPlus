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
    const panel = document.createElement('details');
    panel.id = 'jbp-lanes';
    panel.style.cssText = 'padding:12px;margin:12px 0;border:1px solid var(--ds-border,#dfe1e6);border-radius:4px';
    panel.innerHTML = `<summary style="cursor:pointer;font-weight:600">JBP · Настроить свимлейны</summary>
      <style>
        #jbp-lanes .lane-form { display:grid; gap:10px; margin-top:14px; max-width:1200px }
        #jbp-lanes .lane-fields { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr)); gap:12px }
        #jbp-lanes .lane-fields label { font-weight:600; display:block; margin-bottom:4px }
        #jbp-lanes .lane-fields :is(input,select) { width:100%; min-width:0; height:32px; box-sizing:border-box; border:1px solid var(--ds-border-input,#8590a2); border-radius:3px; padding:4px 8px; color:inherit; background:var(--ds-background-input,white) }
        #jbp-lanes .lane-line { display:flex; gap:8px; align-items:center; flex-wrap:wrap }
        #jbp-lanes .lane-line input { flex:1 1 155px }
        #jbp-lanes .lane-hint { color:var(--ds-text-subtle,#44546f); font-size:13px }
        #jbp-lanes [hidden] { display:none!important }
        #jbp-lanes .results:empty {display:none}
      </style>
      <div class="lane-form">
        <div class="lane-fields">
          <div><label for="jbp-source">Группировать по</label>
            <select id="jbp-source"><option value="parents">Родительской задаче</option><option value="components">Полю Components в Jira</option></select></div>
          <div><label for="jbp-root-jql">JQL родительских задач</label><input id="jbp-root-jql" aria-describedby="jbp-source-help"></div>
          <div class="lane-parent"><label for="jbp-parent-id">Связь эпика с родителем</label>
            <div class="lane-line"><input id="jbp-parent-id" placeholder="customfield_12345" aria-describedby="jbp-source-help">
              <button type="button" class="aui-button" data-lookup>Выбрать поле</button></div>
            <select hidden aria-label="Поле связи из Jira"></select>
          </div>
        </div>
        <div class="lane-hint" id="jbp-source-help"></div>
        <label><input type="checkbox"> Только незакрытые родительские задачи</label>
        <label><input type="checkbox"> Только группы с открытыми задачами в эпиках <span class="lane-hint">Учитываются доступные вам задачи, в том числе вне доски.</span></label>
        <div class="lane-line"><button type="button" class="aui-button" data-preview>Предпросмотр</button>
          <button type="button" class="aui-button aui-button-primary" disabled>Применить к общей доске</button>
          <span class="lane-hint">Изменения увидят все участники доски.</span></div>
        <div role="status"></div><div class="results"></div>
      </div>`;
    table.before(panel);
    const [jql,field,openRoots,activeOnly] = panel.querySelectorAll('input');
    const [mode,picker] = panel.querySelectorAll('select');
    const [lookup,preview,apply] = panel.querySelectorAll('button');
    function showMode(){
      const components = mode.value==='components';
      field.closest('.lane-parent').hidden=openRoots.parentElement.hidden=components;
      jql.previousElementSibling.textContent=components?'JQL для эпиков без ORDER BY':'JQL родительских задач';
      jql.placeholder=components?'project = ABC':'key in (ABC-1, ABC-2)';
      panel.querySelector('#jbp-source-help').textContent=components?
        'Группировка по полю Components на эпике. Эпики без компонента пропускаются.':
        'Родитель → эпики → задачи доски. Тип родителя определяет ваш JQL. Выберите поле на эпике, которое хранит ссылку на родителя, или введите ID поля.';
    }
    mode.onchange=showMode;
    lookup.onclick=async()=>{
      lookup.disabled=true;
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
        picker.hidden=false;
        if (picker.selectedIndex===0 && picker.options[0].disabled) {
          field.dispatchEvent(new Event('input',{bubbles:true}));
        }
        field.parentElement.hidden=true;
        field.closest('.lane-parent').querySelector('label').htmlFor=picker.id='jbp-parent-choice';
        picker.focus();
      } catch(error){status.textContent=error.message+' Введите ID поля вручную.';}
      finally {lookup.disabled=false;}
    };
    picker.onchange=()=>{
      if (picker.value) field.value=picker.value;
      else {
        picker.hidden=true;
        field.parentElement.hidden=false;
        field.closest('.lane-parent').querySelector('label').htmlFor=field.id;
        field.focus();
      }
    };
    const status = panel.querySelector('[role=status]');
    const results = panel.querySelector('.results');
    let state, snapshot, actions, config;
    const schedule=document.createElement('div');
    schedule.innerHTML=`<div class="lane-line">
      <label for="jbp-lane-time">Автообновление</label>
      <select id="jbp-lane-time" class="select" style="height:32px;border-radius:3px;padding:4px 8px;color:inherit;background:var(--ds-background-input,white);border:1px solid var(--ds-border-input,#8590a2)" disabled>
        <option value="0">Выключено</option><option value="30">Каждые 30 минут</option>
        <option value="60">Каждый час</option><option value="180">Каждые 3 часа</option>
        <option value="360">Каждые 6 часов</option><option value="720">Каждые 12 часов</option>
        <option value="1440">Раз в сутки</option>
      </select>
      <button type="button" class="aui-button" disabled>Сохранить расписание</button>
      <span role="status"></span>
    </div>
    <div class="lane-hint">По сохранённым правилам этой доски, пока работает Chrome. Закройте настройки доски после сохранения. JBP добавляет и обновляет строки в фоновой вкладке, удаление только вручную.</div>`;
    panel.querySelector('.lane-form').append(schedule);
    const interval=schedule.querySelector('select'),commit=schedule.querySelector('button'),notice=schedule.querySelector('[role=status]');
    async function command(op,params={}){
      const response=await chrome.runtime.sendMessage({type:'swimlaneProfile',board,op,...params});
      if(!response?.ok)throw Error(response?.error || 'Нет связи с расширением');
      return response.data;
    }
    function settings(){
      return {components:mode.value==='components',jql:jql.value.trim(),field:field.value.trim(),openRoots:openRoots.checked,activeOnly:activeOnly.checked};
    }
    function displayTimer(timer){
      interval.value=String(timer?.minutes || 0);
      notice.textContent=timer ? timer.last ? new Date(timer.last).toLocaleString()+' · '+timer.message :
        'Включено · интервал '+timer.minutes+' мин.' : 'Автообновление выключено';
    }
    commit.onclick=async()=>{
      interval.disabled=commit.disabled=true;
      try {
        displayTimer(await command('set',{minutes:Number(interval.value),config:settings()}));
      } catch(error){notice.textContent=error.message;}
      finally {interval.disabled=commit.disabled=false;}
    };
    async function profile(value){
      const response=await chrome.runtime.sendMessage({type:'swimlaneProfile',board,profile:value});
      if(!response?.ok) throw Error(response?.error || 'Нет связи с расширением');
      return response.data || {saved:{}};
    }
    const read = ()=>profile();
    const save = ()=>profile(state);
    const controls=panel.querySelectorAll('input,select,button:not(.aui-button-primary)');
    controls.forEach(e=>e.disabled=true);
    panel.addEventListener('toggle',async()=>{
      if (!panel.open || state) return;
      preview.disabled = true;
      try {state = await read();}
      catch(error){status.textContent=error.message;return;}
      mode.value=state.config?.components?'components':'parents';
      showMode();
      jql.value = state.config?.jql || '';
      field.value = state.config?.field || '';
      openRoots.checked = !!state.config?.openRoots;
      activeOnly.checked = !!state.config?.activeOnly;
      controls.forEach(e=>e.disabled=false);
      interval.disabled=commit.disabled=true;
      try {displayTimer(await command('status'));}
      catch(error){notice.textContent=error.message;}
      finally {interval.disabled=commit.disabled=false;}
    });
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
    function render() {
      results.replaceChildren();
      for (const action of actions) {
        const label = document.createElement('label');
        label.style.cssText='display:block;padding:8px 0;border-top:1px solid var(--ds-border,#dfe1e6);overflow-wrap:anywhere';
        if (['Добавить','Обновить','Удалить'].includes(action.kind)) {
          action.box = document.createElement('input');
          action.box.type = 'checkbox';
          action.box.checked = action.kind!=='Удалить';
          label.append(action.box);
        }
        label.append(' '+action.kind+' · '+action.name);
        const info = document.createElement('div');
        info.textContent = action.kind==='Конфликт' ? 'Строка изменена, отсутствует или уже существует. Проверьте вручную.' :
          action.reason || (action.kind==='Обновить' ? action.row.query+' → ' : '')+action.query;
        info.className='lane-hint';
        if (action.key && !config.components && !action.name.startsWith(action.key+' — '))
          info.prepend(action.key+' · ');
        label.append(info);
        results.append(label);
      }
      status.textContent = !actions.length ? 'Групп нет. Проверьте JQL и связи эпиков.' :
        actions.every(a=>a.kind==='Без изменений') ? 'Все строки актуальны. Ручные названия сохранены.' :
        'Проверьте выбор. Ручные названия сохраняются. Удаление подтверждается отдельно в Jira.';
    }
    panel.addEventListener('input',event=>{
      if (schedule.contains(event.target))return;
      if (!results.contains(event.target)) {
        actions = [];
        results.replaceChildren();
        status.textContent = '';
      }
      apply.disabled = !actions?.some(a=>a.box?.checked);
    });
    async function run(fn) {
      picker.disabled = lookup.disabled = mode.disabled = preview.disabled = apply.disabled = true;
      panel.querySelectorAll('input').forEach(e=>e.disabled=true);
      try { await fn(); }
      catch(error) { actions=[]; results.replaceChildren(); status.textContent='Остановлено. '+error.message+' Проверьте строки перед повтором.'; }
      finally {
        picker.disabled=lookup.disabled=mode.disabled=preview.disabled=false;
        panel.querySelectorAll('input').forEach(e=>e.disabled=false);
        apply.disabled=!actions?.some(a=>a.box?.checked);
      }
    }
    preview.onclick = ()=>run(async()=>{
      results.replaceChildren();
      if (mode.value==='parents' && !picker.hidden && !picker.value) throw Error('Выберите поле связи.');
      status.textContent='Проверяем связи…';
      state = await read();
      snapshot = rows();
      config = settings();
      actions = JbpSwimlanes.plan(await JbpSwimlanes.load(config,search),snapshot,state.saved,config.components);
      render();
    });
    apply.onclick = ()=>run(()=>applyRows(actions.filter(a=>a.box?.checked),false));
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
    // Jira interprets URL fragments as navigation. Only the worker-created tab has a job.
    command('job').then(job=>job?.groups && scheduled(job)).catch(()=>{});
  }
})();
