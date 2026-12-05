const {chromium}=require('playwright'),path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
process.chdir(path.resolve(__dirname,'..'));
(async()=>{const browser=await chromium.launch({headless:true});try{
 const results=[];
 const ref=process.argv[2]||'v0.54.18', {execFileSync}=require('node:child_process');
 for(const mode of ['none',ref,'working']){
 for(const count of [100,1000,3000]){
  const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.route('**/*',r=>{assert.equal(r.request().resourceType(),'document','No data requests allowed in this benchmark');return r.fulfill({contentType:'text/html',body:'<meta name="ajs-remote-user" content="fixture"><header id="header"><div class="aui-header-primary"></div></header><main id="noise"></main><div id="ghx-pool"><div class="ghx-column" data-id="1"><div class="ghx-issues">'+Array.from({length:count},(_,i)=>'<div class="ghx-issue" data-issue-key="D-'+(i+1)+'"><span class="ghx-summary">Task '+i+'</span></div>').join('')+'</div></div></div>'});});
  await page.goto('https://jira.example/secure/RapidBoard.jspa?rapidView=7&view=work');
  await page.evaluate(()=>{globalThis.chrome={runtime:{onMessage:{addListener(){}},sendMessage:async m=>({ok:true,data:m.type==='boardPrefsGet'?{visuals:true}:{version:1,revision:0,views:[],active:'',context:{enabled:false,fields:['status']}}})}};globalThis.longTasks=[];new PerformanceObserver(list=>longTasks.push(...list.getEntries().map(e=>e.duration))).observe({type:'longtask'});});
  const session=await page.context().newCDPSession(page);await session.send('Performance.enable');
  const metrics=async()=>Object.fromEntries((await session.send('Performance.getMetrics')).metrics.map(m=>[m.name,m.value]));
  const before=await metrics();
  if(mode!=='none')for(const f of ['compact-panel','work-calendar-core','board-core','board-workspace-core','compact-board','board-workspace'])await page.addScriptTag({content:mode==='working'?fs.readFileSync(path.resolve('src',f+'.js'),'utf8'):execFileSync('git',['show',`${ref}:src/${f}.js`],{encoding:'utf8'})});
  if(mode!=='none')await page.waitForFunction(count=>document.querySelector('[data-jbp-workspace]')?.shadowRoot.querySelector('.count')?.textContent.includes('из '+count),count);
  await page.waitForTimeout(300);const loaded=await metrics();
  await page.evaluate(async()=>{for(let i=0;i<20;i++){document.querySelector('.ghx-summary').textContent='Updated '+i;await new Promise(r=>setTimeout(r,100));}});
  await page.waitForTimeout(200);const changed=await metrics();
  const ms=(a,b,key)=>Math.round((b[key]-a[key])*1000);
  assert.deepEqual(errors,[]);
  if(mode!=='none')assert.equal(await page.evaluate(()=>JbpBoardWorkspace.navigationData().find(r=>r.key==='D-1')?.title),'Updated 19');
  results.push({mode,cards:count,startupTaskMs:ms(before,loaded,'TaskDuration'),startupLayoutMs:ms(before,loaded,'LayoutDuration'),updatesTaskMs:ms(loaded,changed,'TaskDuration'),updatesLayoutMs:ms(loaded,changed,'LayoutDuration'),longTasks:await page.evaluate(()=>longTasks)});await page.close();
 }
 }
 fs.mkdirSync('test-output',{recursive:true});fs.writeFileSync('test-output/workspace-performance.json',JSON.stringify(results,null,2));console.log(JSON.stringify(results,null,2));
 }finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
