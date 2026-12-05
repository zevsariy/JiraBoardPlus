const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
process.chdir(path.resolve(__dirname,'..'));const ref=process.argv[2]||'v0.54.18';
function load(source){const context={};vm.createContext(context);vm.runInContext(source,context);return context.JbpWorkCalendar;}
const before=load(execFileSync('git',['show',ref+':src/work-calendar-core.js'],{encoding:'utf8'})),after=load(fs.readFileSync('src/work-calendar-core.js','utf8'));
const prefs={workCalendarEnabled:true,workCalendarZone:'Europe/Moscow',workCalendarHolidays:'2026-01-01 2026-05-01',workCalendarStart:'09:00',workCalendarEnd:'18:00'};
assert.equal(JSON.stringify(before.fromPrefs(prefs)),JSON.stringify(after.fromPrefs(prefs)));
function measure(core){const times=[];core.fromPrefs(prefs);for(let run=0;run<5;run++){const start=performance.now();for(let i=0;i<1000;i++)core.fromPrefs(prefs);times.push(performance.now()-start);}return times.sort((a,b)=>a-b)[2];}
console.log(JSON.stringify({reference:ref,calls:1000,beforeMs:measure(before),afterMs:measure(after)}));
