const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
test('shared Jira engines retain exports and duration behavior across registrations',()=>{
 let constructions=0;
 class Formatter extends Intl.NumberFormat{constructor(...args){constructions++;super(...args);}}
 const context=vm.createContext({Intl:{NumberFormat:Formatter,DateTimeFormat:Intl.DateTimeFormat}});
 const sources=['work-calendar-core','board-core'].map(name=>fs.readFileSync(require.resolve('../src/'+name+'.js'),'utf8'));
 const load=()=>sources.forEach(source=>vm.runInContext(source,context));
 load();const calendar=context.JbpWorkCalendar,board=context.JbpBoard;
 assert.equal(board.formatHours(1.5),'1,5 ч');const prefs=board.validate({});
 load();assert.equal(context.JbpWorkCalendar,calendar,'document_idle must reuse the calendar installed at document_start');
 assert.equal(context.JbpBoard,board,'document_idle must reuse the shared board engine');
 assert.equal(context.JbpBoard.formatHours(2.5),'2,5 ч');assert.equal(constructions,0,'Neither registration initializes the locale engine for durations');
 assert.equal(JSON.stringify(context.JbpBoard.validate({})),JSON.stringify(prefs));
 assert.throws(()=>context.JbpWorkCalendar.fromPrefs({workCalendarDays:'9'}));
});

test('standalone Jira palette matches settings without initializing board or calendar',()=>{
 const full=vm.createContext({}),light=vm.createContext({});
 for(const name of ['work-calendar-core','board-core'])vm.runInContext(fs.readFileSync(require.resolve('../src/'+name+'.js'),'utf8'),full);
 vm.runInContext(fs.readFileSync(require.resolve('../src/jira-palettes.js'),'utf8'),light);
 assert.equal(JSON.stringify(light.JbpJiraPalettes),JSON.stringify(full.JbpBoard.jiraStyles),'Run node scripts/build-jira-palettes.cjs after changing palettes');
 assert.equal(light.JbpBoard,undefined);assert.equal(light.JbpWorkCalendar,undefined);
});
