const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
(async()=>{
 const extension=fs.mkdtempSync(path.join(os.tmpdir(),'jbp-markdown-extension-')),profile=fs.mkdtempSync(path.join(os.tmpdir(),'jbp-markdown-profile-'));let context;
 const remove=p=>{const resolved=fs.realpathSync(p);assert.equal(path.dirname(resolved).toLowerCase(),fs.realpathSync(os.tmpdir()).toLowerCase());assert.match(path.basename(resolved),/^jbp-markdown-(extension|profile)-/);fs.rmSync(resolved,{recursive:true,force:true,maxRetries:5,retryDelay:200});};
 try{
  for(const name of ['src','icons'])fs.cpSync(name,path.join(extension,name),{recursive:true});for(const name of fs.readdirSync('.').filter(n=>n.endsWith('.html')))fs.copyFileSync(name,path.join(extension,name));
  const manifest=JSON.parse(fs.readFileSync('manifest.json','utf8'));manifest.host_permissions=['https://jira.example/*'];fs.writeFileSync(path.join(extension,'manifest.json'),JSON.stringify(manifest));
  context=await chromium.launchPersistentContext(profile,{channel:'chromium',headless:true,args:[`--disable-extensions-except=${extension}`,`--load-extension=${extension}`],ignoreDefaultArgs:['--disable-extensions']});
  const worker=context.serviceWorkers()[0]||await context.waitForEvent('serviceworker');
  await worker.evaluate(()=>serial(async()=>{
   globalThis.traffic=[];globalThis.fetch=async url=>{traffic.push(String(url));throw Error('Network forbidden');};
   globalThis.parserLoads=0;const inject=chrome.scripting.executeScript.bind(chrome.scripting);chrome.scripting.executeScript=options=>{if(options.files?.includes('src/vendor/marked.umd.js'))parserLoads++;return inject(options);};
   await chrome.storage.local.set({jbpReportsV1:{baseUrl:'https://jira.example',queries:[],results:{},jobs:{},context:'',fieldNames:{}},jbpBoardPrefs:{visuals:false},jbpAI:{enabled:true,board:true,endpoint:'https://model.example/v1',model:'fixture'}});await syncContent();
  }));
  const before=await worker.evaluate(()=>chrome.storage.local.get(['jbpBoardPrefs','jbpAI']));
  await context.route('https://**/*',r=>{assert.equal(r.request().url(),'https://jira.example/secure/RapidBoard.jspa?rapidView=1');assert.equal(r.request().resourceType(),'document');return r.fulfill({contentType:'text/html',body:'<header id="header"><div class="aui-header-primary"></div></header><div id="ghx-pool"></div>'});});
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('https://jira.example/secure/RapidBoard.jspa?rapidView=1');
  const tabId=await worker.evaluate(async()=>(await chrome.tabs.query({url:'https://jira.example/*'}))[0].id);
  let ready=false;for(let i=0;i<60&&!ready;i++){ready=await worker.evaluate(async tabId=>(await chrome.scripting.executeScript({target:{tabId},func:()=>!!globalThis.JbpAIUI}))[0].result,tabId);if(!ready)await new Promise(r=>setTimeout(r,50));}assert.equal(ready,true);
  const result=await worker.evaluate(async tabId=>(await chrome.scripting.executeScript({target:{tabId},func:async()=>{
   if(globalThis.marked)throw Error('Parser loaded during startup');
   const attach=Element.prototype.attachShadow;let root;Element.prototype.attachShadow=function(options){const value=attach.call(this,options);if(options.mode==='closed')root=value;return value;};
   try{
    await JbpAIUI.open('board',()=>({issues:[]}));if(root.getElementById('run').disabled)throw Error(root.getElementById('status').textContent);
    JbpMarkdown.render(root.getElementById('answer'),'**Local preview** <img src=x onerror=alert(1)>');const safe=!!root.querySelector('#answer strong')&&!root.querySelector('#answer img');root.getElementById('close').click();
    await JbpAIUI.open('board',()=>({issues:[]}));root.getElementById('close').click();
    const savedParser=globalThis.marked,send=chrome.runtime.sendMessage;let release,notify,payloads=0;const waiting=new Promise(r=>notify=r);globalThis.marked=undefined;
    chrome.runtime.sendMessage=async message=>{if(message.type==='aiGet')return {ok:true,data:{enabled:true,board:true,endpoint:'https://model.example',model:'fixture'}};if(message.type==='aiMarkdownLoad')return new Promise(r=>{release=r;notify();});throw Error('Unexpected message');};
    try{const opening=JbpAIUI.open('board',()=>{payloads++;return {};});await waiting;root.getElementById('close').click();globalThis.marked=savedParser;release({ok:true});await opening;if(payloads!==0)throw Error('Closed dialog prepared data');}finally{globalThis.marked=savedParser;chrome.runtime.sendMessage=send;}
    return {loaded:!!globalThis.marked?.lexer,safe};
   }finally{Element.prototype.attachShadow=attach;}
  }}))[0].result,tabId);
  assert.deepEqual(result,{loaded:true,safe:true});assert.equal(await worker.evaluate(()=>parserLoads),1);assert.deepEqual(await worker.evaluate(()=>traffic),[]);assert.deepEqual(await worker.evaluate(()=>chrome.storage.local.get(['jbpBoardPrefs','jbpAI'])),before);assert.deepEqual(errors,[]);
  console.log('Registered board: Markdown absent at startup, local document injection on open, safe preview, reuse, no Jira/AI traffic or settings writes.');
 }finally{await context?.close();remove(profile);remove(extension);}
})().catch(e=>{console.error(e);process.exitCode=1;});
