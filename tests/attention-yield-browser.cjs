const {chromium}=require('playwright'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch({headless:true});try{
 const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.route('**/*',r=>{assert.equal(r.request().resourceType(),'document');return r.fulfill({contentType:'text/html',body:'<style>.ghx-issue{height:64px}</style><meta name="ajs-remote-user" content="fixture"><div id="ghx-pool">'+Array.from({length:3000},(_,i)=>'<div class="ghx-issue" data-issue-key="D-'+(i+1)+'"><span class="ghx-summary">Task '+i+'</span></div>').join('')+'</div>'});});
 await page.goto('https://jira.example/secure/RapidBoard.jspa');
 await page.evaluate(()=>{globalThis.calls=[];globalThis.chrome={runtime:{sendMessage:async m=>{calls.push(m);return {ok:true,data:{}};}}};globalThis.firstYield=null;const append=Element.prototype.append;Element.prototype.append=function(...nodes){const result=append.apply(this,nodes);if(this.matches('.ghx-issue')&&globalThis.firstYield===null){firstYield=-1;setTimeout(()=>firstYield=document.querySelectorAll('.ghx-issue [data-jbp-attention]').length,0);}return result;};});
 await page.evaluate(()=>{globalThis.observedCards=new Set();globalThis.watchCount=0;globalThis.firstWatchYield=null;const Base=IntersectionObserver;globalThis.IntersectionObserver=class extends Base{observe(n){watchCount++;if(watchCount===1)setTimeout(()=>{firstWatchYield=watchCount;globalThis.watchInterrupt?.();},0);observedCards.add(n);super.observe(n);}unobserve(n){observedCards.delete(n);super.unobserve(n);}disconnect(){observedCards.clear();super.disconnect();}};});
 await page.addScriptTag({path:path.resolve('src/attention-content.js')});
 await page.getByRole('button',{name:'В очередь D-1',exact:true}).waitFor();
 await page.waitForTimeout(100);
 assert.ok(await page.evaluate(()=>firstWatchYield>0&&firstWatchYield<3000),'Observer registration must yield before watching all 3000 cards');
 assert.ok(await page.locator('.ghx-issue [data-jbp-attention]').count()<100,'Offscreen cards must not create thousands of controls');
 await page.locator('[data-issue-key="D-3000"]').scrollIntoViewIfNeeded();
 await page.getByRole('button',{name:'В очередь D-3000',exact:true}).waitFor();
 assert.equal(await page.evaluate(()=>calls.length),0,'Viewport rendering must not send messages');
 await page.getByRole('button',{name:'В очередь D-3000',exact:true}).click();
 assert.equal(await page.evaluate(()=>calls.filter(m=>m.op==='pin'&&m.key==='D-3000').length),1);

 // Keyboard entry creates the action even before IntersectionObserver delivers.
 await page.evaluate(()=>{const card=document.querySelector('[data-issue-key="D-1500"]');card.tabIndex=0;card.focus({preventScroll:true});});
 await page.getByRole('button',{name:'В очередь D-1500',exact:true}).waitFor({state:'attached'});
 const count=await page.evaluate(()=>firstYield);console.log('Queue controls before pending task:',count);assert.ok(count>=0&&count<3000,'Queue controls must not block until all 3000 are mounted');
 // Pause registration during native drag, then stop a queued batch when hidden.
 await page.evaluate(()=>{globalThis.testHidden=false;Object.defineProperty(document,'hidden',{get:()=>testHidden});document.querySelector('.ghx-issue').dispatchEvent(new MouseEvent('mousedown',{bubbles:true}));watchCount=0;document.getElementById('ghx-pool').innerHTML=Array.from({length:3000},(_,i)=>'<div class="ghx-issue" data-issue-key="H-'+i+'">Hidden</div>').join('');});
 await page.waitForTimeout(120);assert.equal(await page.evaluate(()=>watchCount),0,'Drag must pause registration as well as button creation');
 await page.evaluate(()=>{firstWatchYield=null;watchInterrupt=()=>{testHidden=true;document.dispatchEvent(new Event('visibilitychange'));};document.dispatchEvent(new MouseEvent('mouseup',{bubbles:true}));});
 await page.waitForFunction(()=>testHidden);const paused=await page.evaluate(()=>watchCount);await page.waitForTimeout(120);assert.equal(await page.evaluate(()=>watchCount),paused,'Hidden tab must stop registration batches');
 // Removing a pool also removes not-yet-observed queue entries; none may reappear on resume.
 await page.evaluate(()=>document.getElementById('ghx-pool').replaceChildren());await page.waitForFunction(()=>observedCards.size===0);
 await page.evaluate(()=>{watchInterrupt=null;testHidden=false;document.dispatchEvent(new Event('visibilitychange'));});await page.waitForTimeout(120);assert.equal(await page.evaluate(()=>watchCount),paused,'Removed queued cards must not be registered later');
 await page.evaluate(()=>document.getElementById('ghx-pool').replaceChildren());
 await page.waitForFunction(()=>observedCards.size===0);
 await page.evaluate(()=>{document.querySelector('meta[name="ajs-remote-user"]').content='other';dispatchEvent(new Event('focus'));});
 await page.locator('[data-jbp-attention-bar]').waitFor({state:'detached'});assert.deepEqual(errors,[]);
 }finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
