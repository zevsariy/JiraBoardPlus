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

  async function request(path,body) {
    const response = await fetch(base+'/rest/api/2/'+path,{
      redirect:'error', signal:AbortSignal.timeout(20000),
      ...(body && {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
    });
    const data = await response.json();
    if (!response.ok || data.warningMessages?.length)
      throw Error(data.errorMessages?.join(' ') || data.warningMessages?.join(' ') || 'Ошибка Jira '+response.status);
    return data;
  }
  async function search(jql,fields) {
    const issues = [];
    let total;
    do {
      const page = await request('search',{jql,fields,startAt:issues.length,maxResults:500});
      total ??= page.total;
      if (!Number.isInteger(total) || total>5000 || page.startAt!==issues.length ||
          total!==page.total || !Array.isArray(page.issues) || (!page.issues.length && total))
        throw Error('Неполная выборка. Уточните JQL и повторите.');
      issues.push(...page.issues);
    } while (issues.length<total);
    if (issues.length!==total || new Set(issues.map(i=>i.id)).size!==total) throw Error('Результаты изменились');
    return issues;
  }
  search.fields = ()=>request('field');

  function mount(table) {
    const panel = document.createElement('details');
    panel.id = 'jbp-lanes';
    panel.style.cssText = 'padding:12px;margin:12px 0;border:1px solid var(--ds-border,#dfe1e6);border-radius:4px';
    panel.innerHTML = `<summary style="cursor:pointer;font-weight:600">JBP · Свимлейны по родителям и компонентам эпиков</summary>
      <div class="aui" style="display:grid;gap:10px;margin-top:12px">
        <label>Группировать по <select><option value="parents">Родительской задаче эпика</option><option value="components">Компоненту эпика</option></select></label>
        <label><span>JQL родительских задач</span> <input class="text long-field" style="width:70%" placeholder="project = ABC AND issuetype = Feature"></label>
        <label>Поле родителя на эпике <input class="text" placeholder="customfield_12345"></label>
        <label><input type="checkbox"> Исключить закрытых родителей</label>
        <label><input type="checkbox"> Требовать хотя бы одну открытую задачу в эпиках (по доступным вам задачам во всей Jira)</label>
        <div><button type="button" class="aui-button">Предпросмотр</button> <button type="button" class="aui-button aui-button-primary" disabled>Применить к общей доске</button></div>
        <div role="status"></div><div class="results"></div>
      </div>`;
    table.before(panel);
    const [jql,field,openRoots,activeOnly] = panel.querySelectorAll('input');
    const mode = panel.querySelector('select');
    function showMode(){
      const components = mode.value==='components';
      field.parentElement.hidden=openRoots.parentElement.hidden=components;
      jql.previousElementSibling.textContent=components?'JQL для эпиков без ORDER BY':'JQL родительских задач';
      jql.placeholder=components?'project = ABC':'project = ABC AND issuetype = Feature';
    }
    mode.onchange=showMode;
    const [preview,apply] = panel.querySelectorAll('button');
    const status = panel.querySelector('[role=status]');
    const results = panel.querySelector('.results');
    let state, snapshot, actions, config;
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
        label.append(info);
        results.append(label);
      }
      status.textContent = actions.length ? 'Проверьте выбор. Удаление подтверждается отдельно в Jira. Названия сохраняются.' : 'Нет подходящих родителей. Проверьте JQL.';
    }
    panel.addEventListener('input',event=>{
      if (!results.contains(event.target)) {
        actions = [];
        results.replaceChildren();
        status.textContent = '';
      }
      apply.disabled = !actions?.some(a=>a.box?.checked);
    });
    async function run(fn) {
      mode.disabled = preview.disabled = apply.disabled = true;
      panel.querySelectorAll('input').forEach(e=>e.disabled=true);
      try { await fn(); }
      catch(error) { actions=[]; results.replaceChildren(); status.textContent='Остановлено. '+error.message+' Проверьте строки перед повтором.'; }
      finally {
        mode.disabled=preview.disabled=false;
        panel.querySelectorAll('input').forEach(e=>e.disabled=false);
        apply.disabled=!actions?.some(a=>a.box?.checked);
      }
    }
    preview.onclick = ()=>run(async()=>{
      results.replaceChildren();
      status.textContent='Проверяем связи…';
      state = await read();
      snapshot = rows();
      config = {components:mode.value==='components',jql:jql.value.trim(),field:field.value.trim(),openRoots:openRoots.checked,activeOnly:activeOnly.checked};
      actions = JbpSwimlanes.plan(await JbpSwimlanes.load(config,search),snapshot,state.saved);
      render();
    });
    apply.onclick = ()=>run(async()=>{
      if (JSON.stringify(await read())!==JSON.stringify(state)) throw Error('Настройки изменились в другой вкладке.');
      const selected = actions.filter(a=>a.box?.checked);
      for (const action of selected) {
        if (JSON.stringify(rows())!==JSON.stringify(snapshot)) throw Error('Доска изменилась.');
        status.textContent=action.kind+' · '+action.name;
        state.config=config;
        if (action===selected[0]) state.backup={rows:snapshot,saved:{...state.saved}};
        await save();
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
        snapshot=rows();
      }
      actions=[];
      results.replaceChildren();
      status.textContent='Изменено строк: '+selected.length+'. Обновите доску для просмотра.';
    });
  }
})();
