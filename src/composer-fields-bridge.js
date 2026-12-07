/* Select2 values live in Jira's JS world. This bridge only reads/writes local widgets. */
(()=>{
 if(globalThis.jbpTemplateFieldsBridge)return;globalThis.jbpTemplateFieldsBridge=true;
 const editors=new WeakMap();let registry;
 function bindRegistry(){try{const r=globalThis.require?.('jira/editor/registry');if(r&&r!==registry){registry=r;r.on('register',entry=>{entry.rteInstance?.then(instance=>{if(entry.textArea?.isConnected)editors.set(entry.textArea,instance.editor);});entry.onUnregister?.(()=>editors.delete(entry.textArea));});}}catch{}}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bindRegistry,{once:true});else bindRegistry();
 function richEditor(n){
  bindRegistry();
  let manager=globalThis.tinymce||globalThis.tinyMCE;try{manager=manager||globalThis.require?.('tinymce');}catch{}
  const editor=editors.get(n)||manager?.get?.(n.id);return editor?.getElement?.()===n&&!editor.isHidden?.()&&editor.getBody?.()?.isConnected?editor:null;
 }
 document.addEventListener('jbp-template-rich',e=>{
  const n=e.target;if(!(n instanceof HTMLTextAreaElement)||n.name!=='description'||!n.isConnected||!n.closest('form')||n.disabled||n.readOnly)return;
  try{const editor=richEditor(n);if(!editor)return;const request=JSON.parse(n.getAttribute('data-jbp-rich-request')||'{}');
   if(request.op==='set'){if(typeof request.html!=='string'||request.html.length>500000)throw Error('Invalid content');editor.undoManager.transact(()=>editor.setContent(request.html,{format:'html'}));editor.fire?.('change');}
   n.setAttribute('data-jbp-rich-response',JSON.stringify({ok:true,html:editor.getContent({format:'html'})}));
  }catch{n.setAttribute('data-jbp-rich-response',JSON.stringify({ok:false}));}
 });
 document.addEventListener('jbp-template-widget',e=>{
  const n=e.target;if(!(n instanceof HTMLInputElement||n instanceof HTMLSelectElement)||!n.isConnected||!n.closest('form')||! /^(?:customfield_\d+|labels|components|fixVersions|versions|priority|assignee|reporter)$/.test(n.name))return;
  const $=globalThis.AJS?.$||globalThis.jQuery;if(!$?.fn?.select2||!$(n).data('select2'))return;
  try{
   const request=JSON.parse(n.getAttribute('data-jbp-widget-request')||'{}');
   if(request.op==='set'){
    if(n.disabled||n.readOnly||!Array.isArray(request.values)||request.values.length>100||request.values.some(x=>!x||typeof x.id!=='string'||typeof x.text!=='string'||x.id.length>10000||x.text.length>10000))throw Error('Invalid selection');
    if(n instanceof HTMLSelectElement){for(const v of request.values)if(![...n.options].some(o=>o.value===v.id))n.add(new Option(v.text,v.id));$(n).val(n.multiple?request.values.map(v=>v.id):request.values[0]?.id||'').trigger('change.select2');}
    else {const widget=$(n).data('select2');if(typeof widget.data!=='function')throw Error('Unsupported widget');$(n).select2('data',widget.opts?.multiple?request.values:request.values[0]||null);}
   }
   const raw=$(n).select2('data'),data=(Array.isArray(raw)?raw:raw?[raw]:[]).map(x=>({id:String(x.id),text:String(x.text)}));
   n.setAttribute('data-jbp-widget-response',JSON.stringify({ok:true,multiple:!!(n.multiple||$(n).data('select2').opts?.multiple),data}));
  }catch{n.setAttribute('data-jbp-widget-response',JSON.stringify({ok:false}));}
 });
})();
