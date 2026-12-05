// Offline CPU probe: seed the existing cache, never fetch Jira data.
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
process.chdir(path.resolve(__dirname,'..'));
(async()=>{
 const browser=await chromium.launch({channel:process.env.JBP_TEST_CHANNEL||'chromium',headless:true});
 try{
  for(const count of [100,300]){
   const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.route('**/*',r=>{assert.equal(r.request().resourceType(),'document');return r.fulfill({contentType:'text/html',body:'<div id="ghx-pool"></div>'});});
   await page.goto('https://jira.example/secure/RapidBoard.jspa?rapidView=1');
   const session=await page.context().newCDPSession(page);
   await session.send('Emulation.setCPUThrottlingRate',{rate:Number(process.env.JBP_CPU_RATE||1)});
   await page.evaluate(n=>{
    globalThis.chrome={runtime:{sendMessage:async()=>({ok:false}),onMessage:{addListener(){}}}};
    globalThis.fetch=()=>{throw Error('Unexpected data request');};
    document.querySelector('#ghx-pool').innerHTML=Array.from({length:n},(_,i)=>`<div class="ghx-issue" data-issue-key="D-${i+1}">Task ${i+1}</div>`).join('');
   },count);
   for(const name of ['work-calendar-core','board-core','control-core'])await page.addScriptTag({path:`src/${name}.js`});
   let source=fs.readFileSync('src/active-board.js','utf8').replace(/\r\n/g,'\n');
   if(process.env.JBP_PROFILE){
    source=source.replaceAll('new Date(data.at).toLocaleString()', `(globalThis.richStamp??=(at=>{const start=performance.now();try{return new Date(at).toLocaleString();}finally{const ms=performance.now()-start;globalThis.richDate??={maxMs:0,totalMs:0};richDate.maxMs=Math.max(richDate.maxMs,ms);richDate.totalMs+=ms;}}))(data.at)`);
    source=source.replace('const renderCard=card=>{', 'const renderCard=card=>{let segmentStart=performance.now();const mark=name=>{const ms=performance.now()-segmentStart;globalThis.richSegments??={};const row=richSegments[name]??={maxMs:0,totalMs:0};row.maxMs=Math.max(row.maxMs,ms);row.totalMs+=ms;segmentStart=performance.now();};');
    for(const [needle,name] of [['      const signals=risks.get(key)', 'age'],['      const old=card.querySelector', 'tags'],["      const host=document.createElement('div');host.dataset.jbpCard",'signature'],['      for(const tag of tags){','host'],['      card.append(host);','buttons']])source=source.replace(needle,`      mark('${name}');\n`+needle);
   }
   const marker='  new MutationObserver';assert.ok(source.includes(marker));
   source=source.replace('const step=()=>{', 'const step=()=>{globalThis.richSlices??=[];const sliceStart=performance.now();try{');
   // Record actual callback CPU, excluding timer waits and browser idle periods.
   if(source.includes('const sliceStart=performance.now()'))source=source.replace('    };\n    job.step=step;queueDraw(step);', '    }finally{richSlices.push(performance.now()-sliceStart);}};\n    job.step=step;queueDraw(step);');
   source=source.replace(marker,`globalThis.richProbe=async()=>{
    prefs=B.validate({visuals:true,daily:true,age:true,source:'jira',scope:false,summary:false,nativeRefreshMode:'manual',nativeRefreshPauseHidden:false});
    current='1';const at=Date.now(),config=fetchKey(prefs);
    rows=new Map(Array.from(document.querySelectorAll('.ghx-issue'),card=>{const key=card.dataset.issueKey;return [key,{at,config,controlIssue:{key,fields:{created:'2026-01-01T00:00:00Z',updated:'2026-01-01T00:00:00Z',duedate:'2020-01-01',status:{id:'1',name:'Doing'},issuetype:{name:'Task'},assignee:null,issuelinks:[]},changelog:{startAt:0,total:20,histories:Array.from({length:20},(_,j)=>({created:new Date(Date.UTC(2026,0,j+2)).toISOString(),items:[{field:'status',from:j%2?'2':'1',to:j%2?'1':'2',fromString:j%2?'Test':'Doing',toString:j%2?'Doing':'Test'}]}))}}}];}));
    const pool=cardPool(),original=JbpWorkCalendar.fromPrefs;let calls=0;
    JbpWorkCalendar.fromPrefs=(...args)=>{calls++;return original(...args);};
    const settle=async()=>{const deadline=performance.now()+10000;while(typeof drawJob!=='undefined'&&drawJob){if(performance.now()>deadline)throw Error('Rendering did not settle');await new Promise(r=>setTimeout(r,0));}};
    const run=async()=>{calls=0;globalThis.richSlices=[];let firstYield;const pending=new Promise(resolve=>setTimeout(()=>{firstYield=pool.querySelectorAll('[data-jbp-card]').length;resolve();},0));const start=performance.now();draw(pool);await pending;await settle();return {ms:performance.now()-start,calendarValidations:calls,firstYield,maxSliceMs:Math.max(0,...richSlices)};};
    const cold=await run(),warm=[];for(let i=0;i<5;i++)warm.push(await run());JbpWorkCalendar.fromPrefs=original;
    const first=pool.querySelector('[data-jbp-card]'),previous=first.shadowRoot.querySelector('.age').textContent;
    prefs={...prefs,timeMode:'total'};draw(pool);await settle();
    const entry=rows.get('D-1'),expected=B.formatHours(B.jiraTimes(entry.controlIssue,'total',entry.at,prefs).find(v=>v.current).hours,prefs.timeUnit);
    const actual=pool.querySelector('[data-jbp-card]').shadowRoot.querySelector('.age').textContent;
    if(actual!==expected||actual===previous)throw Error('Time mode change reused stale duration');
    prefs={...prefs,timeMode:'last'};draw(pool);await settle();
    if(pool.querySelector('[data-jbp-card]').shadowRoot.querySelector('.age').textContent!==previous)throw Error('Last visit duration was not restored');
    if(globalThis.checkCancellation){
     let dragReads=0,held=false;const dragDaily=B.daily;
     B.daily=(...args)=>{if(++dragReads===1)queueMicrotask(()=>{held=true;pool.querySelector('.ghx-issue').dispatchEvent(new MouseEvent('mousedown',{bubbles:true}));});return dragDaily(...args);};
     draw(pool);while(!held)await new Promise(r=>setTimeout(r,0));const before=dragReads;
     await new Promise(r=>setTimeout(r,30));const after=dragReads;document.dispatchEvent(new MouseEvent('mouseup',{bubbles:true}));await settle();B.daily=dragDaily;
     if(before>=rows.size||after!==before)throw Error('Rendering changed card geometry while a native drag was held');
     let visits=new Set();const originalDaily=B.daily;
     B.daily=(issue,...args)=>{visits.add(issue.key);return originalDaily(issue,...args);};
     const repeating=setInterval(()=>draw(pool),2);draw(pool);
     const busyDeadline=performance.now()+3000;while(visits.size<rows.size&&performance.now()<busyDeadline)await new Promise(resolve=>setTimeout(resolve,10));const visitedWhileBusy=visits.size;clearInterval(repeating);await settle();B.daily=originalDaily;
     if(visitedWhileBusy!==rows.size)throw Error('Repeated redraw requests starved later cards');
     let hidden=false;Object.defineProperty(document,'hidden',{configurable:true,get:()=>hidden});
     const saved=prefs,href=location.href,parent=pool.parentNode,daily=B.daily;
     for(const kind of ['hidden','prefs','route','pool']){
      let reads=0;
      B.daily=(...args)=>{if(++reads===1)setTimeout(()=>{if(kind==='hidden')hidden=true;if(kind==='prefs')prefs={...prefs,visuals:false};if(kind==='route')history.pushState({},'','?rapidView=99');if(kind==='pool')pool.remove();},0);return daily(...args);};
      draw(pool);await settle();B.daily=daily;
      if(reads===0||reads>=rows.size)throw Error('Pending render was not cancelled: '+kind+' '+reads);
      hidden=false;prefs=saved;history.replaceState({},'',href);if(!pool.isConnected)parent.append(pool);
      draw(pool);await settle();
     }
    }
    return {cold,warm,tags:pool.querySelectorAll('[data-jbp-card]').length,text:pool.querySelector('[data-jbp-card]').shadowRoot.textContent};
   };\n`+marker);
   await page.addScriptTag({content:source});
   if(process.env.JBP_PROFILE)await page.evaluate(()=>{
    globalThis.richCalls={};
    for(const [object,method] of [[JbpBoard,'jiraTimes'],[JbpBoard,'daily'],[JbpWorkCalendar,'fromPrefs'],[JbpWorkCalendar,'describe'],[Date.prototype,'toLocaleString'],[Element.prototype,'attachShadow'],[Element.prototype,'append']]){
     const original=object[method];object[method]=function(...args){const start=performance.now();try{return original.apply(this,args);}finally{const ms=performance.now()-start,row=richCalls[method]??={totalMs:0,maxMs:0,count:0};row.totalMs+=ms;row.maxMs=Math.max(row.maxMs,ms);row.count++;}};
    }
   });
   if(process.env.JBP_PROFILE){await session.send('Profiler.enable');await session.send('Profiler.start');}
   await page.evaluate(enabled=>globalThis.checkCancellation=enabled,!!process.env.JBP_RICH_REGRESSION);
   assert.deepEqual(errors,[]);const result=await page.evaluate(()=>richProbe());
   if(process.env.JBP_PROFILE){
    console.log(JSON.stringify({count,calls:await page.evaluate(()=>richCalls),segments:await page.evaluate(()=>richSegments),date:await page.evaluate(()=>globalThis.richDate)}));
    const {profile}=await session.send('Profiler.stop'),byId=new Map(profile.nodes.map(n=>[n.id,n.callFrame])),totals=new Map();
    (profile.samples||[]).forEach((id,i)=>{const f=byId.get(id),key=f.functionName||'(anonymous)';totals.set(key,(totals.get(key)||0)+(profile.timeDeltas[i]||0));});
    console.log(JSON.stringify({count,renderLines:profile.nodes.filter(n=>n.callFrame.functionName==='renderCard').map(n=>n.positionTicks),profileSelfMs:[...totals].sort((a,b)=>b[1]-a[1]).slice(0,15).map(([name,us])=>({name,ms:us/1000}))}));
   }
   assert.equal(result.tags,count);assert.match(result.text,/ПРОСРОЧЕНА|Просрочена|Просрочено/i);assert.deepEqual(errors,[]);
   if(process.env.JBP_RICH_REGRESSION)assert.ok(result.cold.firstYield<count,'Cold rendering must yield before every card is decorated');
   if(process.env.JBP_RICH_REGRESSION)assert.ok(result.warm.every(r=>r.calendarValidations<=count+1),'Shared calendar must be prepared once per draw');
   assert.doesNotMatch(result.text,/\u0412\u0440\u0435\u043c\u044f: \?/);delete result.text;console.log(JSON.stringify({count,cpuRate:Number(process.env.JBP_CPU_RATE||1),...result}));
   await page.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
