const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
test('duration formatting reuses locale setup and preserves all supported units',()=>{
 let constructions=0;
 class Formatter extends Intl.NumberFormat{constructor(...args){constructions++;super(...args);}}
 const context={Intl:{NumberFormat:Formatter,DateTimeFormat:Intl.DateTimeFormat}};
 vm.createContext(context);
 vm.runInContext(`globalThis.localeCalls=0;const original=Number.prototype.toLocaleString;Number.prototype.toLocaleString=function(...args){localeCalls++;return original.apply(this,args);};`,context);
 for(const name of ['work-calendar-core','board-core'])vm.runInContext(fs.readFileSync(require.resolve('../src/'+name+'.js'),'utf8'),context);
 const B=context.JbpBoard;
 for(let repeat=0;repeat<3;repeat++)for(const [unit,divisor,suffix] of [['hours',1,'ч'],['days',24,'д'],['weeks',168,'нед']]){
  for(const hours of [0,0.0001,0.005,0.01,1/3,24,168,1234567.89,Number.MAX_VALUE]){
   const expected=(hours>0&&hours/divisor<0.005?'< 0,01':(hours/divisor).toLocaleString('ru-RU',{maximumFractionDigits:2}))+' '+suffix;
   assert.equal(B.formatHours(hours,unit),expected);
  }
 }
 for(const hours of [null,undefined,NaN,Infinity,-1])assert.equal(B.formatHours(hours),'—');
 assert.throws(()=>B.formatHours(1,'unknown'));
 assert.equal(context.localeCalls,0,'Per-number locale initialization must not run on the card rendering path');
 assert.equal(constructions,1,'One shared formatter for every supported duration unit');
});
