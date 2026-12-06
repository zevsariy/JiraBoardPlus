const {chromium}=require('playwright'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch({headless:true});try{
 const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',r=>{assert.equal(r.request().resourceType(),'document');return r.fulfill({contentType:'text/html',body:'<meta name="ajs-remote-user" content="fixture"><div id="ghx-pool">'+Array.from({length:3000},(_,i)=>'<div class="ghx-issue" data-issue-key="D-'+(i+1)+'"><span class="ghx-summary">Task '+i+'</span></div>').join('')+'</div>'});});
 await page.goto('https://jira.example/secure/RapidBoard.jspa?rapidView=7&view=work');
 await page.evaluate(()=>{globalThis.chrome={runtime:{onMessage:{addListener(){}},sendMessage:async m=>({ok:true,data:m.type==='boardPrefsGet'?{visuals:true}:{version:1,revision:0,views:[],active:'',context:{enabled:false,fields:['status']}}})}};globalThis.reads=0;globalThis.geometryReads=0;globalThis.firstGeometryReads=null;globalThis.finalWarmGeometry=null;const rects=Element.prototype.getClientRects;Element.prototype.getClientRects=function(){if(this.matches('.ghx-issue'))geometryReads++;return rects.call(this);};globalThis.firstYield=null;const q=Element.prototype.querySelectorAll;Element.prototype.querySelectorAll=function(s){if(this.matches('.ghx-issue')&&s.includes('.ghx-summary')){reads++;if(this.dataset.issueKey==='D-3000')setTimeout(()=>{finalWarmGeometry=geometryReads;},0);if(reads===1)setTimeout(()=>{firstYield=reads;firstGeometryReads=geometryReads;if(globalThis.interruptWarmup)interruptWarmup();else document.querySelector('.ghx-summary').textContent='Changed during initialization';},0);}return q.call(this,s);};});
 for(const f of ['work-calendar-core','board-core','board-workspace-core','compact-board','board-workspace']){
  if(f==='board-workspace')await page.evaluate(()=>{globalThis.filterChecks=0;const matches=JbpBoardWorkspaceCore.matches;JbpBoardWorkspaceCore.matches=(...args)=>{filterChecks++;return matches(...args);};});
  await page.addScriptTag({path:path.resolve('src',f+'.js')});
 }
 await page.waitForFunction(()=>JbpBoardWorkspace.navigationData().length===3000&&JbpBoardWorkspace.navigationData()[0].title==='Changed during initialization');
 assert.equal(await page.evaluate(()=>finalWarmGeometry),0,'Final metadata batch must yield before applying geometry and filters');
 assert.equal(await page.evaluate(()=>firstGeometryReads),0,'Metadata warmup must not force live card geometry before it is used');
 assert.equal(await page.evaluate(()=>filterChecks),0,'Empty personal filters need no per-card matching');
 const first=await page.evaluate(()=>firstYield);console.log('Cards read before first pending task:',first);assert.ok(first<3000,'Large initial scan must yield before reading every card');
 // Pause initialization when the tab becomes hidden, then resume from current DOM.
 await page.evaluate(()=>{
  globalThis.testHidden=false;Object.defineProperty(document,'hidden',{get:()=>testHidden});
  reads=0;firstYield=null;globalThis.interruptWarmup=()=>{testHidden=true;document.dispatchEvent(new Event('visibilitychange'));};
  document.getElementById('ghx-pool').innerHTML=Array.from({length:3000},(_,i)=>'<div class="ghx-issue" data-issue-key="H-'+(i+1)+'"><span class="ghx-summary">Hidden '+i+'</span></div>').join('');
 });
 await page.waitForFunction(()=>firstYield!==null);const paused=await page.evaluate(()=>reads);await page.waitForTimeout(120);assert.equal(await page.evaluate(()=>reads),paused,'Hidden tab must stop metadata preparation');
 await page.evaluate(()=>{testHidden=false;interruptWarmup=null;document.dispatchEvent(new Event('visibilitychange'));});
 await page.waitForFunction(()=>JbpBoardWorkspace.navigationData().length===3000&&JbpBoardWorkspace.navigationData()[0].key==='H-1');
 // Native pointer drag freezes preparation/geometry until release.
 await page.evaluate(()=>{
  reads=0;firstYield=null;interruptWarmup=()=>document.querySelector('.ghx-issue').dispatchEvent(new MouseEvent('mousedown',{bubbles:true}));
  document.getElementById('ghx-pool').innerHTML=Array.from({length:3000},(_,i)=>'<div class="ghx-issue" data-issue-key="DRAG-'+(i+1)+'"><span class="ghx-summary">Drag '+i+'</span></div>').join('');
 });
 await page.waitForFunction(()=>firstYield!==null);const held=await page.evaluate(()=>reads);await page.waitForTimeout(120);assert.equal(await page.evaluate(()=>reads),held,'Native drag must pause preparation');
 await page.evaluate(()=>{interruptWarmup=null;document.dispatchEvent(new MouseEvent('mouseup',{bubbles:true}));});
 await page.waitForFunction(()=>JbpBoardWorkspace.navigationData().length===3000&&JbpBoardWorkspace.navigationData()[0].key==='DRAG-1');
 // A route/pool replacement during preparation must discard the previous board.
 await page.evaluate(()=>{
  reads=0;firstYield=null;interruptWarmup=()=>{
   history.pushState({},'','?rapidView=8&view=work');
   document.getElementById('ghx-pool').outerHTML='<div id="ghx-pool"><div class="ghx-issue" data-issue-key="NEW-1"><span class="ghx-summary">New board</span></div></div>';
   dispatchEvent(new PopStateEvent('popstate'));
  };
  document.getElementById('ghx-pool').innerHTML=Array.from({length:3000},(_,i)=>'<div class="ghx-issue" data-issue-key="OLD-'+(i+1)+'"><span class="ghx-summary">Old '+i+'</span></div>').join('');
 });
 await page.waitForFunction(()=>JbpBoardWorkspace.navigationData().length===1&&JbpBoardWorkspace.navigationData()[0].key==='NEW-1');
 await page.waitForTimeout(120);assert.deepEqual(await page.evaluate(()=>JbpBoardWorkspace.navigationData()),[{key:'NEW-1',title:'New board'}]);
 assert.deepEqual(errors,[]);console.log('Large board initialization yields and retains concurrent card edits without network calls.');
 }finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
