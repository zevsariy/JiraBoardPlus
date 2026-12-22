/* Local form adapters. Never submit, fetch options, or guess remote identifiers. */
globalThis.JbpComposerFields=(()=>{
 const allowed=/^(?:customfield_\d+|[a-zA-Z][a-zA-Z0-9_-]{0,99})$/;
 const blocked=new Set(['pid','project','issuetype','key','id','atl_token','comment','password','attachment']);
 const visible=n=>!!n?.isConnected&&n.getClientRects().length>0&&getComputedStyle(n).visibility!=='hidden'&&!n.closest('[aria-hidden=true]');
 function widget(n,values){
  n.setAttribute('data-jbp-widget-request',JSON.stringify(values===undefined?{op:'get'}:{op:'set',values}));n.removeAttribute('data-jbp-widget-response');
  try{n.dispatchEvent(new Event('jbp-template-widget',{bubbles:true}));const raw=n.getAttribute('data-jbp-widget-response');return raw?JSON.parse(raw):null;}finally{n.removeAttribute('data-jbp-widget-request');n.removeAttribute('data-jbp-widget-response');}
 }
 function rich(n,html){n.setAttribute('data-jbp-rich-request',JSON.stringify(html===undefined?{op:'get'}:{op:'set',html}));n.removeAttribute('data-jbp-rich-response');try{n.dispatchEvent(new Event('jbp-template-rich',{bubbles:true}));const raw=n.getAttribute('data-jbp-rich-response');return raw?JSON.parse(raw):null;}finally{n.removeAttribute('data-jbp-rich-request');n.removeAttribute('data-jbp-rich-response');}}
 function richHasContent(html){const t=document.createElement('template');t.innerHTML=html;return !!t.content.textContent.trim()||!!t.content.querySelector('img,table,iframe,object,video,audio,hr,[data-macro-name]');}
 function richText(html){const t=document.createElement('template');t.innerHTML=html;return JbpComposerRich.wiki(t.content);}
 function controls(form,field){return [...(form?.elements||[])].filter(n=>n.name===field&&!n.closest('[data-jbp-composer-dialog],[data-jbp-composer-editor]'));}
 function adapter(form,field){
  if(!allowed.test(field)||blocked.has(field))throw Error('Это поле нельзя заполнять шаблоном: '+field);
  const nodes=controls(form,field);if(!nodes.length)throw Error('Поле отсутствует в форме: '+field);
  const n=nodes[0],labelNode=(n.labels?.[0]||n.closest('.field-group')?.querySelector('label'))?.cloneNode(true);labelNode?.querySelectorAll('input,select,textarea,button,[class*=select2],[data-jbp-composer-editor]').forEach(x=>x.remove());const label=(labelNode?.textContent||n.getAttribute('aria-label')||field).trim().replace(/\s*\*\s*$/,'').slice(0,200);
  const fail=reason=>{throw Error(label+': '+reason);};
  if(nodes.some(x=>x.disabled||x.readOnly))fail('поле недоступно для редактирования');
  const visual=field==='description'&&globalThis.JbpComposerRich?rich(n):null;
  if(visual?.ok){const read=()=>{const v=rich(n);if(!v?.ok)fail('визуальный редактор закрыт или изменился');return [v.html];};return {field,label,kind:'text',nodes:[n],choices:[],rich:true,read,resolve:values=>values.map(v=>{if(!JbpComposerRich.supported(v))fail('сложная разметка требует штатного текстового редактора Jira');return JbpComposerRich.html(v);}),write:values=>{if(!rich(n,values[0]||'')?.ok)fail('визуальный редактор не принял описание');},equal:(a,b)=>richText(a[0]||'')===richText(b[0]||''),backup:()=>richText(read()[0])};}
  // Select2 model is accessed locally; remote choices must already be captured in the template.
  const data=widget(n),enhanced=data?.ok&&visible(n.parentElement);
  if((!visible(n)&&!enhanced)||n.getAttribute('data-rich-editor-active')==='true')fail('редактор пока не готов или не поддерживается; повторите предпросмотр после открытия поля');
  let kind;
  if(enhanced)kind=data.multiple?'multi':'select';else if(n.tagName==='SELECT')kind=n.multiple?'multi':'select';
  else if(n.tagName==='TEXTAREA'||n.tagName==='INPUT'&&['text','number','date','url','email','search','tel'].includes(n.type))kind='text';
  else if(n.tagName==='INPUT'&&['checkbox','radio'].includes(n.type))kind=n.type;
  else fail('этот редактор пока не поддерживается');
  if(kind==='text'&&(nodes.length!==1||n.getAttribute('role')==='combobox'||n.getAttribute('aria-autocomplete')))fail('выберите значение штатным редактором Jira; поиск не является выбранным значением');
  const read=()=>enhanced?(widget(n)?.data||[]).map(x=>x.id):kind==='multi'||kind==='select'?[...n.selectedOptions].map(x=>x.value):kind==='checkbox'||kind==='radio'?nodes.filter(x=>x.checked).map(x=>x.value):[n.value];
  let choices=data?.data||[];const resolve=(values,known=[])=>{
   if(kind==='text')return values.length?[values[0]]:[''];
   if(data?.aui&&field==='labels')return [...new Set(values.filter(Boolean).map(v=>{
    if(!/^[^\s<>]{1,255}$/.test(v))fail('укажите каждую метку без пробелов на отдельной строке');
    return v;
   }))];
   if(enhanced){choices=[...choices,...known];return values.filter(v=>v!=='').map(v=>{const hits=choices.filter(x=>x.id===v||x.text===v),ids=[...new Set(hits.map(x=>x.id))];if(ids.length!==1)fail('сначала выберите значение в Jira и сохраните его в шаблон: '+v);return ids[0];});}
   const options=kind==='multi'||kind==='select'?[...n.options]:nodes;
   return values.map(v=>{const exact=options.filter(o=>o.value===v),byLabel=options.filter(o=>(o.textContent||o.labels?.[0]?.textContent||'').trim()===v),hits=exact.length?exact:byLabel;if(hits.length!==1||hits[0].disabled)fail('значение недоступно или неоднозначно: '+v+'. Выберите его в Jira и заново сохраните поле шаблона.');return hits[0].value;});
  };
  const write=values=>{if(enhanced){const response=widget(n,values.map(id=>choices.find(x=>x.id===id)||{id,text:id}));if(!response?.ok)fail('Jira не приняла значение');}else if(kind==='text')n.value=values[0]||'';else if(kind==='select'||kind==='multi'){for(const o of n.options)o.selected=values.includes(o.value);}else for(const x of nodes)x.checked=values.includes(x.value);};
  return {field,label,kind,nodes,read,resolve,write,choices};
 }
 function list(form){const result=[];for(const field of new Set([...(form?.elements||[])].map(n=>n.name).filter(Boolean))){if(['summary','description'].includes(field))continue;try{const a=adapter(form,field);result.push({field,label:a.label,kind:a.kind,values:a.read(),...(a.choices.length?{choices:a.choices}: {})});}catch{}}return result;}
 function unavailable(form){const result=[];for(const field of new Set([...(form?.elements||[])].map(n=>n.name).filter(Boolean))){if(blocked.has(field)||['summary','description'].includes(field)||!allowed.test(field))continue;const n=controls(form,field)[0];if(!['INPUT','SELECT','TEXTAREA'].includes(n?.tagName)||n.type==='hidden'&&!field.startsWith('customfield_'))continue;try{adapter(form,field);}catch(e){result.push({field,reason:e.message});}}return result;}
 function plan(form,entries){return entries.map(b=>{const a=adapter(form,b.field);if(a.kind!==b.kind)throw Error(a.label+': тип поля изменился');const after=a.resolve(b.values,b.choices);return {...a,choices:[...a.choices,...(b.choices||[])],before:a.read(),after};});}
 const same=(a,b,kind)=>JSON.stringify(['multi','checkbox'].includes(kind)?[...a].sort():a)===JSON.stringify(['multi','checkbox'].includes(kind)?[...b].sort():b);
 function validate(form,plan){for(const p of plan){const a=adapter(form,p.field);if(a.kind!==p.kind||!!a.rich!==!!p.rich||a.nodes.length!==p.nodes.length||a.nodes.some((n,i)=>n!==p.nodes[i])||!same(a.read(),p.before,p.kind)||(!p.rich&&!same(a.resolve(p.after,p.choices),p.after,p.kind)))throw Error(p.label+': поле изменилось. Повторите предпросмотр.');}}
 function apply(form,plan){validate(form,plan);try{for(const p of plan){if(p.nodes.some(n=>!n.isConnected))throw Error('Форма изменилась во время заполнения.');p.write(p.after);}for(const p of plan)if(!(p.equal?p.equal(p.read(),p.after):same(p.read(),p.after,p.kind)))throw Error('Jira не приняла значение: '+p.label);}catch(e){for(const p of plan)if(p.nodes.every(n=>n.isConnected))try{p.write(p.before);}catch{}throw e;}for(const p of plan)for(const n of p.nodes){n.dispatchEvent(new Event('input',{bubbles:true}));n.dispatchEvent(new Event('change',{bubbles:true}));}}
 return {list,unavailable,plan,validate,apply,richText,richHasContent};
})();
