const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
(async()=>{const browser=await chromium.launch({channel:process.env.JBP_TEST_CHANNEL||'chromium',headless:true});try{
 const page=await browser.newPage({viewport:{width:1100,height:800}}),requests=[],messages=[],errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.exposeBinding('rpc',async(_,m)=>{messages.push(m);if(m.type==='boardPrefsGet')return {ok:true,data:{visuals:true,daily:true,scope:false,age:false,flagged:false}};if(m.type==='boardWorkspace')return {ok:true,data:{version:1,revision:0,views:[],active:'',context:{enabled:false,fields:['status']}}};if(m.type==='nativeRefreshConfigure')return {ok:true,data:{supported:true}};throw Error('Unexpected RPC '+m.type);});
 await page.addInitScript(()=>{document.hasFocus=()=>true;globalThis.chrome={runtime:{sendMessage:m=>rpc(m),onMessage:{addListener(){}}}};});
 await page.route('**/*',r=>{requests.push(r.request().url());return r.fulfill(r.request().resourceType()==='document'?{contentType:'text/html',body:'<meta charset="utf-8"><meta name="ajs-remote-user" content="alice"><div id="ghx-pool"><div class="ghx-issue" data-issue-key="D-1"><span class="ghx-summary">Task</span></div></div><div id="outside">Outside</div>'}:{contentType:'application/json',body:JSON.stringify({key:'D-1',fields:{status:{name:'Open'},issuetype:{name:'Task'},assignee:{displayName:'Alice'}}})});});
 await page.goto('https://jira.example/secure/RapidBoard.jspa?rapidView=7&view=work');
 for(const f of ['compact-panel','work-calendar-core','board-core','board-workspace-core','compact-board','board-workspace','active-board','native-refresh'])await page.addScriptTag({path:path.join(__dirname,'../src/'+f+'.js')});
 await page.locator('[data-jbp-refresh] [data-jbp-panel-toggle]').waitFor();await page.locator('[data-jbp-board] [data-jbp-panel-toggle]').waitFor();await page.waitForTimeout(250);
 const baseline=requests.length,sets=messages.filter(m=>m.op==='set').length;
 for(const marker of ['data-jbp-workspace','data-jbp-board','data-jbp-refresh']){const host=page.locator('['+marker+']');assert.ok((await host.boundingBox()).height<=36,'collapsed panel is only a small button');assert.equal(await host.locator('[data-jbp-panel-toggle]').getAttribute('aria-expanded'),'false');assert.equal(await host.locator('[popover]').isVisible(),false);}
 const workspace=page.locator('[data-jbp-workspace]'),toggle=workspace.locator('[data-jbp-panel-toggle]');await toggle.click();await workspace.getByRole('button',{name:'Компактный список',exact:true}).waitFor();
 await workspace.getByText('Фильтры и сохранение представления',{exact:true}).click();await workspace.getByLabel('Название нового представления').fill('Unsaved input');
 await page.keyboard.press('Escape');await page.waitForFunction(()=>document.querySelector('[data-jbp-workspace]').shadowRoot.querySelector('[data-jbp-panel-toggle]').getAttribute('aria-expanded')==='false');
 await toggle.click();assert.equal(await workspace.getByLabel('Название нового представления').inputValue(),'Unsaved input');
 await page.locator('[data-jbp-refresh] [data-jbp-panel-toggle]').click();assert.equal(await workspace.locator('[popover]').isVisible(),false,'opening another panel closes the first');await page.getByText('Outside',{exact:true}).click();assert.equal(await page.locator('[data-jbp-refresh] [popover]').isVisible(),false);
 // Top-layer menu stays above native absolute-positioned/high-z-index content.
 await page.evaluate(()=>{const n=document.createElement('div');n.id='gadget-overlay';n.style.cssText='position:fixed;inset:100px 0 0;background:#ddd;z-index:2147483647';document.body.append(n);});await toggle.click();
 assert.equal(await workspace.locator('[popover]').evaluate(n=>{const r=n.getBoundingClientRect();return document.elementFromPoint(r.left+30,r.top+30)===n.getRootNode().host;}),true);
 await toggle.click();await page.evaluate(()=>document.getElementById('gadget-overlay').remove());
 // A renderer can replace a bar without resetting disclosure or losing its handlers.
 await page.evaluate(()=>{const h=document.createElement('section');h.id='dynamic';document.body.append(h);const r=h.attachShadow({mode:'open'});r.innerHTML='<div class="bar"><input value="draft"></div>';JbpCompactPanel.mount(r,'Dynamic');globalThis.dynamicRoot=r;});
 const dynamic=page.locator('#dynamic');await dynamic.locator('[data-jbp-panel-toggle]').click();
 await page.evaluate(()=>{dynamicRoot.querySelector('.bar').remove();const n=document.createElement('div');n.className='bar';const b=document.createElement('button');b.textContent='Rendered action';b.onclick=()=>globalThis.clicked=true;n.append(b);dynamicRoot.append(n);});await dynamic.getByRole('button',{name:'Rendered action',exact:true}).click();assert.equal(await page.evaluate(()=>clicked),true);
 await page.setViewportSize({width:375,height:600});await dynamic.locator('[data-jbp-panel-toggle]').click();await toggle.click();assert.equal(await workspace.locator('[popover]').evaluate(n=>{const r=n.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight;}),true);
 assert.equal(requests.length,baseline,'disclosure never adds Jira requests');assert.equal(messages.filter(m=>m.op==='set').length,sets,'opening/closing panels does not change settings');assert.deepEqual(errors,[]);
 console.log('Compact panels OK: actual board/refresh bars, default closed, keyboard/outside dismissal, retained inputs, top layer, rerender, mobile and zero extra network/storage.');
 }finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
