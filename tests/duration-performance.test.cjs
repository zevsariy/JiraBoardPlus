const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
test('duration formatting avoids cold locale setup and preserves all supported units',()=>{
 let constructions=0;
 class Formatter extends Intl.NumberFormat{constructor(...args){constructions++;super(...args);}}
 const context={Intl:{NumberFormat:Formatter,DateTimeFormat:Intl.DateTimeFormat}};
 vm.createContext(context);
 vm.runInContext(`globalThis.localeCalls=0;const original=Number.prototype.toLocaleString;Number.prototype.toLocaleString=function(...args){localeCalls++;return original.apply(this,args);};`,context);
 for(const name of ['work-calendar-core','board-core'])vm.runInContext(fs.readFileSync(require.resolve('../src/'+name+'.js'),'utf8'),context);
 const B=context.JbpBoard;
 for(let repeat=0;repeat<3;repeat++)for(const [unit,divisor,suffix] of [['hours',1,'ч'],['days',24,'д'],['weeks',168,'нед']]){
  for(const hours of [-0,0,Number.MIN_VALUE,0.0001,0.004999999999,0.005,0.005000000001,0.01,1.005,2.675,9.995,999.995,1/3,24,168,1234567.89,1e21,Number.MAX_VALUE]){
   const expected=(hours>0&&hours/divisor<0.005?'< 0,01':(hours/divisor).toLocaleString('ru-RU',{maximumFractionDigits:2}))+' '+suffix;
   assert.equal(B.formatHours(hours,unit),expected);
  }
 }
 for(const hours of [null,undefined,NaN,Infinity,-1])assert.equal(B.formatHours(hours),'—');
 assert.throws(()=>B.formatHours(1,'unknown'));
 assert.equal(context.localeCalls,0,'Per-number locale initialization must not run on the card rendering path');
 assert.equal(constructions,0,'Rendering durations must not initialize the locale engine');
});

// Deterministic differential oracle: decimal boundaries and finite IEEE-754 values.
test('duration notation agrees with Intl across rounding boundaries and finite double range',()=>{
 const context=vm.createContext({});for(const name of ['work-calendar-core','board-core'])vm.runInContext(fs.readFileSync(require.resolve('../src/'+name+'.js'),'utf8'),context);
 const reference=new Intl.NumberFormat('ru-RU',{maximumFractionDigits:2}),values=[];
 for(let i=0;i<10000;i++)values.push(i/1000);
 let seed=123456789;const next=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed;};
 const bytes=new ArrayBuffer(8),view=new DataView(bytes);
 for(let i=0;i<10000;i++){view.setUint32(0,next()&0x7fffffff);view.setUint32(4,next());const v=view.getFloat64(0);if(Number.isFinite(v))values.push(v);}
 for(const [unit,divisor,suffix]of [['hours',1,'ч'],['days',24,'д'],['weeks',168,'нед']])for(const hours of values){const value=hours/divisor,expected=(hours>0&&value<0.005?'< 0,01':reference.format(value))+' '+suffix;assert.equal(context.JbpBoard.formatHours(hours,unit),expected,`${hours} ${unit}`);}
});
