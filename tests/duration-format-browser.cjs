const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
(async()=>{const browser=await chromium.launch();try{
 const page=await browser.newPage();await page.route('**/*',r=>{assert.equal(r.request().resourceType(),'document');return r.fulfill({contentType:'text/html',body:'<main>Duration fixture</main>'});});await page.goto('https://jira.example/secure/RapidBoard.jspa');
 await page.evaluate(()=>{globalThis.localeInitializations=0;globalThis.ReferenceFormatter=Intl.NumberFormat;Intl.NumberFormat=class extends ReferenceFormatter{constructor(...args){localeInitializations++;super(...args);}};});
 for(const name of ['work-calendar-core','board-core'])await page.addScriptTag({path:path.resolve('src',name+'.js')});
 const result=await page.evaluate(()=>{
  const oracle=new ReferenceFormatter('ru-RU',{maximumFractionDigits:2});let seed=123456789,checks=0;const next=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed;};
  const values=[-0,0,Number.MIN_VALUE,Number.MAX_VALUE,0.005,1.005,2.675,999.995,1e21],view=new DataView(new ArrayBuffer(8));
  for(let i=0;i<2000;i++){values.push(i/1000);view.setUint32(0,next()&0x7fffffff);view.setUint32(4,next());const v=view.getFloat64(0);if(Number.isFinite(v))values.push(v);}
  for(const [unit,divisor,suffix]of [['hours',1,'ч'],['days',24,'д'],['weeks',168,'нед']])for(const hours of values){const value=hours/divisor,expected=(hours>0&&value<0.005?'< 0,01':oracle.format(value))+' '+suffix,actual=JbpBoard.formatHours(hours,unit);if(actual!==expected)throw Error(JSON.stringify({hours,unit,actual,expected}));checks++;}
  return {checks,localeInitializations};
 });assert.equal(result.localeInitializations,0);console.log('Chromium duration parity:',result.checks,'cases, no locale initialization or data requests.');
 }finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
