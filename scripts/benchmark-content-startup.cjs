const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
process.chdir(path.resolve(__dirname,'..'));
const background=fs.readFileSync('src/background.js','utf8');
const board=JSON.parse(background.match(/const CONTENT_FILES = (\[[^;]+\]);/)[1]);
const composer=['runtime-messages','compact-panel','composer-core','composer-builder','composer','attention-content','quick-navigation-core','quick-navigation','issue-assistant-core','issue-assistant'].map(n=>'src/'+n+'.js');
(async()=>{const browser=await chromium.launch({headless:true});try{
 const results=[];
 for(const count of [100,1000,3000]){
  const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>{assert.equal(r.request().resourceType(),'document');return r.fulfill({contentType:'text/html',body:'<meta name="ajs-remote-user" content="fixture"><header id="header"><div class="aui-header-primary"><ul class="aui-nav"></ul></div></header><main id="noise"></main><div id="ghx-pool">'+Array.from({length:count},(_,i)=>'<div class="ghx-issue" data-issue-key="D-'+(i+1)+'"><span class="ghx-summary">Task '+i+'</span></div>').join('')+'</div>'});});
  await page.goto('https://jira.example/secure/RapidBoard.jspa?rapidView=7&view=work');
  await page.evaluate(()=>{globalThis.calls=[];globalThis.chrome={runtime:{getURL:p=>'https://extension.invalid/'+p,onMessage:{addListener(){}},sendMessage:async m=>{calls.push(m.type);let data={};if(m.type==='boardPrefsGet')data={visuals:true,daily:false,age:false,scope:false,build:false,team:false,nativeRefreshMode:'manual'};if(m.type==='controlRulesGet')data=[];if(m.type==='boardWorkspace')data={version:1,revision:0,views:[],active:'',context:{enabled:false,fields:['status']}};if(m.type==='quickNavigation')data={profile:{history:false,restorePosition:false,shortcut:false},recents:[],queue:[],views:[]};return {ok:true,data};}}};globalThis.longTasks=[];new PerformanceObserver(l=>longTasks.push(...l.getEntries().map(e=>e.duration))).observe({type:'longtask'});});
  const session=await page.context().newCDPSession(page);await session.send('Performance.enable');const metrics=async()=>Object.fromEntries((await session.send('Performance.getMetrics')).metrics.map(m=>[m.name,m.value]));const before=await metrics(),files=[...new Set([...board,...composer,'src/ui-navigation.js','src/jira-shell.js'])];
  const cpuRate=Number(process.env.JBP_CPU_RATE)||1;if(cpuRate>1)await session.send('Emulation.setCPUThrottlingRate',{rate:cpuRate});
  if(process.env.JBP_PROFILE){await session.send('Profiler.enable');await session.send('Profiler.start');}
  const perFile=[];
  for(const file of files){
   const start=await metrics();
   if(process.env.JBP_SPANS&&file==='src/board-workspace.js'){
    await page.evaluate(()=>globalThis.workspaceSpans=[]);
    let source=fs.readFileSync(file,'utf8');
    for(const name of ['mount','drawCards','refresh','updateOptions'])source=source.replace('function '+name+'()',`function ${name}(){const t=performance.now();try{return measured_${name}();}finally{workspaceSpans.push({name:'${name}',ms:performance.now()-t});}}function measured_${name}()`);
    await page.addScriptTag({content:source+'\n//# sourceURL='+file});
   }else await page.addScriptTag({path:path.resolve(file)});
   const end=await metrics();
   perFile.push({file,taskMs:Math.round((end.TaskDuration-start.TaskDuration)*1000)});
  }
  await page.waitForFunction(count=>globalThis.JbpBoardWorkspace?.navigationData().length===count&&document.querySelectorAll('.ghx-issue [data-jbp-attention]').length>0,count);await page.waitForTimeout(300);const after=await metrics();
  let hotspots;
  if(process.env.JBP_PROFILE){const {profile}=await session.send('Profiler.stop');const times=new Map();profile.samples?.forEach((id,i)=>times.set(id,(times.get(id)||0)+(profile.timeDeltas?.[i]||0)));hotspots=profile.nodes.map(n=>({function:n.callFrame.functionName,url:n.callFrame.url,selfMs:Math.round((times.get(n.id)||0)/1000)})).sort((a,b)=>b.selfMs-a.selfMs).slice(0,15);}
  results.push({spans:await page.evaluate(()=>(globalThis.workspaceSpans||[]).filter(s=>s.ms>1)),hotspots,controls:await page.locator('.ghx-issue [data-jbp-attention]').count(),cpuRate,perFile:perFile.sort((a,b)=>b.taskMs-a.taskMs).slice(0,8),cards:count,files:files.length,scriptBytes:files.reduce((n,f)=>n+fs.statSync(f).size,0),startupTaskMs:Math.round((after.TaskDuration-before.TaskDuration)*1000),longTasks:await page.evaluate(()=>longTasks),errors,calls:await page.evaluate(()=>calls)});await page.close();
 }
 console.log(JSON.stringify(results,null,2));fs.mkdirSync('test-output',{recursive:true});fs.writeFileSync('test-output/content-startup-performance.json',JSON.stringify(results,null,2));
 }finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
