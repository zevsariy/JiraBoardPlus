/* Select2 values live in Jira's JS world. This bridge only reads/writes local widgets. */
(()=>{
 if(globalThis.jbpTemplateFieldsBridge)return;globalThis.jbpTemplateFieldsBridge=true;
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
