const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
test('calendar reuses successful timezone validation but always validates mutable calendar fields',()=>{
 let constructions=0;class Formatter extends Intl.DateTimeFormat{constructor(...args){constructions++;super(...args);}}
 const context={Intl:{DateTimeFormat:Formatter}};vm.createContext(context);vm.runInContext(fs.readFileSync(require.resolve('../src/work-calendar-core.js'),'utf8'),context);
 const W=context.JbpWorkCalendar,input={mode:'business',zone:'UTC',holidays:[]};
 for(let i=0;i<100;i++)W.calendar(input);
 assert.equal(constructions,1,'Do not reconstruct an Intl formatter for the same validated timezone');
 input.holidays.push('2026-02-30');assert.throws(()=>W.calendar(input),/Календарь/);input.holidays=[];
 for(let i=0;i<2;i++)assert.throws(()=>W.calendar({...input,zone:'Invalid/Zone'}),/часовой пояс/);
 assert.equal(constructions,3,'Invalid zones are never cached as valid');
 for(const zone of Intl.supportedValuesOf('timeZone').slice(0,80))W.calendar({...input,zone});
 const before=constructions;W.calendar(input);assert.equal(constructions,before+1,'Timezone cache has a bounded capacity');
});

test('canonical platform zones validate without formatter initialization; aliases use Intl fallback',()=>{
 let constructions=0,lists=0;class Formatter extends Intl.DateTimeFormat{constructor(...args){constructions++;super(...args);}}
 const context={Intl:{DateTimeFormat:Formatter,supportedValuesOf:key=>{lists++;return Intl.supportedValuesOf(key);}}};vm.createContext(context);vm.runInContext(fs.readFileSync(require.resolve('../src/work-calendar-core.js'),'utf8'),context);
 for(let i=0;i<100;i++)context.JbpWorkCalendar.calendar({zone:'Europe/Moscow'});
 assert.equal(constructions,0);assert.equal(lists,1);
 context.JbpWorkCalendar.calendar({zone:'UTC'});assert.equal(constructions,1);
 assert.throws(()=>context.JbpWorkCalendar.calendar({zone:'Invalid/Zone'}));
});
