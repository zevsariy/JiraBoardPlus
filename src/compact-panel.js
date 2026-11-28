/* Local disclosure UI. Does not read settings, fetch data or recreate controls. */
globalThis.JbpCompactPanel ??= (() => {
  function mount(root, title) {
    if(root.querySelector('[data-jbp-panel-toggle]'))return;
    const style=document.createElement('style');
    style.textContent=`
      :host{position:relative;display:block;clear:both}
      :host > :not(style):not([data-jbp-panel-toggle]):not([data-jbp-panel-body]){display:none!important}
      [data-jbp-panel-toggle]{font:12px/1.4 system-ui!important;padding:3px 8px!important;margin:2px 0!important;min-height:26px;border:1px solid var(--ui-line,#b3bac5)!important;border-radius:4px!important;background:var(--ui-surface,#fff)!important;color:var(--ui-text,#172b4d)!important;cursor:pointer!important}
      [data-jbp-panel-toggle]:focus-visible{outline:2px solid #0052cc;outline-offset:2px}
      [data-jbp-panel-body]{position:fixed;inset:auto;margin:0;padding:10px;box-sizing:border-box;width:min(760px,calc(100vw - 24px));min-width:0;max-width:calc(100vw - 24px);height:auto;min-height:0;max-height:calc(100vh - 24px);overflow:auto;border:1px solid var(--ui-line,#b3bac5);border-radius:6px;background:var(--ui-surface,#fff);color:var(--ui-text,#172b4d);box-shadow:0 8px 30px #091e4244;overscroll-behavior:contain}
      [data-jbp-panel-body]:not(:popover-open){display:none!important}
      [data-jbp-panel-body]>.bar{margin:0;flex-wrap:wrap}
    `;
    const body=document.createElement('div');body.dataset.jbpPanelBody='';body.id='jbp-panel-body';body.setAttribute('popover','auto');body.setAttribute('role','region');body.setAttribute('aria-label',title);
    const toggle=document.createElement('button');toggle.type='button';toggle.dataset.jbpPanelToggle='';toggle.textContent='⚙ '+title;toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-controls',body.id);
    const collect=()=>{for(const n of [...root.children])if(n!==body&&n!==toggle&&n.tagName!=='STYLE')body.append(n);};
    collect();root.append(style,body,toggle);
    // Existing renderers may append a replacement bar to the ShadowRoot.
    new MutationObserver(collect).observe(root,{childList:true});
    function position(){if(!body.matches(':popover-open'))return;const r=toggle.getBoundingClientRect(),box=body.getBoundingClientRect();body.style.left=Math.max(12,Math.min(r.left,innerWidth-box.width-12))+'px';body.style.top=Math.max(12,Math.min(r.bottom+6,innerHeight-box.height-12))+'px';}
    toggle.popoverTargetElement=body;
    body.addEventListener('beforetoggle',e=>{toggle.setAttribute('aria-expanded',String(e.newState==='open'));if(e.newState==='open')queueMicrotask(position);});
    body.addEventListener('toggle',()=>{const open=body.matches(':popover-open');toggle.setAttribute('aria-expanded',String(open));if(open)position();});
    // Resizing the actual content keeps long editors within the viewport.
    new ResizeObserver(()=>{if(body.matches(':popover-open'))position();}).observe(body);
  }
  return {mount};
})();
