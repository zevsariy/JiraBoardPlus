const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
process.chdir(path.resolve(__dirname,'..'));
(async()=>{
 const extension=fs.mkdtempSync(path.join(os.tmpdir(),'jbp-perf-extension-')),profile=fs.mkdtempSync(path.join(os.tmpdir(),'jbp-perf-profile-'));
 const remove=p=>{const resolved=fs.realpathSync(p);assert.equal(path.dirname(resolved).toLowerCase(),fs.realpathSync(os.tmpdir()).toLowerCase());assert.match(path.basename(resolved),/^jbp-perf-(extension|profile)-/);fs.rmSync(resolved,{recursive:true,force:true,maxRetries:5,retryDelay:200});};
 let context;
 try{
  for(const name of ['src','icons'])fs.cpSync(name,path.join(extension,name),{recursive:true});
  for(const name of fs.readdirSync('.').filter(n=>n.endsWith('.html')))fs.copyFileSync(name,path.join(extension,name));
  const ref=process.argv[2];
  if(ref){
   const {execFileSync}=require('node:child_process'),archive=path.join(profile,'source.zip');
   execFileSync('git',['archive','--format=zip','--output='+archive,ref,'src','icons','manifest.json',...fs.readdirSync('.').filter(n=>n.endsWith('.html'))]);
   execFileSync('python',['-c','import sys,zipfile; zipfile.ZipFile(sys.argv[1]).extractall(sys.argv[2])',archive,extension]);
  }
  const rich=!!process.env.JBP_RICH;
  const boardPrefs={visuals:true,daily:rich,age:rich,source:rich?'jira':'timepiece',summary:!rich,scope:false,build:false,team:false,nativeRefreshMode:'manual',nativeRefreshPauseHidden:false};
  if(rich){
   const file=path.join(extension,'src','active-board.js'),source=fs.readFileSync(file,'utf8'),marker='  new MutationObserver';assert.ok(source.includes(marker));
   const history=Array.from({length:20},(_,j)=>({created:new Date(Date.UTC(2026,0,j+2)).toISOString(),items:[{field:'status',from:j%2?'2':'1',to:j%2?'1':'2',fromString:j%2?'Test':'Doing',toString:j%2?'Doing':'Test'}]}));
   const seed=`const fixtureHistory=${JSON.stringify(history)};prefs=B.validate(${JSON.stringify(boardPrefs)});current='7';const fixtureAt=Date.now(),fixtureConfig=fetchKey(prefs);
    rows=new Map(Array.from(document.querySelectorAll('.ghx-issue'),card=>{const key=card.dataset.issueKey;return [key,{at:fixtureAt,config:fixtureConfig,controlIssue:{key,fields:{created:'2026-01-01T00:00:00Z',updated:'2026-01-01T00:00:00Z',duedate:'2020-01-01',status:{id:'1',name:'Doing'},issuetype:{name:'Task'},assignee:null,issuelinks:[]},changelog:{startAt:0,total:20,histories:fixtureHistory}}}];}));`;
   const measuredSeed='const fixtureSeedStart=performance.now();'+seed+'document.documentElement.dataset.jbpFixtureSeedMs=String(performance.now()-fixtureSeedStart);';
   fs.writeFileSync(file,source.replace(marker,measuredSeed+'\n'+marker));
  }
  const manifest=JSON.parse(fs.readFileSync(ref?path.join(extension,'manifest.json'):'manifest.json','utf8'));manifest.host_permissions=['https://jira.example/*'];fs.writeFileSync(path.join(extension,'manifest.json'),JSON.stringify(manifest));
  context=await chromium.launchPersistentContext(profile,{channel:'chromium',headless:true,args:[`--disable-extensions-except=${extension}`,`--load-extension=${extension}`],ignoreDefaultArgs:['--disable-extensions']});
  const worker=context.serviceWorkers()[0]||await context.waitForEvent('serviceworker');
  await worker.evaluate(async boardPrefs=>{globalThis.unexpectedFetches=[];globalThis.fetch=async url=>{unexpectedFetches.push(String(url));throw Error('Network disabled for performance fixture');};await chrome.storage.local.set({jbpReportsV1:{baseUrl:'https://jira.example',queries:[],results:{},jobs:{},context:'',noticeError:'',fieldNames:{}},jbpBoardPrefs:boardPrefs});await syncContent();},boardPrefs);
  if(process.env.JBP_LAYOUT)await worker.evaluate(async()=>{const key=JbpNativeDashboard.storageKey('https://jira.example','fixture','7');await chrome.storage.local.set({[key]:{version:3,revision:0,enabled:true,items:Array.from({length:20},(_,i)=>({id:String(i+1),columns:5,width:i%2?3:2,newRow:i%2===0,height:300}))}});});
  const prefsBefore=await worker.evaluate(()=>chrome.storage.local.get('jbpBoardPrefs'));
  const registrations=await worker.evaluate(()=>chrome.scripting.getRegisteredContentScripts());assert.ok(registrations.length>0);
  let cards=100,kind='board';const requests=[];
  await context.route('**/*',r=>{requests.push(r.request().url());assert.equal(new URL(r.request().url()).origin,'https://jira.example');assert.equal(r.request().resourceType(),'document');return r.fulfill({contentType:'text/html',body:'<meta charset="utf-8"><meta name="ajs-remote-user" content="fixture"><header id="header"><div class="aui-header-primary"><ul class="aui-nav"><li>Jira fixture</li></ul></div></header><main id="noise"></main><div id="ghx-pool">'+Array.from({length:cards},(_,i)=>'<div class="ghx-issue" data-issue-key="D-'+(i+1)+'"><span class="ghx-summary">Task '+i+'</span></div>').join('')+'</div>'+ (kind==='issue'?'<div id="issuekey-val">D-1</div><h1 id="summary-val">Fixture issue</h1><div id="description-val">Fixture description</div>':kind==='dashboard'?'<div id="dashboard"><div id="dashboard-content" style="width:1000px;height:3400px;position:relative"><div class="layout"><ul class="column">'+Array.from({length:20},(_,i)=>'<li class="gadget" id="rep-'+(i+1)+'"></li>').join('')+'</ul></div>'+Array.from({length:20},(_,i)=>'<div class="gadget" id="gadget-'+(i+1)+'-renderbox" data-id="'+(i+1)+'" style="position:absolute;width:480px;height:300px;left:'+(i%2*500)+'px;top:'+(Math.floor(i/2)*320)+'px"><div class="dashboard-item-header"><h2 class="dashboard-item-title">Gadget '+i+'</h2></div><div class="gadget-body">Fixture</div></div>').join('')+'</div></div>':'')});});
  const results=[];
  for(const enabled of [false,true]){
   if(!enabled)await worker.evaluate(()=>chrome.scripting.unregisterContentScripts());else await worker.evaluate(()=>syncContent());
   for(const scenario of (rich?[{kind:'board',cards:100},{kind:'board',cards:300}]:[{kind:'board',cards:100},{kind:'board',cards:1000},{kind:'board',cards:3000},{kind:'issue',cards:0},{kind:'dashboard',cards:0},{kind:'other',cards:0}]).filter(s=>!process.env.JBP_SURFACE||s.kind===process.env.JBP_SURFACE).filter(s=>!process.env.JBP_CARDS||s.cards===Number(process.env.JBP_CARDS))){
    ({kind,cards}=scenario);
    const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(()=>{globalThis.fixtureLongTasks=[];new PerformanceObserver(l=>fixtureLongTasks.push(...l.getEntries().map(e=>({at:e.startTime,ms:e.duration})))).observe({type:'longtask',buffered:true});});
    const session=await context.newCDPSession(page);await session.send('Performance.enable');const rate=Number(process.env.JBP_CPU_RATE)||1;if(rate>1)await session.send('Emulation.setCPUThrottlingRate',{rate});
    if(process.env.JBP_PROFILE){await session.send('Profiler.enable');await session.send('Profiler.start');}
    const start=performance.now();await page.goto('https://jira.example'+({board:'/secure/RapidBoard.jspa?rapidView=7&view=work',issue:'/browse/D-1',dashboard:'/secure/Dashboard.jspa?selectPageId=7',other:'/secure/ManageFilters.jspa'}[kind]));
    if(enabled&&kind!=='board')await page.getByRole('button',{name:'JBP',exact:true}).waitFor();
    if(enabled&&kind==='board')await page.waitForFunction(count=>document.querySelector('[data-jbp-workspace]')?.shadowRoot.querySelector('.count')?.textContent.includes('из '+count),cards);
    if(enabled&&kind==='dashboard'&&process.env.JBP_LAYOUT)await page.locator('[data-jbp-native-layout]').waitFor();
    if(enabled&&kind==='issue')await page.locator('[data-jbp-issue-assistant]').waitFor({state:'attached'});
    if(enabled&&rich){await page.waitForFunction(count=>document.querySelectorAll('[data-jbp-card]').length===count,cards);assert.equal(await page.locator('button.age').count(),cards);assert.ok(await page.locator('button.age').evaluateAll(nodes=>nodes.every(node=>!node.textContent.includes('?'))),'Every seeded history must produce a known duration');}
    const readyMs=Math.round(performance.now()-start);await page.waitForTimeout(500);
    const metrics=()=>session.send('Performance.getMetrics').then(r=>Object.fromEntries(r.metrics.map(m=>[m.name,m.value])));
    const loaded=await metrics(),longTasks=await page.evaluate(()=>fixtureLongTasks);
    let startupProfile,longTaskProfiles;
    if(process.env.JBP_PROFILE){
     const {profile:sampled}=await session.send('Profiler.stop'),nodes=new Map(sampled.nodes.map(n=>[n.id,n.callFrame])),totals=new Map();
     (sampled.samples||[]).forEach((id,i)=>{const frame=nodes.get(id),key=(frame.url.split('/').pop()||'browser')+':'+(frame.functionName||'(anonymous)');totals.set(key,(totals.get(key)||0)+(sampled.timeDeltas[i]||0));});
     startupProfile=[...totals].sort((a,b)=>b[1]-a[1]).slice(0,20).map(([name,us])=>({name,ms:us/1000}));
     fs.mkdirSync('test-output',{recursive:true});fs.writeFileSync(path.resolve('test-output',`startup-${enabled?'enabled':'disabled'}-${kind}-${cards}.json`),JSON.stringify({profile:sampled,navigationStart:loaded.NavigationStart,longTasks}));
     let sampledAt=sampled.startTime;
     const points=(sampled.samples||[]).map((id,i)=>{sampledAt+=sampled.timeDeltas[i]||0;return {id,at:sampledAt/1000-loaded.NavigationStart*1000,ms:(sampled.timeDeltas[i]||0)/1000};});
     longTaskProfiles=longTasks.map(task=>{const self=new Map();for(const point of points){const overlap=Math.max(0,Math.min(point.at,task.at+task.ms)-Math.max(point.at-point.ms,task.at));if(!overlap)continue;const frame=nodes.get(point.id),key=(frame.url.split('/').pop()||'browser')+':'+(frame.functionName||'(anonymous)');self.set(key,(self.get(key)||0)+overlap);}return {...task,sampledSelfMs:[...self].sort((a,b)=>b[1]-a[1]).slice(0,10).map(([name,ms])=>({name,ms}))};});
    }
    await page.waitForTimeout(2000);const idle=await metrics();
    await page.evaluate(async()=>{for(let i=0;i<20;i++){const node=document.createElement('span');node.textContent=String(i);document.getElementById('noise').replaceChildren(node);await new Promise(r=>setTimeout(r,50));}});
    await page.waitForTimeout(200);const noise=await metrics();
    const paint=await page.evaluate(()=>({fcp:performance.getEntriesByName('first-contentful-paint')[0]?.startTime,dcl:performance.getEntriesByType('navigation')[0]?.domContentLoadedEventEnd}));
    let navigationMemory;
    if(process.env.JBP_MEMORY&&kind==='board'){
     navigationMemory=[];
     for(let iteration=0;iteration<=(Number(process.env.JBP_MEMORY_ROUNDS)||10);iteration++){
      if(iteration){const old=enabled&&!rich?await page.locator('[data-jbp-workspace]').elementHandle():null;
       await page.evaluate(({iteration,cards,rich})=>{const pool=document.createElement('div');pool.id='ghx-pool';pool.innerHTML=Array.from({length:cards},(_,i)=>'<div class="ghx-issue" data-issue-key="'+(rich?'D':'M')+'-'+(i+1)+'"><span class="ghx-summary">Task '+i+'</span></div>').join('');document.getElementById('ghx-pool').replaceWith(pool);if(!rich){history.pushState({},'','?rapidView='+(7+iteration)+'&view=work');dispatchEvent(new PopStateEvent('popstate'));}},{iteration,cards,rich});
       if(old){await page.waitForFunction(node=>!node.isConnected,old);await old.dispose();}
       if(enabled)await page.waitForFunction(count=>document.querySelector('[data-jbp-workspace]')?.shadowRoot.querySelector('.count')?.textContent.includes('из '+count),cards);
       if(enabled&&rich)await page.waitForFunction(count=>document.querySelectorAll('[data-jbp-card]').length===count,cards);
       await page.waitForTimeout(100);
      }
      await session.send('HeapProfiler.collectGarbage');const current=await metrics();navigationMemory.push({iteration,nodes:current.Nodes,heapBytes:current.JSHeapUsedSize});
      if(process.env.JBP_HEAP_SNAPSHOTS&&enabled&&[25,Number(process.env.JBP_MEMORY_ROUNDS)||10].includes(iteration)){
       fs.mkdirSync('test-output',{recursive:true});const file=path.resolve('test-output',`heap-${kind}-${cards}-${iteration}.heapsnapshot`),fd=fs.openSync(file,'w');
       const chunk=event=>fs.writeSync(fd,event.chunk);session.on('HeapProfiler.addHeapSnapshotChunk',chunk);
       try{await session.send('HeapProfiler.takeHeapSnapshot',{reportProgress:false});}finally{session.off('HeapProfiler.addHeapSnapshotChunk',chunk);fs.closeSync(fd);}
      }
     }
    }
    results.push({memoryScenario:navigationMemory?(rich?'cached-card-pool-replacement':'board-route-replacement'):undefined,fixtureSeedMs:enabled&&rich?await page.evaluate(()=>Number(document.documentElement.dataset.jbpFixtureSeedMs)):0,startupProfile,longTaskProfiles,navigationMemory,enabled,kind,cards,paint,noiseTaskMs:Math.round((noise.TaskDuration-idle.TaskDuration)*1000),cpuRate:rate,readyMs,startupTaskMs:Math.round(loaded.TaskDuration*1000),idleTaskMs:Math.round((idle.TaskDuration-loaded.TaskDuration)*1000),heapBytes:loaded.JSHeapUsedSize,nodes:loaded.Nodes,longTasks,errors});
    assert.deepEqual(errors,[]);await page.close();
   }
  }
  assert.deepEqual(await worker.evaluate(()=>chrome.storage.local.get('jbpBoardPrefs')),prefsBefore,'Measurements must preserve fixture settings');
  assert.deepEqual(await worker.evaluate(()=>unexpectedFetches),[],'No background Jira/AI traffic');
  console.log(JSON.stringify({version:ref||'working',rich,registrations:registrations.map(r=>({id:r.id,files:r.js.length,runAt:r.runAt,world:r.world})),requests:requests.length,results},null,2));
 }finally{await context?.close();remove(profile);remove(extension);}
})().catch(e=>{console.error(e);process.exitCode=1;});
