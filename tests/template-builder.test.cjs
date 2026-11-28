const {test}=require('node:test'),assert=require('node:assert/strict');require('../src/composer-core.js');const C=JbpComposer;
const field=(name,type='text',extra={})=>({name,type,required:true,defaultValue:type==='boolean'?false:'',...extra});const template=(fields,description,conditions=[])=>({summary:'',description,comment:'',builder:{version:1,fields,conditions}});
test('typed variables validate defaults, dates, finite numbers, options and optional values',()=>{
 const t=template([field('Text','text',{defaultValue:'Default',help:'Hint',example:'Example'}),field('Multi','multiline'),field('Number','number'),field('Date','date'),field('Pick','select',{options:['A','B']}),field('Flag','boolean',{required:false}),field('Optional','text',{required:false})],'{{Text}}\n{{Multi}}\n{{Number}}\n{{Date}}\n{{Pick}}\n{{Flag}}\n{{Optional}}');
 const values={Multi:'line1\nline2',Number:'-2.5',Date:'2028-02-29',Pick:'A'};assert.equal(C.expand(t,values).description,'Default\nline1\nline2\n-2.5\n2028-02-29\nA\nНет\n');
 for(const bad of [{Number:'NaN'},{Number:'Infinity'},{Number:'2,5'},{Date:'2027-02-29'},{Date:'2026-13-01'},{Date:'0000-01-01'},{Pick:'C'},{Text:'a\nb'},{Multi:''}])assert.throws(()=>C.expand(t,{...values,...bad}));
 assert.throws(()=>C.builder(template([field('N','number',{defaultValue:'oops'})],'{{N}}').builder));assert.throws(()=>C.builder(template([field('S','select',{options:['A','A']})],'').builder));
});
test('conditions are literal, bounded and validate only active required input',()=>{
 const t=template([field('Toggle','boolean',{required:false}),field('Steps','multiline'),field('Choice','select',{options:['A','B'],defaultValue:'A'})],'Before{{#if on}}\n{{Steps}}{{#if chosen}} {{Choice}}{{/if}}{{/if}}\nAfter',[{name:'on',field:'Toggle',op:'filled',value:''},{name:'chosen',field:'Choice',op:'equals',value:'B'}]);
 assert.equal(C.expand(t,{}).description,'Before\nAfter');assert.throws(()=>C.expand(t,{Toggle:true}),/Steps/);assert.equal(C.expand(t,{Toggle:true,Steps:'{{Choice}} $& <img>',Choice:'B'}).description,'Before\n{{Choice}} $& <img> B\nAfter');
 for(const description of ['{{Unknown}}','{{#if missing}}x{{/if}}','{{/if}}','{{#if on}}','{{unclosed','x }}','{{#if on}}'.repeat(9)+'x'+'{{/if}}'.repeat(9)])assert.throws(()=>C.builder(t.builder,{...t,description}));
 assert.throws(()=>C.builder({...t.builder,conditions:[{name:'on',field:'Unknown',op:'filled'}]},t));assert.throws(()=>C.builder({...t.builder,fields:[field('__proto__')]}));
 assert.equal(C.expand(template([field('N','number',{defaultValue:'0'})],'{{#if nonempty}}{{N}}{{/if}}',[{name:'nonempty',field:'N',op:'filled',value:''}]),{}).description,'0');
});
test('builder opt-in preserves legacy syntax and metadata through old editors; presets are independent',()=>{
 const legacy={summary:'{{#if legacy}}',description:'{{Optional}}',comment:''};assert.deepEqual(C.variables(legacy),['#if legacy','Optional']);assert.throws(()=>C.expand(legacy,{'#if legacy':'Text',Optional:''}));assert.equal(C.expand(legacy,{'#if legacy':'Text',Optional:'Required'}).summary,'Text');
 const preset=C.preset('Bug'),m={op:'templatePut',id:'one',revision:0,...preset};let s=C.change({unknown:'keep'},m);const older={...m,revision:1};delete older.builder;s=C.change(s,older);assert.deepEqual(s.templates[0].builder,preset.builder);assert.equal(s.unknown,'keep');assert.throws(()=>C.change(s,{...m,revision:2,description:'{{Not defined}}'}));
 const a=C.preset('Task'),b=C.preset('Task');a.builder.fields[0].name='Changed';assert.equal(b.builder.fields[0].name,'Название');for(const kind of ['Task','Bug','Epic'])C.builder(C.preset(kind).builder,C.preset(kind));
});
