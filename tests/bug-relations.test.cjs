const {test}=require('node:test'),assert=require('node:assert/strict');
require('../src/work-calendar-core.js');require('../src/analytics-core.js');
const A=JbpAnalytics,range={start:100,end:200},link=key=>({key,type:'id:1',label:'relates to'});
const fixture=()=>[
 {key:'D-1',type:'Epic',summary:'Parent',relationLinks:[link('D-4')]},
 {key:'D-2',type:'Feature',parentKey:'D-1'},
 {key:'D-3',type:'Story',parentKey:'D-2'},
 {key:'D-4',type:'Bug',parentKey:'D-3',done:false,created:100,relationLinks:[link('D-1'),link('D-1')]},
 {key:'D-5',type:'Bug',epicParentKey:'D-1',done:true,created:200},
 {key:'D-6',type:'Bug',parentKey:'OUT-1',done:false,created:150}
];
test('linked bugs use transitive parents and explicit one-hop links, deduplicate evidence and overall totals',()=>{
 const rows=fixture(),r=A.bugRelations(rows,rows,{links:['id:1']},range);
 assert.equal(r.groups.find(g=>g.target.key==='D-1').total,1);assert.equal(r.groups.find(g=>g.target.key==='D-2').total,1);assert.equal(r.total.total,1);assert.equal(r.total.created,1);assert.equal(r.unmatched.length,2);assert.deepEqual(r.incomplete,['D-6']);assert.equal(r.groups.find(g=>g.target.key==='D-1').evidence[0].reasons.length,2);
 const direct=A.bugRelations(rows,rows,{parents:false,links:['id:1']},range);assert.equal(direct.groups.find(g=>g.target.key==='D-2').total,0);assert.equal(direct.total.total,1);
 assert.equal(A.bugRelations(rows,rows,{parents:false},range).total.total,0);
});
test('additional Epic field is used only after manual load; selected bug filters retain ancestor cohort',()=>{
 const rows=fixture(),config={parentField:'customfield_123',targetKey:'d-1'};
 let r=A.bugRelations(rows,rows.filter(r=>r.type==='Bug'),config,range);assert.equal(r.fieldPending,true);assert.equal(r.total.total,1);
 r=A.bugRelations(rows,rows.filter(r=>r.type==='Bug'),config,range,'customfield_123');assert.equal(r.fieldPending,false);assert.equal(r.total.total,2);assert.equal(r.total.done,1);assert.equal(r.total.open,1);
 assert.equal(A.bugRelations(rows,rows,{...config,scope:'created'},range,'customfield_123').total.total,1);
 assert.equal(A.bugRelations(rows,rows,{...config,targetKey:'OTHER-1'},range,'customfield_123').groups.length,0);
});
test('cycles, missing neighbors, nonselected link types and duplicate inputs cannot inflate counts',()=>{
 const rows=fixture();rows[0].parentKey='D-2';rows[0].relationLinks.push(link('OUT-2'));rows[3].relationLinks.push({key:'D-2',type:'id:2',label:'blocks'});
 const r=A.bugRelations(rows,[...rows,rows[3]],{links:['id:1']},range);assert.equal(r.total.total,1);assert.ok(r.incomplete.includes('D-4'));assert.ok(r.incomplete.includes('D-1'));
 assert.equal(A.bugRelations(rows,rows,{parents:false,links:['id:1']},range).groups.find(g=>g.target.key==='D-2').total,0);
});
test('bug settings preserve old profiles and validate archive/view payloads',()=>{
 const p=A.template('kanban',{workStatuses:'2',doneStatuses:'3'});delete p.bugs;assert.equal(A.profile(p).bugs.parents,true);
 const bugs=A.bugConfig({bugTypes:['Ошибка'],targetTypes:['Фича'],links:['name:Связь'],parentField:'customfield_12',targetKey:'a-1'});p.bugs=bugs;p.views=[{name:'Bugs',hidden:[],order:[],bugs}];assert.deepEqual(A.profile(p).views[0].bugs,bugs);
 for(const bad of [null,{bugTypes:[]},{targetTypes:['Bug']},{parentField:'Epic Link'},{targetKey:'A-1 OR x'},{links:[{}]},{parents:1}])assert.throws(()=>A.bugConfig(bad));
});
