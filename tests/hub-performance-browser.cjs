const {chromium}=require('playwright');
const assert=require('node:assert/strict'),path=require('node:path');
(async()=>{const browser=await chromium.launch({headless:true});try{
 const page=await browser.newPage();await page.route('**/*',r=>r.fulfill({contentType:'text/html',body:'<header id="header"><div class="aui-header-primary"></div></header><main id="noise"></main><div id="ghx-pool"></div>'}));
 await page.goto('https://jira.example/secure/RapidBoard.jspa?rapidView=7&view=work');
 await page.evaluate(()=>{globalThis.samples={queries:0};const original=Document.prototype.querySelector;Document.prototype.querySelector=function(s){samples.queries++;return original.call(this,s);};});
 await page.addScriptTag({path:path.resolve('src/compact-panel.js')});
 await page.evaluate(()=>{const host=document.createElement('section');document.body.append(host);const root=host.attachShadow({mode:'open'});root.innerHTML='<button>Action</button>';JbpCompactPanel.mount(root,'Test panel',{board:true});});
 await page.getByRole('button',{name:'JBP',exact:true}).waitFor();
 const result=await page.evaluate(async()=>{const before=samples.queries,start=performance.now();for(let i=0;i<100;i++){document.getElementById('noise').textContent=String(i);await new Promise(r=>setTimeout(r,0));}return {queries:samples.queries-before,elapsedMs:Math.round(performance.now()-start)};});
 console.log('Unrelated DOM mutations:',result);assert.equal(result.queries,0,'Unrelated page updates must not rescan the JBP hub');
 }finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
