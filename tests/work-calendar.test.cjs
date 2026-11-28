const {test}=require('node:test'),assert=require('node:assert/strict');
for(const file of ['work-calendar-core','board-core','sprint-core','dashboard-core','analytics-core','control-core'])require('../src/'+file+'.js');
const W=JbpWorkCalendar,H=3600000,at=s=>Date.parse(s+'Z');
const prefs={...JbpBoard.defaults,workCalendarEnabled:true,workCalendarZone:'UTC',workCalendarStart:'09:00',workCalendarEnd:'18:00',workCalendarHolidays:'2026-11-30',workCalendarWorkingDates:'2026-11-28',workCalendarShortDates:'2026-11-27'},cal=W.fromPrefs(prefs);
test('calendar handles weekends, holidays, working Saturdays, partial intervals and short days',()=>{
 const a=at('2026-11-27T09:00'),b=at('2026-12-01T18:00'),hours=W.clock(cal,a,b);
 assert.equal(hours(a,b),26);assert.equal(hours(at('2026-11-27T16:30'),at('2026-11-27T18:00')),0.5);
 assert.equal(hours(at('2026-11-29T00:00'),at('2026-12-01T00:00')),0);
 assert.equal(W.clock({...cal,mode:'elapsed'},a,b)(a,b),105);
 assert.equal(W.clock({...cal,start:'00:00',end:'24:00',shortDates:[]},a,b)(at('2026-11-28T00:00'),at('2026-11-29T00:00')),24);
 assert.throws(()=>W.calendar({...cal,workingDates:['2026-11-30']}));assert.throws(()=>W.calendar({...cal,holidays:['2026-02-30']}));
 assert.equal(W.fromPrefs({}).mode,'elapsed');assert.equal(W.effective({mode:'business'},W.fromPrefs({})).start,'09:00');
});
test('timezone and DST use real local working windows',()=>{
 const a=at('2026-03-08T00:00'),b=at('2026-03-09T12:00');const c=W.calendar({mode:'business',zone:'America/New_York',days:[0],start:'00:00',end:'24:00'});assert.equal(W.clock(c,a,b)(a,b),23);
 const x=at('2026-11-01T00:00'),y=at('2026-11-02T12:00');assert.equal(W.clock(c,x,y)(x,y),25);
});
test('same interval yields same duration in cards, sprint, dashboard, analytics and control',()=>{
 const a=at('2026-11-27T09:00'),b=at('2026-12-01T18:00'),issue={key:'D-1',fields:{created:new Date(a).toISOString(),updated:new Date(a).toISOString(),status:{id:'2',name:'Done'},issuetype:{name:'Task'}},changelog:{startAt:0,total:1,histories:[{created:new Date(b).toISOString(),items:[{field:'status',from:'1',fromString:'In Progress',to:'2',toString:'Done'}]}]}};
 const rules=JbpBoard.resolveStatusRules([{id:'1',name:'In Progress'},{id:'2',name:'Done'}],prefs);assert.equal(rules.workCalendar.mode,'business');
 assert.equal(JbpBoard.jiraTimes(issue,'total',b,prefs).find(v=>v.id==='1').hours,26);
 const sprint=JbpSprint.flow(issue,{state:'closed',completeDate:new Date(b).toISOString(),startDate:new Date(a).toISOString()},{...rules});assert.equal(sprint.cycleHours,26);
 const range={start:a,end:b+1},rows=JbpDashboard.rows([issue],[{id:'1',name:'In Progress'},{id:'2',name:'Done'}],prefs,range,b);assert.equal(rows[0].cycleHours,26);assert.equal(rows[0].leadHours,26);
 const metric=JbpAnalytics.template('kanban',rules).metrics[0];assert.equal(JbpAnalytics.calculate(rows,metric,cal,range,b).samples[0].value,26);
 const open={...issue,fields:{...issue.fields,status:{id:'1',name:'In Progress'}},changelog:{startAt:0,total:0,histories:[]}};
 const c=JbpControl.analyze({at:new Date(b).toISOString(),issues:[open]},{workCalendar:cal,doneNames:['Done']});assert.equal(c.rows[0].ageDays,26/24);assert.equal(c.rows[0].idleDays,26/24);
 assert.equal(JbpBoard.jiraTimes(issue,'total',b,{...prefs,workCalendarEnabled:false}).find(v=>v.id==='1').hours,105);
});

test('forecast samples working days and skips future holidays and weekends',()=>{
 const snapshot={at:'2026-11-27T12:00:00Z',issues:Array.from({length:10},(_,i)=>({key:'D-'+i,fields:{status:{name:'Done'},resolutiondate:i<5?'2026-11-23T12:00:00Z':'2026-11-24T12:00:00Z'}}))};
 const config={doneNames:['Done'],workCalendar:W.calendar({mode:'business',zone:'UTC',days:[1,2,3,4,5],start:'00:00',end:'24:00',holidays:['2026-11-30']})};
 const out=JbpControl.forecast(snapshot,config,1,7,100,()=>0.2);assert.equal(out.p50.days,1);assert.equal(out.p50.date,'2026-12-01');assert.match(out.unit,/рабочие дни/);
});
