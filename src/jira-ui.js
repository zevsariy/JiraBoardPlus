// Shared UI for content scripts. All selectors are scoped to JBP roots.
const JbpJiraUI = (() => {
  function install(){
    if(document.getElementById('jbp-jira-ui-css'))return;
    const style=document.createElement('style');
    style.id='jbp-jira-ui-css';
    style.textContent=`
.jbp-ui {
  --jbp-border:var(--ds-border,#dcdfe4);
  --jbp-muted:var(--ds-text-subtle,#44546f);
  --jbp-link:var(--ds-link,#0052cc);
  --jbp-focus:var(--ds-border-focused,#388bff);
  --jbp-surface:var(--ds-surface-overlay,#fff);
  color:var(--ds-text,#172b4d);font-family:inherit;font-size:14px;line-height:1.45;
  overflow-wrap:anywhere;text-align:left;
}
.jbp-ui *{box-sizing:border-box;min-width:0}
.jbp-ui [hidden],.jbp-ui[hidden]{display:none!important}
.jbp-ui .jbp-row,.jbp-ui.jbp-bar{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.jbp-ui.jbp-bar{margin:16px 0 8px;padding:8px 0;border-block:1px solid var(--jbp-border)}
.jbp-ui .jbp-grow{flex:1 1 auto}
.jbp-ui .jbp-tag{font-size:11px;font-weight:700;letter-spacing:.03em;padding:2px 6px;border-radius:3px;color:var(--ds-text-information,#0052cc);background:var(--ds-background-information,#e9f2ff)}
.jbp-ui .jbp-subtle{font-size:13px;color:var(--jbp-muted)}
.jbp-ui button{font:inherit;font-weight:500;cursor:pointer;min-height:32px;max-width:100%;padding:5px 12px;border:0;border-radius:3px;white-space:normal;color:inherit;background:var(--ds-background-neutral,#091e420f)}
.jbp-ui button.jbp-link{color:var(--jbp-link);background:transparent}
.jbp-ui button:hover{background:var(--ds-background-neutral-hovered,#091e421c)}
.jbp-ui button.jbp-primary{background:var(--ds-background-brand-bold,#0c66e4);color:var(--ds-text-inverse,white)}
.jbp-ui button.jbp-primary:hover{background:var(--ds-background-brand-bold-hovered,#0055cc)}
.jbp-ui button:disabled{opacity:.55;cursor:default}
.jbp-ui :is(input,select,button,summary):focus-visible{outline:2px solid var(--jbp-focus);outline-offset:2px}
dialog.jbp-ui{box-sizing:border-box;margin:auto;padding:0;border:0;border-radius:6px;max-height:90vh;width:min(600px,94vw);max-width:94vw;background:var(--jbp-surface);box-shadow:var(--ds-shadow-overlay,0 12px 40px #091e4255)}
dialog.jbp-ui[open]{display:flex;flex-direction:column}
dialog.jbp-ui::backdrop{background:var(--ds-blanket,#091e4277)}
.jbp-ui .jbp-heading{font-size:20px;line-height:1.3;font-weight:600;margin:0;padding:20px 24px 12px;color:inherit;outline:none}
.jbp-ui .jbp-body{overflow:auto;padding:4px 24px 16px;overscroll-behavior:contain}
.jbp-ui .jbp-footer{padding:12px 24px 16px;justify-content:flex-end;border-top:1px solid var(--jbp-border)}
.jbp-ui .jbp-stack{display:grid;gap:16px}
.jbp-ui .jbp-label{display:block;font-size:13px;font-weight:600;margin:0 0 4px;color:var(--jbp-muted)}
.jbp-ui :is(input:not([type=checkbox]),select){width:100%;height:34px;font:inherit;color:inherit;background:var(--ds-background-input,var(--jbp-surface));padding:4px 8px;border:1px solid var(--ds-border-input,#8590a2);border-radius:3px}
.jbp-ui input[type=checkbox]{accent-color:var(--ds-background-brand-bold,#0c66e4);margin:0 6px 0 0;vertical-align:middle}
.jbp-ui .jbp-item{padding:12px 0;border-bottom:1px solid var(--jbp-border)}
.jbp-ui .jbp-item:last-child{border:0}
.jbp-ui summary{cursor:pointer;color:var(--jbp-link);font-size:13px}
.jbp-ui .jbp-message:not(:empty){padding:8px 12px;background:var(--ds-background-information,#e9f2ff);color:var(--ds-text-information,#0747a6);border-radius:3px}
@media(prefers-reduced-motion:no-preference){dialog.jbp-ui[open]{animation:jbp-enter 120ms ease-out}@keyframes jbp-enter{from{opacity:0;transform:translateY(-4px)}}}
@media(max-width:540px){.jbp-ui .jbp-body,.jbp-ui .jbp-footer,.jbp-ui .jbp-heading{padding-inline:16px}.jbp-ui.jbp-bar{gap:4px}.jbp-ui button{padding-inline:8px}}
`;
    document.head.append(style);
  }
  function bar(id){
    install();
    const node=document.createElement('div');
    node.className='jbp-ui jbp-bar';
    node.id=id;
    return node;
  }
  function dialog(id){
    install();
    const node=document.createElement('dialog');
    node.className='jbp-ui';
    node.id=id;
    node.setAttribute('aria-labelledby',id+'-heading');
    node.innerHTML='<h2 class="jbp-heading" tabindex="-1"></h2><div class="jbp-body"></div><div class="jbp-row jbp-footer"></div>';
    const [heading,body,footer]=node.children;
    heading.id=id+'-heading';
    function show(title){
      heading.textContent=title;
      if(!node.open)node.showModal();
      body.scrollTop=0;
      heading.focus();
    }
    return {node,body,footer,show};
  }
  return {bar,dialog};
})();
