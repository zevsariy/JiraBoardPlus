const {chromium}=require('playwright');
const assert=require('node:assert/strict'),path=require('node:path');
(async()=>{const browser=await chromium.launch({headless:true});try{
 const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',r=>{assert.equal(r.request().resourceType(),'document');return r.fulfill({contentType:'text/html',body:'<meta name="ajs-remote-user" content="alice"><div id="ghx-detail-view"><span id="issuekey-val">D-1</span><h1 id="summary-val">First</h1><div id="comments"></div></div>'});});
 await page.goto('https://jira.example/secure/RapidBoard.jspa?rapidView=7&selectedIssue=D-1');
 await page.evaluate(()=>{
  globalThis.visits=[];globalThis.geometry=0;globalThis.testHidden=false;Object.defineProperty(document,'hidden',{get:()=>testHidden});
  const rects=Element.prototype.getClientRects;Element.prototype.getClientRects=function(){if(this.id==='summary-val')geometry++;return rects.call(this);};
  globalThis.chrome={runtime:{sendMessage:async m=>{if(m.op==='visit')visits.push({key:m.key,title:m.title});return {ok:true,data:{profile:{history:true,restorePosition:false,shortcut:''},recents:[],queue:[],views:[]}};}}};
 });
 for(const name of ['quick-navigation-core','quick-navigation'])await page.addScriptTag({path:path.resolve('src',name+'.js')});
 await page.waitForFunction(()=>visits.length===1);
 const noise=await page.evaluate(async()=>{geometry=0;for(let i=0;i<25;i++){document.getElementById('comments').textContent='Comment activity '+i;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));}return {geometry,visits:visits.length};});
 console.log('Detail comment updates:',noise);assert.equal(noise.geometry,0,'Unchanged issue identity must not read summary geometry on comment activity');assert.equal(noise.visits,1);
 await page.evaluate(()=>document.getElementById('summary-val').firstChild.data='Edited');await page.waitForFunction(()=>visits.at(-1)?.title==='Edited');
 await page.evaluate(()=>document.getElementById('summary-val').outerHTML='<h1 id="summary-val">Replaced</h1>');await page.waitForFunction(()=>visits.at(-1)?.title==='Replaced');
 await page.evaluate(()=>{history.pushState({},'','?rapidView=7&selectedIssue=D-2');document.getElementById('ghx-detail-view').innerHTML='<span id="key-val">D-2</span><h1 id="summary-val">Next</h1><div id="comments"></div>';});await page.waitForFunction(()=>visits.at(-1)?.key==='D-2');
 const hidden=await page.evaluate(async()=>{testHidden=true;document.dispatchEvent(new Event('visibilitychange'));geometry=0;for(let i=0;i<5;i++){document.getElementById('summary-val').textContent='Hidden '+i;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));}return {geometry,visits:visits.length};});
 assert.equal(hidden.geometry,0,'Hidden tab must defer history visibility reads');
 await page.evaluate(()=>{testHidden=false;document.dispatchEvent(new Event('visibilitychange'));});await page.waitForFunction(()=>visits.at(-1)?.title==='Hidden 4');
 assert.equal(await page.evaluate(()=>visits.length),hidden.visits+1,'Resume records only the latest visible title');
 assert.deepEqual(errors,[]);console.log('Quick navigation: detail noise, text edits, summary/panel replacement and hidden resume passed; no data requests.');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
