// Warm formatting cost only; cold whole-extension costs are measured separately.
const {chromium}=require('playwright'),path=require('node:path');
(async()=>{const browser=await chromium.launch();try{const page=await browser.newPage();for(const name of ['work-calendar-core','board-core'])await page.addScriptTag({path:path.resolve('src',name+'.js')});console.log(await page.evaluate(()=>{
 const formatter=new Intl.NumberFormat('ru-RU',{maximumFractionDigits:2}),values=Array.from({length:300},(_,i)=>(i+1)*29.173/7),times={intl:[],decimal:[]};let checksum=0;
 const methods={intl:v=>formatter.format(v)+' ч',decimal:v=>JbpBoard.formatHours(v)};
 for(const v of values)if(methods.intl(v)!==methods.decimal(v))throw Error('Different duration');
 for(let round=0;round<22;round++)for(const name of (round%2?Object.keys(methods).reverse():Object.keys(methods))){const start=performance.now();for(let repeat=0;repeat<10;repeat++)for(const v of values)checksum+=methods[name](v).length;const ms=(performance.now()-start)/10;if(round>1)times[name].push(ms);}
 return {cards:values.length,medianMs:Object.fromEntries(Object.entries(times).map(([name,v])=>[name,v.sort((a,b)=>a-b)[10]])),checksum};
}));}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
