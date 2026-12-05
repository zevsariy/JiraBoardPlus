(() => {
  const DEFAULT = '';
  function normalize(value) {
    let u; try { u = new URL(String(value).trim()); } catch { throw new Error('Укажите полный базовый URL Jira, например https://jira.example.com'); }
    if(u.protocol !== 'https:' || u.username || u.password || u.search || u.hash || !/^\/(?:[\w-]+\/?)*$/.test(u.pathname)) throw new Error('Нужен HTTPS URL Jira без логина, параметров и #; путь /jira допустим.');
    return u.origin + u.pathname.replace(/\/+$/, '');
  }
  function projects(value) {
    const entries=Array.isArray(value)?value:String(value||'').split(/[,;\n]/);
    const result=[...new Set(entries.map(v=>String(v).trim().toUpperCase()).filter(Boolean))];
    if(result.length>50||result.some(v=>v.length>80||!/^(?:[A-Z][A-Z0-9_]*|[0-9]+)$/.test(v)))throw Error('Укажите до 50 ключей проектов или ID через запятую, точку с запятой или новую строку.');
    return result;
  }
  function from(state = {}) {
    const list=projects(state.projects??state.project),preferred=String(state.project||'').trim().toUpperCase();
    if(preferred&&!list.includes(preferred))list.unshift(...projects(preferred));
    if(list.length>50)throw Error('Допустимо не более 50 проектов.');
    return {baseUrl:state.baseUrl?normalize(state.baseUrl):'',project:preferred||list[0]||'',projects:list};
  }
  function update(state,input) {
    const list=projects(Object.hasOwn(input,'projects')?input.projects:input.project);
    // Older clients must not erase the other saved projects.
    if(!Object.hasOwn(input,'projects'))for(const p of from(state).projects)if(!list.includes(p))list.push(p);
    const preferred=String(input.project||'').trim().toUpperCase();
    return from({baseUrl:input.baseUrl,projects:list,project:list.includes(preferred)?preferred:list[0]||''});
  }
  function selection(state,previous) {
    const next=from(state);
    if(previous?.baseUrl===next.baseUrl&&next.projects.includes(previous.project))next.project=previous.project;
    return next;
  }
  function picker(document,anchor,onChange) {
    const label=document.createElement('label'),select=document.createElement('select');
    label.className='jbp-project-picker';label.append('Проект ',select);select.setAttribute('aria-label','Проект');
    (anchor.closest('details')||anchor).before(label);
    select.onchange=()=>onChange(select.value);
    return {update(connection){select.replaceChildren(...from(connection).projects.map(p=>{const o=document.createElement('option');o.value=p;o.textContent=p;return o;}));select.value=connection.project;label.hidden=select.options.length<2;},remove(){label.remove();}};
  }
  globalThis.JbpConnection = {DEFAULT, normalize, projects, from, update, selection, picker};
})();
