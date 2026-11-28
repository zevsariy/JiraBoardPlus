const {test}=require('node:test'),assert=require('node:assert/strict');
require('../src/work-calendar-core.js');require('../src/analytics-core.js');
const A=JbpAnalytics,D=A.DAY,range={start:0,end:30*D},rules={workStatuses:'2',doneStatuses:'3,4'},release={key:'id:42',name:'Release'};
const task=(key,type,days)=>({key,type,created:0,releasesKnown:true,releases:[release],visits:[{status:'1',from:0,to:D},{status:'2',from:D,to:days*D},{status:'3',from:days*D,to:30*D}]});
test('comparison measures arbitrary issue types and unique weighted totals, not averages of row averages',()=>{
 const rows=[task('A-1','Task',10),task('A-2','Task',20),task('A-3','Bug',16)];
 const r=A.compareTypes([...rows,rows[0]],{release:'id:42'},{},range,30*D,rules),t=r.groups.find(g=>g.type==='Task');
 assert.equal(t.completed,2);assert.equal(t.mean/r.divisor,15);assert.equal(t.median/r.divisor,15);assert.equal(t.p85/r.divisor,20);assert.equal(r.groups.find(g=>g.type==='Bug').mean/r.divisor,16);assert.equal(r.total.completed,3);assert.equal(r.total.mean/r.divisor,46/3);
 assert.equal(A.comparisonSnapshot(r).groups[0].items,undefined);assert.equal(A.comparisonSnapshot(r).total.keys.length,3);assert.equal(A.comparisonSnapshot(r).groups.find(g=>g.type==='Task').mean,15);
});
test('release IDs, multiple releases and unknown versus empty release data remain distinct',()=>{
 const rows=[task('A-1','Task',10),task('A-2','Task',10),task('A-3','Task',10)];rows[0].releases.push({key:'id:43',name:'Release'});rows[1].releases=[];rows[2].releasesKnown=false;rows[2].releases=[];
 assert.equal(A.compareTypes(rows,{release:'id:43'},{},range,30*D,rules).total.completed,1);assert.equal(A.compareTypes(rows,{release:'none'},{},range,30*D,rules).total.completed,1);
 const r=A.compareTypes(rows,{release:'id:999'},{},range,30*D,rules);assert.equal(r.total.completed,0);assert.equal(r.total.mean,null);assert.equal(r.releaseUnknown,1);
});
test('period boundaries and reopened issues use final status at period end; partial history is explicit',()=>{
 const start=task('A-1','Task',10),end=task('A-2','Task',20),reopened=task('A-3','Bug',11),partial={...task('A-4','Bug',12),visits:null};reopened.visits=[{status:'2',from:0,to:11*D},{status:'3',from:11*D,to:12*D},{status:'2',from:12*D,to:30*D}];
 const r=A.compareTypes([start,end,reopened,partial],{}, {},{start:10*D,end:20*D},30*D,rules);assert.equal(r.total.completed,1);assert.equal(r.total.unknown,1);assert.equal(r.total.n,1);
 reopened.visits.push({status:'3',from:30*D,to:31*D});assert.equal(A.compareTypes([reopened],{}, {},{start:10*D,end:31*D},31*D,rules).total.completed,1);
});
test('cycle missing start is not zero; lead and cycle respect the shared working calendar',()=>{
 const from=Date.parse('2026-11-27T09:00:00Z'),to=Date.parse('2026-11-30T18:00:00Z'),now=to+1,rows=[{key:'A-1',type:'Task',visits:[{status:'2',from,to},{status:'3',from:to,to:now}]}],r={start:from,end:now},c={mode:'business',zone:'UTC',days:[1,2,3,4,5],start:'09:00',end:'18:00',holidays:['2026-11-30']};
 const value=A.compareTypes(rows,{process:'cycle'},c,r,now,rules);assert.equal(value.total.mean,9);assert.equal(value.divisor,9);assert.match(value.unit,/9 ч/);
 rows[0].visits[0].status='1';const missing=A.compareTypes(rows,{process:'cycle'},c,r,now,rules);assert.equal(missing.total.completed,1);assert.equal(missing.total.n,0);assert.equal(missing.total.mean,null);assert.equal(missing.total.missingTime,1);
 assert.equal(A.compareTypes(rows,{process:'cycle'},c,r,now,{...rules,workStatuses:''}).cycleUnavailable,true);
});
test('old relation profiles and views migrate layout only; unrelated options remain unchanged',()=>{
 const p=A.template('kanban',rules);delete p.comparison;p.bugs={parentField:'customfield_42'};p.layout={'bug-relations':{width:8,newRow:true},cycle:{width:4,newRow:false}};p.hidden=['bug-relations'];p.order=['cycle','bug-relations'];p.views=[{name:'Old',hidden:p.hidden,order:p.order,layout:p.layout,bugs:p.bugs}];const migrated=A.profile(p);
 assert.equal(migrated.bugs,undefined);assert.equal(migrated.views[0].bugs,undefined);assert.equal(migrated.views[0].comparison,undefined);assert.equal(migrated.layout['type-comparison'].width,8);assert.equal(migrated.views[0].layout['type-comparison'].newRow,true);assert.deepEqual(migrated.order,['cycle','type-comparison']);assert.deepEqual(migrated.metrics,p.metrics);assert.deepEqual(migrated.hidden,['type-comparison']);assert.deepEqual(A.profile(migrated),migrated);
 for(const value of [null,{release:'bad'},{process:'bug'},{unit:'weeks'}])assert.throws(()=>A.comparisonConfig(value));
});
