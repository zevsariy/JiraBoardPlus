const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:process.env.JBP_TEST_CHANNEL||'chromium',headless:true});
 try{
  for(const name of ['metrics','tools','roadmap']){
   const page=await browser.newPage({viewport:{width:390,height:844}}),calls=[],errors=[];let releaseSlow;
   page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(6000);
   await page.addInitScript(()=>{
    const state={jbpReportsV1:{baseUrl:'https://jira.example',project:'DEMO',projects:['DEMO','SUPPORT','EMPTY']},jbpBoardPrefs:{},'jbpRoadmap:https%3A%2F%2Fjira.example:DEMO:view':{zoom:'month'}},listeners=[];globalThis.writes=[];
    globalThis.changeProjects=projects=>{const oldValue=structuredClone(state.jbpReportsV1);state.jbpReportsV1.projects=projects;listeners.forEach(f=>f({jbpReportsV1:{oldValue,newValue:state.jbpReportsV1}},'local'));};
    globalThis.chrome={runtime:{sendMessage:async m=>{
     if(m.type==='networkBudget')return {ok:true,data:{bypass:true}};
     if(m.type==='connectionGet')return {ok:true,data:structuredClone(state.jbpReportsV1)};
     if(m.type==='aiGet')return {ok:true,data:{enabled:false}};
     if(m.type==='tools'&&m.op==='rulesGet')return {ok:true,data:{mode:'auto',spField:'',types:[{name:'*',checks:{estimate:true,description:true,team:true}}]}};
     throw Error('Unexpected RPC '+JSON.stringify(m));
    }},storage:{local:{get:async k=>k===null?structuredClone(state):{[k]:state[k]},set:async o=>{writes.push(o);Object.assign(state,o);}},onChanged:{addListener:f=>listeners.push(f),removeListener:f=>{const i=listeners.indexOf(f);if(i>=0)listeners.splice(i,1);}}}};
   });
   await page.route('**/*',async r=>{
    const u=new URL(r.request().url());assert.equal(u.origin,'https://jira.example');assert.equal(r.request().method(),'GET');
    if(u.pathname.includes('/rest/')){
     calls.push(u.pathname+u.search);let data;
     if(u.pathname.endsWith('/board')){const p=u.searchParams.get('projectKeyOrId');if(p==='SUPPORT')await new Promise(resolve=>releaseSlow=resolve);data={startAt:0,isLast:true,values:p==='EMPTY'?[]:[{id:p==='DEMO'?1:2,name:p+' board',type:'kanban'}]};}
     else if(u.pathname.endsWith('/field'))data=[];
     else if(u.pathname.endsWith('/components')){const p=u.pathname.split('/').at(-2);data=[{id:p==='DEMO'?1:2,name:p+' component'}];}
     else if(/\/project\/[^/]+$/.test(u.pathname))data={issueTypes:[{id:'1',name:'Task'}]};
     else if(u.pathname.endsWith('/versions'))data=[];
     else throw Error('Unexpected API '+u.pathname);
     return r.fulfill({contentType:'application/json',body:JSON.stringify(data)}).catch(()=>{});
    }
    const f=path.join(__dirname,'..',u.pathname.slice(1));return r.fulfill({body:fs.readFileSync(f),contentType:f.endsWith('.js')?'application/javascript':f.endsWith('.css')?'text/css':f.endsWith('.svg')?'image/svg+xml':'text/html'});
   });
   await page.goto('https://jira.example/'+name+'.html');const pick=page.getByRole('combobox',{name:'Проект',exact:true});await pick.waitFor();assert.equal(await pick.inputValue(),'DEMO');
   const status=page.locator(name==='metrics'?'#list-status':name==='tools'?'#boards-status':'#rm-connection');
   if(name!=='roadmap')await status.filter({hasText:name==='metrics'?'Досок: 1':'Досок проекта: 1'}).waitFor();else {await page.locator('#rm-component').waitFor({state:'visible'});await page.waitForFunction(()=>document.getElementById('rm-zoom').value==='month');}
   assert.ok(calls.every(c=>!c.includes('SUPPORT')&&!c.includes('EMPTY')),'No other project prefetch');
   if(name!=='roadmap'){
    await pick.selectOption('SUPPORT');await page.waitForFunction(()=>document.querySelector('.jbp-project-picker select').value==='SUPPORT');
    // Wait until the controlled slow request is in flight, then select another project.
    for(let i=0;!releaseSlow&&i<100;i++)await new Promise(resolve=>setTimeout(resolve,5));assert.ok(releaseSlow);
    await pick.selectOption('EMPTY');await status.filter({hasText:name==='metrics'?'Досок: 0':'Досок проекта: 0'}).waitFor();releaseSlow();
    await pick.selectOption('DEMO');await status.filter({hasText:name==='metrics'?'Досок: 1':'Досок проекта: 1'}).waitFor();
   }else{
    await pick.selectOption('SUPPORT');await status.filter({hasText:'SUPPORT'}).waitFor();await page.locator('#rm-component').fill('SUPPORT');await page.getByRole('option',{name:'SUPPORT component',exact:true}).waitFor();
    assert.equal(await page.locator('#rm-zoom').inputValue(),'week','A project without saved view must not inherit previous project view');assert.ok(calls.some(c=>c.includes('/project/SUPPORT/')));assert.ok(calls.every(c=>!c.includes('/search')),'Project change does not build the roadmap');
   }
   if(name==='tools')assert.equal(await page.locator('#message').isVisible(),false,'No caught initialization errors');
   if(name==='roadmap'){await page.locator('#rm-component').press('Escape');await page.locator('#rm-setup > summary').click();assert.equal(await pick.isVisible(),true,'Project switch remains accessible with setup collapsed');}
   const before=calls.length;await page.evaluate(()=>changeProjects(['DEMO','SUPPORT','EMPTY','NEW']));assert.equal(await pick.locator('option[value=NEW]').count(),1);assert.equal(calls.length,before,'Editing inactive projects does not reload current data');
   // Opening and switching projects must not persist a new global default or rewrite profiles.
   const writes=await page.evaluate(()=>writes);assert.deepEqual(writes,[],'Switching projects does not rewrite defaults or existing profiles');
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Narrow layout has no horizontal overflow');
   await page.screenshot({path:'test-output/multi-project-'+name+'.png',fullPage:true});assert.deepEqual(errors,[]);await page.close();
  }
 }finally{await browser.close();}
 const profile=fs.mkdtempSync(path.join(os.tmpdir(),'jbp-projects-'));
 const context=await chromium.launchPersistentContext(profile,{channel:process.env.JBP_TEST_CHANNEL||'chromium',headless:true,args:[`--disable-extensions-except=${path.resolve(__dirname,'..')}`,`--load-extension=${path.resolve(__dirname,'..')}`],ignoreDefaultArgs:['--disable-extensions']});
 try{
  const requests=[];await context.route('https://**/*',r=>{requests.push(r.request().url());if(r.request().url().endsWith('/rest/api/2/field'))return r.fulfill({contentType:'application/json',body:'[]'});return r.abort();});
  const worker=context.serviceWorkers()[0]||await context.waitForEvent('serviceworker'),base=worker.url().replace('src/background.js','');
  await worker.evaluate(async()=>{chrome.permissions.contains=async()=>true;await chrome.storage.local.set({jbpReportsV1:{baseUrl:'https://jira.example',project:'DEMO',queries:[],results:{keep:true},jobs:{},fieldNames:{keep:true}},jbpBoardPrefs:{borderWidth:7},jbpComposerSentinel:{templates:['unchanged']}});});
  const page=await context.newPage();await page.goto(base+'settings.html');await page.evaluate(()=>{chrome.permissions.request=async()=>true;});await page.locator('#project-key').waitFor();await page.waitForFunction(()=>document.getElementById('project-key').value==='DEMO');
  await page.locator('#team-field-status').filter({hasText:'Поля загружены'}).waitFor({state:'attached'});
  const initial=await worker.evaluate(()=>chrome.storage.local.get(null));
  await worker.evaluate(()=>{globalThis.projectBroadcasts=[];chrome.tabs.query=async()=>[{id:123,url:'https://jira.example/secure/RapidBoard.jspa'}];chrome.tabs.sendMessage=async(id,m)=>{projectBroadcasts.push(m);};});
  await page.locator('#project-key').fill('demo, support; DEMO');await page.locator('#save-connection').click();await page.locator('#connection-status').filter({hasText:'Сохранено.'}).waitFor();
  const stored=await worker.evaluate(()=>chrome.storage.local.get(null));assert.deepEqual(stored.jbpReportsV1.projects,['DEMO','SUPPORT']);assert.equal(stored.jbpReportsV1.project,'DEMO');for(const k of ['results','fieldNames','queries'])assert.deepEqual(stored.jbpReportsV1[k],initial.jbpReportsV1[k]);assert.deepEqual(stored.jbpBoardPrefs,initial.jbpBoardPrefs);assert.deepEqual(stored.jbpComposerSentinel,initial.jbpComposerSentinel);
  assert.equal(await worker.evaluate(()=>projectBroadcasts.filter(m=>m.type==='boardPrefsChanged').length),0,'Project list edits must not toggle Jira decorations or restart board loaders');
  assert.equal(requests.filter(u=>u.includes('/field')).length,1,'Saving projects on same server does not refetch Jira fields');
  const embedded=await worker.evaluate(async()=>{const sender={id:chrome.runtime.id,tab:{id:123},frameId:0,url:'https://jira.example/secure/Dashboard.jspa'},key='jbpRoadmap:'+encodeURIComponent('https://jira.example')+':SUPPORT:view';await embeddedMessage({type:'embeddedRoadmapStore',op:'set',values:{[key]:{zoom:'month'}}},sender);const value=await embeddedMessage({type:'embeddedRoadmapStore',op:'get',keys:key},sender);let rejected=false;try{await embeddedMessage({type:'embeddedRoadmapStore',op:'set',values:{[key.replace('SUPPORT','UNCONFIGURED')]:{zoom:'month'}}},sender);}catch{rejected=true;}return {value:value[key],rejected};});assert.deepEqual(embedded,{value:{zoom:'month'},rejected:true});
  await page.reload();await page.waitForFunction(()=>document.getElementById('project-key').value==='DEMO, SUPPORT');
  await page.locator('#project-key').fill('DEMO, BAD PROJECT');await page.locator('#save-connection').click();await page.locator('#connection-status').filter({hasText:'Укажите до 50'}).waitFor();assert.deepEqual((await worker.evaluate(()=>chrome.storage.local.get('jbpReportsV1'))).jbpReportsV1,stored.jbpReportsV1);
  await page.locator('#cancel-connection').click();await page.goto(base+'onboarding.html');await page.evaluate(()=>{chrome.permissions.request=async()=>true;});await page.waitForFunction(()=>document.getElementById('project').value==='DEMO, SUPPORT');
  await page.locator('#project').fill('demo, support, third');await page.locator('#next').click();await page.getByText('Шаг 2 из 8',{exact:true}).waitFor();await page.locator('#next').click();await page.getByText('Шаг 3 из 8',{exact:true}).waitFor();await page.locator('#next').click();await page.getByText('Шаг 4 из 8',{exact:true}).waitFor();for(let i=4;i<8;i++){await page.locator('#next').click();await page.getByText('Шаг '+(i+1)+' из 8',{exact:true}).waitFor();}await page.locator('#next').click();await page.locator('#complete').waitFor();
  const onboarded=await worker.evaluate(()=>chrome.storage.local.get(null));assert.deepEqual(onboarded.jbpReportsV1.projects,['DEMO','SUPPORT','THIRD']);assert.equal(onboarded.jbpBoardPrefs.borderWidth,7);assert.deepEqual(onboarded.jbpReportsV1.results,stored.jbpReportsV1.results);assert.deepEqual(onboarded.jbpComposerSentinel,stored.jbpComposerSentinel);
  console.log('Multiple projects: legacy configuration, explicit save/validation, no default writes on switch, inactive-project edits, stale replies, project metadata isolation, no prefetch, mobile layout and retained settings.');
 }finally{await context.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
