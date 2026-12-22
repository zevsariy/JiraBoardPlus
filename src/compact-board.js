/* Presentation only: retain Jira card/list nodes, listeners and native drop targets. */
globalThis.JbpCompactBoard = (() => {
  const cards = '.ghx-issue[data-issue-key],.ghx-issue-compact[data-issue-key]';
  const columns = '.ghx-column[data-id],.ghx-column[data-column-id]';
  function create(schedule) {
    let held = false;
    const style = document.createElement('style');
    style.textContent = `
      /* Auto-fill limits the number of tracks without measuring cards or reparenting Jira drop targets. */
      #ghx-pool[data-jbp-compact="2"]{--jbp-track:calc((100% - 6px) / 2)}
      #ghx-pool[data-jbp-compact="3"]{--jbp-track:calc((100% - 12px) / 3)}
      #ghx-pool:is([data-jbp-compact="2"],[data-jbp-compact="3"]) :is(.ghx-column:not(:has(> .ghx-issues)),.ghx-column > .ghx-issues):not([hidden],[data-jbp-folded-column]){
        display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,max(176px,var(--jbp-track))),1fr));
        column-gap:6px;align-content:start;align-items:start;
      }
      #ghx-pool:is([data-jbp-compact="2"],[data-jbp-compact="3"]) :is(.ghx-column,.ghx-issues) > :not(.ghx-issue,.ghx-issue-compact,.ui-sortable-placeholder,.ghx-issue-placeholder){grid-column:1/-1}
      #ghx-pool:is([data-jbp-compact="2"],[data-jbp-compact="3"]) :is(.ghx-issue,.ghx-issue-compact,.ui-sortable-placeholder):not(.ui-sortable-helper,.ghx-dragging){min-width:0!important;width:auto!important;margin-inline:0!important;justify-self:stretch;overflow-wrap:anywhere}

      :is(#ghx-plan,#ghx-backlog)[data-jbp-compact] :is(.ghx-issue-compact,.ghx-issue)[data-issue-key]{margin-block:0!important;min-height:24px!important;padding-block:0!important}
      :is(#ghx-plan,#ghx-backlog)[data-jbp-compact] :is(.ghx-issue-compact,.ghx-issue)[data-issue-key] .ghx-row{margin-block:1px!important}
      :is(#ghx-plan,#ghx-backlog)[data-jbp-compact] .ghx-issue-compact .js-issue-context-menu-trigger{height:24px!important;padding-block:0!important}
      #ghx-pool[data-jbp-compact] .ghx-issue,
      #ghx-pool[data-jbp-compact] .ghx-issue-compact{box-sizing:border-box!important;height:auto!important;max-height:none!important;padding:4px 8px!important;margin-top:2px!important;margin-bottom:2px!important;min-height:54px!important}
      #ghx-pool[data-jbp-compact] :is(.ghx-issue-content,.ghx-issue-fields){height:auto!important;min-height:0!important;max-height:none!important;padding-top:0!important;padding-bottom:0!important;margin-top:0!important;margin-bottom:0!important}
      #ghx-pool[data-jbp-compact] .ghx-summary{display:-webkit-box!important;-webkit-box-orient:vertical!important;-webkit-line-clamp:2!important;overflow:hidden!important;line-height:18px!important;height:auto!important;min-height:0!important;max-height:36px!important;padding-top:0!important;padding-bottom:0!important;margin-top:0!important;margin-bottom:2px!important}
      #ghx-pool[data-jbp-compact] :is(.ghx-extra-fields,.ghx-stat-fields,.ghx-highlighted-fields,[data-jbp-notes-button]){display:none!important}
      #ghx-pool[data-jbp-compact] .ghx-issue-fields{display:flex!important;flex-wrap:wrap!important;align-items:baseline!important;gap:2px 6px!important}
      #ghx-pool[data-jbp-compact] .ghx-key{flex:0 0 auto!important}
      #ghx-pool[data-jbp-compact] .ghx-summary{flex:1 1 160px!important;min-width:0!important}
      #ghx-pool[data-jbp-compact] .ghx-card-footer{height:auto!important;min-height:18px!important;padding-top:0!important;padding-bottom:0!important;margin-top:0!important;margin-bottom:0!important}
      #ghx-pool[data-jbp-compact] [data-jbp-card]{padding-top:1px!important;padding-bottom:1px!important}
      #ghx-pool [data-jbp-folded-column]{min-height:84px!important}
      #ghx-pool [data-jbp-folded-column] .ghx-issues{min-height:76px!important}
      #ghx-pool [data-jbp-folded-column]::before{content:attr(data-jbp-folded-column);display:block;padding:10px 6px;font-size:12px;line-height:1.5;pointer-events:none;overflow-wrap:anywhere}
      #ghx-pool [data-jbp-compact-hidden]:not(.ui-sortable-helper):not(.ghx-dragging){display:none!important}
    `;
    document.head.append(style);
    // Native Jira may cache hit rectangles at drag start. Do not change geometry
    // while a mouse/pointer or HTML drag is in progress, and never cancel events.
    const start = e => { if (e.target.closest?.('#ghx-pool') && e.target.closest?.(cards)) held = true; };
    const end = () => { if (held) { held = false; schedule(); } };
    for (const type of ['pointerdown','mousedown','dragstart']) document.addEventListener(type,start,true);
    for (const type of ['pointerup','pointercancel','mouseup','dragend','drop']) document.addEventListener(type,end,true);
    addEventListener('blur',end);
    function restoreFold() {
      document.querySelectorAll('[data-jbp-compact-hidden]').forEach(n=>n.removeAttribute('data-jbp-compact-hidden'));
      document.querySelectorAll('[data-jbp-folded-column]').forEach(n=>n.removeAttribute('data-jbp-folded-column'));
    }
    function clear() { restoreFold();document.querySelectorAll('[data-jbp-compact]').forEach(n=>n.removeAttribute('data-jbp-compact')); }
    function scan(pool) {
      const groups = new Map();
      if (pool?.id !== 'ghx-pool') return [];
      const headers = [...document.querySelectorAll('.ghx-column-headers .ghx-column')];
      const id = n => n.getAttribute('data-column-id') || n.getAttribute('data-id') || '';
      for (const node of pool.querySelectorAll(columns)) {
        if (node.closest('.ghx-column-headers') || !/^[\w-]{1,100}$/.test(id(node))) continue;
        const key = 'column:'+id(node);
        const header = headers.find(h=>id(h)===id(node));
        const title = (header?.querySelector('.ghx-column-title,.ghx-column-header-name,h2,h3')?.textContent || header?.getAttribute('title') || node.getAttribute('aria-label') || 'Колонка '+id(node)).trim();
        if (!groups.has(key)) groups.set(key,{key,title,nodes:[],count:0});
        groups.get(key).nodes.push(node);
      }
      return [...groups.values()];
    }
    function apply(pool, settings, records) {
      if (held) return [];
      const active = pool?.id === 'ghx-pool' ? settings?.enabled : pool?.matches('#ghx-plan,#ghx-backlog') && settings?.backlogEnabled;
      document.querySelectorAll('[data-jbp-compact]').forEach(n=>{if(n!==pool||!active)n.removeAttribute('data-jbp-compact');});
      if (active) {
        const layout=pool.id==='ghx-pool' && [2,3].includes(settings.perRow)?String(settings.perRow):'';
        if(pool.getAttribute('data-jbp-compact')!==layout)pool.setAttribute('data-jbp-compact',layout);
      }
      const groups = scan(pool), byNode = new Map(records.map(r=>[r.card,r]));
      for (const group of groups) {
        const folded = active && settings.collapsed.includes(group.key);
        for (const node of group.nodes) {
          let count = 0;
          for (const card of node.querySelectorAll(cards)) {
            if (card.closest(columns)!==node) continue;
            const row = byNode.get(card);
            if (!row?.nativeVisible || card.hasAttribute('data-jbp-view-hidden')) continue;
            count++;
            if (folded) { card.setAttribute('data-jbp-compact-hidden','');row.compactHidden=true; }
          }
          group.count += count;
          if (folded) node.setAttribute('data-jbp-folded-column',`Свёрнуто: ${count} · можно перетащить задачу сюда`);
        }
      }
      return groups;
    }
    return {busy:()=>held,restoreFold,clear,apply};
  }
  return {create};
})();
