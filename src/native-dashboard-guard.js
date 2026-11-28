/* Capture before Jira's own drag/keyboard handlers; never call its layout API. */
(()=>{
 if(window.top!==window||globalThis.jbpNativeDashboardGuard)return;globalThis.jbpNativeDashboardGuard=true;
 const guard=e=>{
  const target=e.target instanceof Element?e.target:null;if(!target||e.composedPath().some(n=>n instanceof Element&&n.hasAttribute('data-jbp-dashboard-control')))return;
  const gadget=target.closest('[data-jbp-native-item]');if(!gadget?.closest('[data-jbp-native-layout]'))return;
  const maximize=target.closest('.maximize,[id$="-maximize"]'),header=target===gadget||target.closest('.dashboard-item-header,.gadget-header,.dashboard-item-title');
  if(!maximize&&(!header||target.closest('a,button,input,select,textarea,[contenteditable=true]')))return;
  if(e.type==='keydown'&&!maximize&&![' ','Spacebar'].includes(e.key)&&!((e.ctrlKey||e.metaKey)&&e.key.startsWith('Arrow')))return;
  if(e.type==='click'&&!maximize)return;
  e.preventDefault();e.stopImmediatePropagation();
 };
 for(const type of ['pointerdown','mousedown','touchstart','dragstart','keydown','click'])window.addEventListener(type,guard,{capture:true,passive:false});
})();
