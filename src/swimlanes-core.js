const JbpSwimlanes = (() => {
  const keyOf = issue => {
    if (!/^[A-Z][A-Z0-9_]*-\d+$/i.test(issue?.key)) throw Error('Некорректный ключ задачи');
    return issue.key;
  };
  const done = issue => {
    const status = issue.fields.status?.statusCategory?.key;
    if (!status) throw Error('Нет категории статуса');
    return status === 'done';
  };
  async function load(config, search) {
    const {jql, field, openRoots, activeOnly} = config;
    if (!jql || (!config.components && !/^customfield_\d+$/.test(field))) throw Error('Введите JQL и выберите поле связи с родителем или укажите его ID');
    const roots = config.components ? [] : await search(jql, ['summary','status']);
    const groups = new Map(roots.map(root => [keyOf(root), {root, keys:[]}]));
    if (groups.size !== roots.length || roots.some(r=>!/^\d+$/.test(r.id))) throw Error('Проверьте результаты поиска');
    const owners = new Map();
    async function batches(keys, fn) {
      for (let i=0; i<keys.length; i+=50) await fn(keys.slice(i,i+50).join(', '));
    }
    await batches([...groups.keys()], async keys => {
      const epics = await search('issuetype = Epic AND cf['+field.slice(12)+'] in ('+keys+')', [field]);
      for (const epic of epics) {
        const value = epic.fields[field];
        const group = groups.get(value?.key || value?.data?.key || value);
        if (!group || owners.has(keyOf(epic))) throw Error('Не удалось однозначно определить родителя эпика '+epic.key);
        group.keys.push(epic.key);
        owners.set(epic.key,group);
      }
    });
    if (config.components) {
      const epics = await search('issuetype = Epic AND ('+jql+')',['components']);
      for (const epic of epics) {
        const parts = epic.fields.components;
        if (!Array.isArray(parts) || parts.length>1) throw Error('У эпика '+epic.key+' неоднозначный компонент');
        if (!parts.length) continue;
        const {id,name} = parts[0];
        if (!/^\d+$/.test(id)) throw Error('Нет ID компонента');
        const key = 'component-'+id;
        if (!groups.has(key)) groups.set(key,{root:{id:key,key,fields:{summary:name}},keys:[]});
        const group = groups.get(key);
        group.keys.push(keyOf(epic));
        owners.set(epic.key,group);
      }
    }
    if (activeOnly && owners.size) {
      const fields = await search.fields();
      const link = fields.find(f=>f.schema?.custom==='com.pyxis.greenhopper.jira:gh-epic-link')?.id;
      if (!link) throw Error('Не найдено поле Epic Link');
      await batches([...owners.keys()], async keys => {
        const children = await search('"Epic Link" in ('+keys+') AND statusCategory != Done',[link]);
        for (const child of children) {
          const value = child.fields[link];
          const group = owners.get(value?.key || value);
          if (!group) throw Error('Не удалось определить эпик '+child.key);
          group.active = true;
        }
      });
    }
    return [...groups.values()].map(({root,keys,active})=>({
      id:root.id, key:root.key, name:config.components ? root.fields.summary : root.key+' — '+root.fields.summary,
      query:keys.length ? '"Epic Link" in ('+keys.sort().join(', ')+')' : '',
      reason:!config.components && openRoots && done(root) ? 'Родитель закрыт' : !keys.length ? 'Нет эпиков' :
        activeOnly && !active ? 'Нет видимых открытых задач' : ''
    }));
  }

  function plan(groups, rows, saved, components = false) {
    const actions = [];
    for (const group of groups) {
      const record = saved[group.id];
      const row = rows.find(r=>r.id===record?.id);
      // A manual rename is authoritative, even if the root summary changed.
      const name = row?.name || record?.name || group.name;
      const conflict = record?.id && (!row || row.query!==record.query);
      const kind = conflict ? 'Конфликт' : group.reason ? row ? 'Удалить' : 'Пропустить' :
        !row ? rows.some(r=>r.name===name || r.query===group.query) ? 'Конфликт' : 'Добавить' :
        row.query===group.query ? 'Без изменений' : 'Обновить';
      actions.push({...group,row,name,kind});
    }
    for (const [id,record] of Object.entries(saved)) {
      if (id.startsWith("component-") !== components) continue;
      if (!record.id || groups.some(g=>g.id===id)) continue;
      const row = rows.find(r=>r.id===record.id);
      actions.push({id,row,name:row?.name || record.name,reason:'Вне JQL или нет доступа',
        kind:row?.query===record.query ? 'Удалить' : 'Конфликт'});
    }
    return actions;
  }
  function client(base,beforeRequest=()=>{}) {
    async function request(path,body) {
      await beforeRequest();
      const response = await fetch(base+'/rest/api/2/'+path,{
        credentials:'include', redirect:'error', signal:AbortSignal.timeout(20000),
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
    let fieldList;
    search.fields = ()=>fieldList ??= request('field').catch(error=>{fieldList=null;throw error;});

    return search;
  }
  function automatic(actions) {
    return actions.filter(a=>a.kind==='Добавить' || a.kind==='Обновить');
  }
  return {load,plan,client,automatic};
})();
if (typeof module !== 'undefined') module.exports = JbpSwimlanes;
