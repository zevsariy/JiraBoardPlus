globalThis.JbpComposer = (() => {
 const text=(v,max)=>{if(typeof v!=='string'||v.length>max)throw Error('Недопустимый размер текста.');return v;};
 function key(base,account){if(typeof account!=='string'||!account||account.length>200)throw Error('Не удалось определить пользователя Jira.');return 'jbpComposer:'+encodeURIComponent(base)+':'+encodeURIComponent(account);}
 function change(old,m,now=Date.now()){
  const state={...old,drafts:[...(old?.drafts||[])],templates:[...(old?.templates||[])]};
  if(!/^[a-zA-Z0-9-]{1,80}$/.test(m.id||''))throw Error('Некорректный идентификатор.');
  const list=m.op.startsWith('template')?state.templates:state.drafts;
  const i=list.findIndex(x=>x.id===m.id),previous=list[i];
  if((previous?.revision||0)!==m.revision)throw Error('Запись изменена в другой вкладке. Обновите список.');
  if(['draftDelete','templateDelete'].includes(m.op)){if(i>=0)list.splice(i,1);return state;}
  let record;
  if(m.op==='draftPut'){
   if(!['comment','description','summary'].includes(m.field))throw Error('Неизвестное поле.');
   record={id:m.id,field:m.field,context:text(m.context,300),text:text(m.text,100000),original:text(m.original,100000)};
  }else if(m.op==='templatePut'){
   record={id:m.id,name:text(m.name,100).trim(),summary:text(m.summary,1000),description:text(m.description,100000),comment:text(m.comment,100000)};
   for(const [k,max] of [['project',100],['issueType',100],['criteria',10000]])record[k]=text(m[k]??previous?.[k]??'',max).trim();
   const definition=m.builder===undefined?previous?.builder:m.builder;if(definition!=null)record.builder=builder(definition,record);
   const bindings=m.bindings===undefined?previous?.bindings:m.bindings;if(bindings!==undefined)record.bindings=fieldBindings(bindings);
   variables(record);
   if(!record.name)throw Error('Введите название шаблона.');
  }else throw Error('Неизвестная операция.');
  if(i<0&&list.length>=(m.op==='draftPut'?100:50))throw Error('Достигнут лимит. Удалите ненужные записи в локальной библиотеке.');
  record.revision=(previous?.revision||0)+1;record.updatedAt=now;
  if(i<0)list.push(record);else list[i]=record;
  if(JSON.stringify(state).length>4000000)throw Error('Локальная библиотека заполнена. Удалите ненужные записи.');
  return state;
 }
 function fieldBindings(raw){
  if(!Array.isArray(raw)||raw.length>50)throw Error('Не более 50 полей в шаблоне.');
  const seen=new Set();return raw.map(b=>{if(!b||! /^(?:customfield_\d+|[a-zA-Z][a-zA-Z0-9_-]{0,99})$/.test(b.field)||['pid','project','issuetype','key','id','atl_token','comment','summary','description','password','attachment','__proto__','constructor','prototype'].includes(b.field)||seen.has(b.field))throw Error('Недопустимое или повторное поле шаблона.');seen.add(b.field);if(!['text','select','multi','checkbox','radio'].includes(b.kind))throw Error('Неизвестный тип поля шаблона.');if(!Array.isArray(b.values)||b.values.length>100||b.kind!=='multi'&&b.kind!=='checkbox'&&b.values.length>1)throw Error('Некорректные значения поля.');const out={field:b.field,label:text(b.label||b.field,200),kind:b.kind,values:b.values.map(v=>text(v,10000))};if(b.choices!==undefined){if(!Array.isArray(b.choices)||b.choices.length>100)throw Error('Некорректные варианты поля.');out.choices=b.choices.map(x=>({id:text(x.id,10000),text:text(x.text,10000)}));}return out;});
 }
 const sources=t=>[t.summary,t.description,t.comment,...fieldBindings(t.bindings||[]).flatMap(b=>b.values)];
 function expandedBindings(t,render){return t.bindings===undefined?{}:{bindings:fieldBindings(t.bindings).map(b=>({...b,values:b.values.map(v=>text(render(v),10000))}))};}
 function legacyVariables(t){const names=[...new Set(sources(t).flatMap(v=>[...(v||'').matchAll(/\{\{([^{}\n]{1,80})\}\}/g)].map(m=>m[1].trim())))];if(names.length>30)throw Error('Не более 30 переменных.');return names;}
 function legacyExpand(t,values){const out={};for(const k of ['summary','description','comment'])out[k]=(t[k]||'').replace(/\{\{([^{}\n]{1,80})\}\}/g,(_,name)=>{const v=values[name.trim()];if(typeof v!=='string'||!v.trim())throw Error('Заполните переменную: '+name.trim());return text(v,5000);});for(const k of Object.keys(out))text(out[k],k==='summary'?1000:100000);return {...out,...expandedBindings(t,s=>s.replace(/\{\{([^{}\n]{1,80})\}\}/g,(_,name)=>{const v=values[name.trim()];if(typeof v!=='string'||!v.trim())throw Error('Заполните переменную: '+name.trim());return text(v,5000);}))};}
 const matches=(t,c)=>['project','issueType'].every(k=>!t[k]||(c[k]||[]).some(v=>String(v).trim().toLocaleLowerCase()===t[k].toLocaleLowerCase()));

 const types=['text','multiline','number','date','select','boolean'];
 const name=v=>{const n=text(v,80).trim();if(!n||/[{}\r\n]/.test(n)||n.startsWith('#')||n.startsWith('/')||['__proto__','prototype','constructor'].includes(n))throw Error('Некорректное имя переменной или условия.');return n;};
 function value(d,v,required=false){
  if(d.type==='boolean'){if(typeof v!=='boolean')throw Error('Укажите переключатель: '+d.name);if(required&&!v)throw Error('Включите обязательную переменную: '+d.name);return v;}
  const s=text(v,5000);if(!s.trim()){if(required)throw Error('Заполните переменную: '+d.name);return '';}
  if(d.type==='number'&&(!/^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(s)||!Number.isFinite(Number(s))))throw Error('Введите число (десятичная точка): '+d.name);
  if(d.type==='date'){if(!/^\d{4}-\d{2}-\d{2}$/.test(s)||s.slice(0,4)==='0000')throw Error('Дата должна быть ГГГГ-ММ-ДД: '+d.name);const date=new Date(s+'T00:00:00Z');if(!Number.isFinite(+date)||date.toISOString().slice(0,10)!==s)throw Error('Несуществующая дата: '+d.name);}
  if(d.type==='select'&&!d.options.includes(s))throw Error('Выберите значение из списка: '+d.name);
  if(d.type==='text'&&/[\r\n]/.test(s))throw Error('Для нескольких строк выберите многострочный тип: '+d.name);
  return s;
 }
 function parse(source,fields,conditions){
  const root=[],stack=[root],names=new Set();let pos=0,count=0;
  for(const m of source.matchAll(/\{\{([\s\S]*?)\}\}/g)){
   const literal=source.slice(pos,m.index);if(literal.includes('{{')||literal.includes('}}'))throw Error('Незакрытая переменная или условие.');stack.at(-1).push({text:literal});const token=m[1].trim();if(++count>1000)throw Error('Слишком много подстановок (лимит 1000 на поле).');
   if(token.startsWith('#if ')){const n=name(token.slice(4));if(!conditions.has(n))throw Error('Не определено условие: '+n);if(stack.length>=9)throw Error('Не более 8 вложенных разделов.');const node={condition:n,children:[]};stack.at(-1).push(node);stack.push(node.children);}
   else if(token==='/if'){if(stack.length===1)throw Error('Лишний {{/if}}.');stack.pop();}
   else {const n=name(token);if(!fields.has(n))throw Error('Не определена переменная: '+n);names.add(n);stack.at(-1).push({variable:n});}
   pos=m.index+m[0].length;
  }
  const rest=source.slice(pos);if(rest.includes('{{')||rest.includes('}}'))throw Error('Незакрытая переменная или условие.');stack.at(-1).push({text:rest});if(stack.length!==1)throw Error('Условный раздел не закрыт: добавьте {{/if}}.');return {nodes:root,names:[...names]};
 }
 function builder(raw,t){
  if(!raw||raw.version!==1||!Array.isArray(raw.fields)||raw.fields.length>30||!Array.isArray(raw.conditions)||raw.conditions.length>30)throw Error('Некорректный конструктор: до 30 переменных и 30 условий.');
  const fields=raw.fields.map(d=>{if(!d||!types.includes(d.type)||typeof d.required!=='boolean')throw Error('Некорректное определение переменной.');const out={name:name(d.name),type:d.type,required:d.required,help:text(d.help??'',500),example:text(d.example??'',500),defaultValue:d.defaultValue??(d.type==='boolean'?false:'')};if(d.type==='select'){if(!Array.isArray(d.options)||!d.options.length||d.options.length>50)throw Error('Укажите от 1 до 50 вариантов: '+out.name);out.options=d.options.map(v=>text(v,200).trim());if(out.options.some(v=>!v)||new Set(out.options).size!==out.options.length)throw Error('Варианты должны быть непустыми и уникальными: '+out.name);}value(out,out.defaultValue);return out;});
  const fm=new Map(fields.map(d=>[d.name,d]));if(fm.size!==fields.length)throw Error('Имена переменных должны быть уникальными.');
  const conditions=raw.conditions.map(c=>{if(!c||!['filled','equals'].includes(c.op))throw Error('Неизвестное условие.');const out={name:name(c.name),field:name(c.field),op:c.op,value:c.value??''},d=fm.get(out.field);if(!d)throw Error('Условие ссылается на неизвестную переменную: '+out.field);text(out.value,5000);if(c.op==='equals'){if(d.type==='boolean'){if(!['true','false'].includes(out.value))throw Error('Для переключателя используйте true или false.');}else value(d,out.value,true);}return out;});
  const cm=new Map(conditions.map(c=>[c.name,c]));if(cm.size!==conditions.length)throw Error('Имена условий должны быть уникальными.');
  if(t)for(const source of sources(t))parse(source||'',fm,cm);return {version:1,fields,conditions};
 }
 function variables(t){if(!t.builder)return legacyVariables(t);return builder(t.builder,t).fields.map(d=>d.name);}
 function expand(t,values={}){
  if(!t.builder)return legacyExpand(t,values);const b=builder(t.builder,t),fm=new Map(b.fields.map(d=>[d.name,d])),cm=new Map(b.conditions.map(c=>[c.name,c])),out={};
  const read=(n,required)=>{const d=fm.get(n);return value(d,Object.hasOwn(values,n)?values[n]:d.defaultValue,required&&d.required);};
  const condition=n=>{const c=cm.get(n),v=read(c.field,true);return c.op==='filled'?(typeof v==='boolean'?v:String(v).trim()!==''):fm.get(c.field).type==='boolean'?v===(c.value==='true'):fm.get(c.field).type==='number'?v!==''&&Number(v)===Number(c.value):v===c.value;};
  const render=nodes=>nodes.map(n=>n.text!==undefined?n.text:n.condition?(condition(n.condition)?render(n.children):''):(v=>typeof v==='boolean'?(v?'Да':'Нет'):v)(read(n.variable,true))).join('');
  for(const k of ['summary','description','comment'])out[k]=text(render(parse(t[k]||'',fm,cm).nodes),k==='summary'?1000:100000);return {...out,...expandedBindings(t,s=>render(parse(s,fm,cm).nodes))};
 }
 function preset(kind){
  const f=(name,type='text',required=true,extra={})=>({name,type,required,help:'',example:'',defaultValue:type==='boolean'?false:'',...extra});
  const common={name:kind+' — личный шаблон',project:'',issueType:kind,summary:'{{Название}}',description:'',comment:'',criteria:'Цель, проверяемый результат и критерии приёмки.',builder:{version:1,fields:[f('Название')],conditions:[]}};
  if(kind==='Task'){common.builder.fields.push(f('Цель','multiline'),f('Результат','multiline'),f('Критерии приёмки','multiline'),f('Оценка в часах','number',false,{help:'Необязательная оценка, без записи в поля Jira.'}));common.builder.conditions=[{name:'Есть оценка',field:'Оценка в часах',op:'filled',value:''}];common.description='Цель\n{{Цель}}\n\nОжидаемый результат\n{{Результат}}\n\nКритерии приёмки\n{{Критерии приёмки}}\n{{#if Есть оценка}}\nОценка: {{Оценка в часах}} ч\n{{/if}}';}
  else if(kind==='Bug'){common.builder.fields.push(f('Окружение','select',true,{options:['Локальное','Тестовое','Промышленное','Другое']}),f('Воспроизводится','boolean',false,{defaultValue:true}),f('Шаги','multiline'),f('Ожидается','multiline'),f('Фактически','multiline'),f('Дата обнаружения','date',false));common.builder.conditions=[{name:'Есть воспроизведение',field:'Воспроизводится',op:'filled',value:''},{name:'Есть дата',field:'Дата обнаружения',op:'filled',value:''}];common.description='Окружение: {{Окружение}}\n{{#if Есть воспроизведение}}\nШаги воспроизведения\n{{Шаги}}\n{{/if}}\nОжидается\n{{Ожидается}}\n\nФактически\n{{Фактически}}\n{{#if Есть дата}}\nОбнаружено: {{Дата обнаружения}}\n{{/if}}';common.criteria='Окружение, воспроизведение, ожидаемое и фактическое поведение, проверка исправления.';}
  else if(kind==='Epic'){common.builder.fields.push(f('Цель','multiline'),f('Результат','multiline'),f('Границы','multiline'),f('Условия завершения','multiline'));common.description='Цель\n{{Цель}}\n\nОжидаемый результат\n{{Результат}}\n\nГраницы\n{{Границы}}\n\nУсловия завершения\n{{Условия завершения}}';common.criteria='Цель, ожидаемый результат, границы, зависимости и условия завершения.';}
  else throw Error('Неизвестная заготовка.');return common;
 }
 return {key,change,variables,expand,matches,builder,preset,types,fieldBindings};
})();
