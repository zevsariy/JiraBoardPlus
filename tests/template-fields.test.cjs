const {test}=require('node:test'),assert=require('node:assert/strict');require('../src/composer-core.js');
const C=JbpComposer,message={op:'templatePut',id:'fields',revision:0,name:'Fields',summary:'',description:'Only description',comment:'',bindings:[{field:'customfield_123',label:'Team',kind:'select',values:['team-1'],choices:[{id:'team-1',text:'Platform'}]},{field:'labels',label:'Labels',kind:'multi',values:['{{release}}']}]};
test('field templates persist bindings, preserve old edits and expand variables without changing unrelated data',()=>{
 const state=C.change({unknown:{retained:true},drafts:[]},message),t=state.templates[0];assert.equal(state.unknown.retained,true);assert.deepEqual(C.variables(t),['release']);assert.equal(C.expand(t,{release:'v2'}).bindings[1].values[0],'v2');
 assert.deepEqual(C.change(state,{...message,bindings:undefined,revision:1}).templates[0].bindings,t.bindings);
 assert.deepEqual(C.change(state,{...message,bindings:[],revision:1}).templates[0].bindings,[]);
 assert.throws(()=>C.expand(t,{}),/release/);
});
test('field template validation rejects unsafe keys, duplicates, invalid types and oversized values',()=>{
 for(const field of ['pid','issuetype','atl_token','__proto__','summary','x"]'])assert.throws(()=>C.change({}, {...message,bindings:[{field,kind:'text',values:['x']}]}));
 assert.throws(()=>C.change({}, {...message,bindings:[message.bindings[0],message.bindings[0]]}));
 assert.throws(()=>C.change({}, {...message,bindings:[{field:'labels',kind:'script',values:['x']}]}));
 assert.throws(()=>C.change({}, {...message,bindings:[{field:'labels',kind:'text',values:['x'.repeat(10001)]}]}));
});
test('typed variables and conditions apply to additional field values',()=>{
 const t={...message,bindings:[{field:'customfield_123',kind:'text',values:['{{n}}']}],builder:{version:1,fields:[{name:'n',type:'number',required:true,defaultValue:'3'}],conditions:[]}};
 assert.equal(C.expand(t).bindings[0].values[0],'3');assert.throws(()=>C.expand(t,{n:'oops'}),/число/);
});
