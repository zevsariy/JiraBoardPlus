require('../src/work-calendar-core.js');
const {test}=require('node:test'),assert=require('node:assert/strict');
require('../src/board-core.js');require('../src/dashboard-core.js');require('../src/analytics-core.js');
const A=JbpAnalytics,H=A.H,D=A.DAY,at=s=>Date.parse(s+'Z');
const m={id:'dev',name:'Разработка',start:['2'],end:['3','4'],rule:'final',created:false,measure:'elapsed',excluded:[],counted:[],types:[],sle:0};
const visits=[{status:'1',from:0,to:D},{status:'2',from:D,to:3*D},{status:'3',from:3*D,to:4*D},{status:'4',from:4*D,to:5*D},{status:'2',from:5*D,to:6*D},{status:'3',from:6*D,to:8*D}];
test('personal layout migrates old profiles and validates saved views without resetting metrics',()=>{
 const old=A.template('kanban',{workStatuses:'2',doneStatuses:'3'});delete old.layout;delete old.cross;
 old.views=[{name:'Old',hidden:['aging'],order:['cycle']}];const migrated=A.profile(old);
 assert.deepEqual(migrated.layout,{});assert.equal(migrated.cross.measure,'count');assert.equal(migrated.views[0].layout,undefined);assert.deepEqual(migrated.metrics,old.metrics);
 const layout={cycle:{width:12,newRow:false},aging:{width:4,newRow:true}},cross={row:'type',column:'assignee',types:['Bug'],measure:'median'};
 const saved=A.profile({...old,layout,cross,views:[{...old.views[0],layout,cross}]});assert.deepEqual(saved.views[0].layout,layout);assert.equal(saved.views[0].cross.measure,'median');
 for(const layout of [null,[],{cycle:{width:5,newRow:false}},{cycle:{width:4,newRow:'yes'}},JSON.parse('{"__proto__":{"width":4,"newRow":false}}')])assert.throws(()=>A.profile({...old,layout}));
 for(const cross of [null,[],{row:'type',column:'type'},{measure:'sum'},{types:['']}])assert.throws(()=>A.profile({...old,cross}));
});
test('cross statistics deduplicate tasks, filter periods and compute totals from last completed passages',()=>{
 const rows=[{key:'A',type:'Feature',status:'Done',created:0},{key:'B',type:'Bug',status:'Done',created:D},{key:'C',type:'Bug',status:'Doing',created:2*D},{key:'D',type:'Bug',status:'Doing',created:3*D}];
 const range={start:D,end:3*D},result={metric:m,samples:[{key:'A',completedAt:D,value:100},{key:'A',completedAt:2*D,value:0},{key:'B',completedAt:2*D,value:10},{key:'C',completedAt:2*D,value:20}]};
 let c=A.cross([...rows,rows[0]],{},range,result);assert.equal(c.total.count,4);assert.equal(c.total.known,3);assert.equal(c.rows.find(r=>r.label==='Bug').total.count,3);
 c=A.cross(rows,{measure:'median'},range,result);assert.equal(c.total.value,10);assert.equal(c.rows.find(r=>r.label==='Feature').total.value,0);assert.equal(c.rows.find(r=>r.label==='Bug').total.value,15);
 assert.equal(A.cross(rows,{scope:'created'},range,result).total.count,2);assert.equal(A.cross(rows,{scope:'completed'},range,result).total.count,3);
 assert.equal(A.cross(rows,{types:['Feature'],measure:'p85'},range,result).total.value,0);
 c=A.cross([rows[3]],{measure:'median'},range,result);assert.equal(c.total.value,null);assert.equal(c.total.known,0);
});
test('cross grouping separates same-name IDs and missing dimensions, rejects excessive groups',()=>{
 const rows=[{key:'A',type:'Bug',assignee:'Alex',assigneeId:'1'},{key:'B',type:'Bug',assignee:'Alex',assigneeId:'2'},{key:'C',type:'Bug',assignee:null},{key:'D',type:'Bug',assignee:'1'}];
 const config={column:'assignee'},range={start:0,end:D};const c=A.cross(rows,config,range,{});assert.equal(c.columns.length,4);assert.equal(c.total.count,4);assert.ok(c.columns.some(c=>c.label==='Не задано'));
 assert.throws(()=>A.cross(Array.from({length:21},(_,i)=>({key:String(i),type:'Bug',assignee:String(i)})),config,range,{}),/Слишком много групп/);
});
test('metric rules: terminal group, first/final/each, reopening and boundary cutoffs',()=>{
 assert.deepEqual(A.intervals(visits,m,5*D),{complete:[{from:D,to:3*D}],active:null});
 assert.deepEqual(A.intervals(visits,m,6*D),{complete:[],active:D});
 assert.deepEqual(A.intervals(visits,m,8*D).complete,[{from:D,to:6*D}]);
 assert.deepEqual(A.intervals(visits,{...m,rule:'first'},8*D).complete,[{from:D,to:3*D}]);
 assert.deepEqual(A.intervals(visits,{...m,rule:'each'},8*D).complete,[{from:D,to:3*D},{from:5*D,to:6*D}]);
 assert.equal(A.intervals(visits,{...m,created:true,start:[]},8*D).complete[0].from,0);
});
test('duration measures all elapsed time, selected states, exclusions and unknown histories separately',()=>{
 const rows=[{key:'D-1',type:'Story',visits},{key:'D-2',type:'Story',visits:null}];const range={start:0,end:8*D};
 let result=A.calculate(rows,m,{},range,8*D);assert.equal(result.stats.median,120);assert.equal(result.unknown.length,1);
 result=A.calculate(rows,{...m,measure:'statuses',counted:['2']},{},range,8*D);assert.equal(result.stats.median,72);
 result=A.calculate(rows,{...m,excluded:['3','4']},{},range,8*D);assert.equal(result.stats.median,72);
 assert.equal(A.calculate(rows,{...m,types:['Bug']},{},range,8*D).stats.n,0);
 assert.equal(A.calculate(rows,m,{}, {start:6*D,end:7*D},8*D).stats.n,1);
 assert.equal(A.calculate(rows,m,{}, {start:0,end:6*D},8*D).stats.n,0);
});
test('business calendar clips shifts, excludes weekends/holidays and uses local dates',()=>{
 const c={mode:'business',zone:'Europe/Moscow',days:[1,2,3,4,5],start:'09:00',end:'18:00',holidays:['2026-11-30']};
 const start=at('2026-11-27T12:00:00'),end=at('2026-12-01T08:00:00');
 assert.equal(A.clock(c,start,end)(start,end),5); // Friday 15–18 and Tuesday 9–11.
 const f=A.clock({...c,holidays:[]},start,end);assert.equal(f(start,end),14);assert.equal(f(end,start),0);
 assert.equal(A.clock({},start,end)(start,end),(end-start)/H);
});
test('business calendar respects daylight-saving 23/25-hour days in IANA timezone',()=>{
 const c={mode:'business',zone:'America/New_York',days:[0],start:'00:00',end:'04:00',holidays:[]};
 let start=at('2026-03-08T05:00:00'),end=at('2026-03-08T08:00:00');assert.equal(A.clock(c,start,end)(start,end),3);
 start=at('2026-11-01T04:00:00');end=at('2026-11-01T09:00:00');assert.equal(A.clock(c,start,end)(start,end),5);
});
test('profiles reject broken rules/calendars and preserve custom definitions and views',()=>{
 for(const patch of [{start:['3']},{end:[]},{sle:-1},{rule:'last'},{measure:'statuses',counted:[]}])assert.throws(()=>A.metric({...m,...patch}));
 for(const patch of [{zone:'Mars/Test'},{days:[]},{start:'18:00',end:'09:00'},{holidays:['2026-02-30']}])assert.throws(()=>A.calendar(patch));
 const p=A.template('scrum',{workStatuses:'2',doneStatuses:'3,4'});p.views=[{name:'Daily',hidden:['hist-lead'],order:['aging']}];assert.equal(A.profile(p).views[0].name,'Daily');assert.throws(()=>A.profile({...p,metrics:[m,m]}));
});
test('CFD reconstructs queue/work/done without equating created with board arrival',()=>{
 const points=A.history([{key:'D-1',type:'Story',visits},{key:'D-2',visits:null}],m,{start:0,end:8*D});
 assert.equal(points[0].groups.queue.length,1);assert.equal(points[1].groups.work.length,1);assert.equal(points[3].groups.done.length,1);assert.equal(points[5].groups.work.length,1);assert.equal(points[6].groups.done.length,1);
});
test('sprint membership supports legacy Server fields and refuses ambiguous history',()=>{
 assert.deepEqual(A.sprintIds(['com.atlassian.Sprint@abc[id=21,rapidViewId=1,state=CLOSED]']),['21']);assert.deepEqual(A.sprintIds([{id:21},{id:22}]),['21','22']);assert.equal(A.sprintIds('Sprint 21'),null);
 const start=at('2026-11-01T00:00:00'),end=at('2026-11-04T00:00:00');
 const issue={fields:{created:'2026-10-01T00:00:00Z',status:{id:'3'},sprint:[{id:21}]},changelog:{startAt:0,total:3,histories:[{created:'2026-11-02T12:00:00Z',items:[{field:'Sprint',fieldId:'customfield_1',from:null,to:'21'}]},{created:'2026-11-02T13:00:00Z',items:[{field:'status',from:'1',to:'2'}]},{created:'2026-11-03T12:00:00Z',items:[{field:'status',from:'2',to:'3'}]}]}};
 const dataset={sprint:{id:21,startDate:new Date(start).toISOString(),completeDate:new Date(end).toISOString()},loadedAt:new Date(end+D).toISOString(),profile:{doneStatuses:'3'},issues:[{key:'D-1'}],details:{'D-1':{historyIssue:issue,sprintField:'customfield_1'}}};
 let p=A.sprintHistory(dataset);assert.equal(p[0].total,0);assert.equal(p[2].total,1);assert.equal(p.at(-1).done,1);assert.equal(p.at(-1).remaining,0);
 issue.changelog.total=20;p=A.sprintHistory(dataset);assert.equal(p.at(-1).total,null);assert.equal(p.at(-1).unknown,1);
});
test('business shift endpoints are deterministic in DST gaps and repeated hours',()=>{
 const c={mode:'business',zone:'America/New_York',days:[0],start:'02:30',end:'04:00',holidays:[]};
 const start=at('2026-03-08T05:00:00'),end=at('2026-03-08T09:00:00');assert.equal(A.clock(c,start,end)(start,end),0.5);
 const a=at('2026-11-01T04:00:00'),b=at('2026-11-01T09:00:00');assert.equal(A.clock({...c,start:'01:00',end:'02:00'},a,b)(a,b),2);
});
test('creation cannot start repeated runs and invalid profile revisions are rejected',()=>{
 assert.throws(()=>A.metric({...m,created:true,start:[],rule:'each'}),/начальные статусы/);
 const p=A.template('kanban',{workStatuses:'2',doneStatuses:'3'});
 assert.throws(()=>A.profile({...p,revision:Infinity}),/версия/);
});
