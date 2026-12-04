const {chromium}=require('playwright'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch({channel:process.env.JBP_TEST_CHANNEL||'chromium',headless:true});try{
 const page=await browser.newPage({viewport:{width:1000,height:800},colorScheme:'dark'});
 await page.route('**/*',r=>{assert.equal(r.request().resourceType(),'document');return r.fulfill({contentType:'text/html',body:'<meta charset="utf-8"><meta name="ajs-remote-user" content="alice"><style>body{font:14px Arial}.field{padding:12px 0 12px 150px;position:relative}label{position:absolute;left:0;width:140px;text-align:right}input,textarea{width:500px;box-sizing:border-box}textarea{height:120px}.visual{height:120px;background:#eee}.dialog{width:800px;margin:auto}</style><form class="dialog"><h1>Edit issue</h1><div class="field"><label for="summary">Summary</label><input id="summary" name="summary" value="Existing title"></div><div class="field"><label for="description">Description</label><textarea id="description" name="description"></textarea><div class="visual" hidden>Visual editor area</div></div></form>'});});
 await page.addInitScript(()=>{globalThis.chrome={runtime:{sendMessage:async()=>({ok:true,data:{drafts:[],templates:[]}})}};});
 await page.goto('https://jira.example/browse/QA-1');await page.addScriptTag({path:process.env.JBP_COMPOSER_BEFORE||path.join(__dirname,'../src/composer.js')});
 const helper=page.locator('[data-jbp-composer-editor=summary]');await helper.waitFor();const field=await page.locator('#summary').boundingBox(),box=await helper.boundingBox();
 assert.ok(box.y>=field.y+field.height,'Draft tools must start below the input, never beside its right edge');
 assert.equal(await helper.getByRole('button',{name:'Черновики и шаблоны',exact:true}).isVisible(),false,'Actions default collapsed under JBP');
 await helper.locator('summary').click();await helper.getByRole('button',{name:'Черновики и шаблоны',exact:true}).waitFor();
 const description=page.locator('[data-jbp-composer-editor=description]');await description.waitFor();await page.evaluate(()=>{document.getElementById('description').style.display='none';document.querySelector('.visual').hidden=false;});await description.waitFor({state:'hidden'});
 await page.evaluate(()=>{document.getElementById('description').style.display='block';document.querySelector('.visual').hidden=true;});await description.waitFor({state:'visible'});
 assert.equal(await description.count(),1,'Visual/text switch restores same helper without duplicate controls');
 await page.screenshot({path:path.join(__dirname,'../test-output/composer-layout.png')});
 await page.addScriptTag({path:path.join(__dirname,'../src/ui-theme.js')});await page.addScriptTag({path:path.join(__dirname,'../src/jira-theme.js')});
 await helper.getByRole('button',{name:'Черновики и шаблоны',exact:true}).click();const dialog=page.getByRole('dialog',{name:'Локальные черновики и шаблоны'});await dialog.waitFor();assert.equal(await dialog.evaluate(n=>getComputedStyle(n).backgroundColor),'rgb(255, 255, 255)','Composer follows light Jira despite dark OS');await dialog.getByRole('button',{name:'Закрыть',exact:true}).click();
 console.log('Composer layout: controls below fields, collapsed actions, hidden in visual mode, restored in text mode without duplicates.');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
