/* Local disclosure UI. Does not read settings, fetch data or recreate controls. */
globalThis.JbpCompactPanel ??= (() => {
  const boardPanels=new Map(),toolbars=new Set();let hub,observer,queued=false,scope='';
  const boardPool=()=>{const u=new URL(location.href);if(!u.pathname.endsWith('/secure/RapidBoard.jspa')||!/^\d+$/.test(u.searchParams.get('rapidView')||''))return null;const view=u.searchParams.get('view');return ['planning','planning.nodetail'].includes(view)?document.querySelector('#ghx-plan,#ghx-backlog'):[null,'work','detail'].includes(view)?document.querySelector('#ghx-pool'):null;};
  function syncBoard(){
    queued=false;
    for(const [host,panel]of boardPanels)if(!host.isConnected){if(panel.body.matches(':popover-open'))panel.body.hidePopover();boardPanels.delete(host);}
    const pool=boardPool(),next=location.href+'|'+(document.querySelector('meta[name="ajs-remote-user"]')?.content||'');
    if(scope!==next){for(const panel of boardPanels.values())if(panel.body.matches(':popover-open'))panel.body.hidePopover();if(hub?.body.matches(':popover-open'))hub.body.hidePopover();scope=next;}
    for(const host of toolbars)if(!host.isConnected&&host.getRootNode()!==hub?.host.shadowRoot)toolbars.delete(host);
    if(!toolbars.size&&(!pool&&!([...boardPanels.values()].some(p=>p.global))||!boardPanels.size)){hub?.host.remove();hub=null;return;}
    if(!hub){
      const host=document.createElement('div');host.dataset.jbpPanelHub='';host.style.cssText='display:inline-block;vertical-align:middle;margin:4px 8px';const root=host.attachShadow({mode:'open'}),list=document.createElement('nav');list.setAttribute('aria-label','Инструменты JBP');root.append(list);
      const css=document.createElement('style');css.textContent=':host([data-jbp-panel-hub]) [data-jbp-panel-body]{width:max-content;max-width:calc(100vw - 24px)}nav{display:grid;gap:4px;width:300px;max-width:calc(100vw - 46px)}nav a[role=button]{display:block;padding:8px 10px;border-radius:4px;color:var(--ui-text,#172b4d);text-decoration:none;font:13px/1.4 system-ui}nav a[role=button]:hover{background:var(--ui-hover,#e9f2ff)}nav button{font:13px system-ui;padding:6px 10px;border:1px solid #b3bac5;border-radius:4px;background:var(--ui-surface,#fff);color:var(--ui-text,#172b4d);cursor:pointer}nav button:focus-visible{outline:2px solid #0052cc;outline-offset:2px}';root.append(css);
      const panel=mount(root,'JBP');panel.toggle.textContent='JBP';panel.toggle.title='Jira Board Plus — инструменты и разделы';panel.toggle.dataset.jbpIcon='';globalThis.JbpUI?.mount(root,true);hub={...panel,host,list,signature:''};
    }
    // Stay outside Jira's card lists. Never move cards or the existing panel hosts.
    const header=document.querySelector('#header .aui-header-primary, .aui-header-primary');
    if(header){if(hub.host.parentNode!==header)header.append(hub.host);}
    else if(pool){const anchor=[...pool.parentNode.children].find(n=>boardPanels.has(n))||pool;if(hub.host.parentNode!==anchor.parentNode||hub.host.nextSibling!==anchor)anchor.before(hub.host);}
    else if(hub.host.parentNode!==document.body)document.body.prepend(hub.host);
    const panels=[...boardPanels.values()].sort((a,b)=>a.order-b.order),signature=panels.map(p=>p.id).join('|')+';'+[...toolbars].map(h=>h.dataset.jbpToolId).join('|');
    if(signature===hub.signature)return;hub.signature=signature;hub.list.replaceChildren();
    for(const panel of panels){const button=document.createElement('button');button.type='button';button.textContent=panel.title;button.addEventListener('click',()=>{hub.body.hidePopover();panel.body.showPopover();panel.position();panel.body.querySelector('button:not(:disabled),input:not(:disabled),select:not(:disabled)')?.focus({preventScroll:true});});hub.list.append(button);}
    for(const host of toolbars)hub.list.append(host);
  }
  function scheduleBoard(){if(!queued){queued=true;queueMicrotask(syncBoard);}}
  function watch(){
    if(observer)return;observer=new MutationObserver(()=>scheduleBoard());observer.observe(document.body,{childList:true,subtree:true});addEventListener('popstate',scheduleBoard);addEventListener('focus',scheduleBoard);
  }
  function registerToolbar(host){
    if(toolbars.has(host))return;host.dataset.jbpToolId=String(++registerBoard.serial);host.style.cssText='position:static!important;display:flex!important;flex-direction:column;align-items:stretch;gap:4px;width:100%;max-width:100%;margin:0!important;padding:0!important';for(const item of [host,...host.querySelectorAll('*')])if(item.shadowRoot){const style=document.createElement('style');style.textContent='button{display:block!important;width:100%!important;box-sizing:border-box!important;text-align:left!important;font:13px/1.4 system-ui!important;padding:8px 10px!important;margin:0!important;border:0!important;border-radius:4px!important;background:transparent!important;color:var(--ui-text,#172b4d)!important}button:hover{background:var(--ui-hover,#e9f2ff)!important}button:focus-visible{outline:2px solid #0052cc;outline-offset:-2px}';item.shadowRoot.append(style);}toolbars.add(host);watch();scheduleBoard();
  }
  function registerBoard(root,panel,title,global=false){
    root.host.setAttribute('data-jbp-board-panel','');
    boardPanels.set(root.host,{...panel,title,global,id:++registerBoard.serial,order:{'Личная доска':0,'Данные карточек':1,'Обновление Jira':2}[title]??3});
    // Identity is the actual host, not the title; replacement hosts must rebind actions.
    watch();
    scheduleBoard();
  }
  registerBoard.serial=0;
  function mount(root, title, options={}) {
    if(root.querySelector('[data-jbp-panel-toggle]'))return;
    const style=document.createElement('style');
    style.textContent=`
      :host{position:relative;display:block;clear:both}
      :host([data-jbp-board-panel]){height:0!important;min-height:0!important;margin:0!important;padding:0!important;border:0!important}
      :host([data-jbp-board-panel])>[data-jbp-panel-toggle]{display:none!important}
      :host > :not(style):not([data-jbp-panel-toggle]):not([data-jbp-panel-body]){display:none!important}
      [data-jbp-panel-toggle]{font:12px/1.4 system-ui!important;padding:3px 8px!important;margin:2px 0!important;min-height:26px;border:1px solid var(--ui-line,#b3bac5)!important;border-radius:4px!important;background:var(--ui-surface,#fff)!important;color:var(--ui-text,#172b4d)!important;cursor:pointer!important}
      [data-jbp-icon]{width:36px!important;height:32px!important;padding:0!important;border-radius:8px!important;font:700 10px/1 system-ui!important;letter-spacing:.4px;box-shadow:inset 0 0 0 2px var(--ui-surface,#fff);border-color:var(--ui-primary,#0052cc)!important}
      [data-jbp-panel-toggle]:focus-visible{outline:2px solid #0052cc;outline-offset:2px}
      [data-jbp-panel-body]{position:fixed;inset:auto;margin:0;padding:10px;box-sizing:border-box;width:min(760px,calc(100vw - 24px));min-width:0;max-width:calc(100vw - 24px);height:auto;min-height:0;max-height:calc(100vh - 24px);overflow:auto;border:1px solid var(--ui-line,#b3bac5);border-radius:6px;background:var(--ui-surface,#fff);color:var(--ui-text,#172b4d);box-shadow:0 8px 30px #091e4244;overscroll-behavior:contain}
      [data-jbp-panel-body]:not(:popover-open){display:none!important}
      [data-jbp-panel-body]>.bar{margin:0;flex-wrap:wrap}
      [data-jbp-panel-close]{position:sticky;top:0;display:block;margin:0 0 6px auto;padding:4px 8px;border:1px solid var(--ui-line,#b3bac5);border-radius:4px;background:var(--ui-surface,#fff);color:var(--ui-text,#172b4d);font:12px system-ui;cursor:pointer;z-index:1}
    `;
    const body=document.createElement('div');body.dataset.jbpPanelBody='';body.id='jbp-panel-body';body.setAttribute('popover','auto');body.setAttribute('role','region');body.setAttribute('aria-label',title);
    const toggle=document.createElement('button');toggle.type='button';toggle.dataset.jbpPanelToggle='';toggle.textContent='⚙ '+title;toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-controls',body.id);
    const collect=()=>{for(const n of [...root.children])if(n!==body&&n!==toggle&&n.tagName!=='STYLE')body.append(n);};
    collect();root.append(style,body,toggle);
    const close=()=>{if(body.matches(':popover-open'))body.hidePopover();((options.board||options.hub)&&hub?hub.toggle:toggle).focus({preventScroll:true});};
    if(options.board||options.hub){const button=document.createElement('button');button.type='button';button.dataset.jbpPanelClose='';button.textContent='Закрыть панель';button.addEventListener('click',close);body.prepend(button);}
    body.addEventListener('keydown',e=>{if(e.key==='Escape'&&!e.composedPath().some(n=>n.matches?.('dialog[open]'))){e.preventDefault();e.stopPropagation();close();}},true);
    // Existing renderers may append a replacement bar to the ShadowRoot.
    new MutationObserver(collect).observe(root,{childList:true});
    function position(){if(!body.matches(':popover-open'))return;const r=((options.board||options.hub)&&hub?hub.toggle:toggle).getBoundingClientRect(),box=body.getBoundingClientRect();body.style.left=Math.max(12,Math.min(r.left,innerWidth-box.width-12))+'px';body.style.top=Math.max(12,Math.min(r.bottom+6,innerHeight-box.height-12))+'px';}
    toggle.popoverTargetElement=body;
    body.addEventListener('beforetoggle',e=>{toggle.setAttribute('aria-expanded',String(e.newState==='open'));if(e.newState==='open')queueMicrotask(position);else if((options.board||options.hub)&&body.contains(root.activeElement))queueMicrotask(()=>hub?.toggle.focus({preventScroll:true}));});
    body.addEventListener('toggle',()=>{const open=body.matches(':popover-open');toggle.setAttribute('aria-expanded',String(open));if(open)position();});
    // Resizing the actual content keeps long editors within the viewport.
    new ResizeObserver(()=>{if(body.matches(':popover-open'))position();}).observe(body);
    const panel={body,toggle,position};if(options.board||options.hub)registerBoard(root,panel,title,!!options.hub);return panel;
  }
  return {mount,registerToolbar,dismiss(){if(hub?.body.matches(':popover-open'))hub.body.hidePopover();},focus(){hub?.toggle.focus({preventScroll:true});}};
})();
