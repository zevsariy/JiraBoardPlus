const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:process.env.JBP_TEST_CHANNEL||'chromium',headless:true});
 try{
  const page=await browser.newPage({viewport:{width:1280,height:800}}),calls=[];
  await page.route('**/*',r=>{assert.equal(r.request().resourceType(),'document');assert.equal(new URL(r.request().url()).hostname,'jira.example');return r.fulfill({contentType:'text/html',body:`<meta charset="utf-8"><meta name="ajs-remote-user" content="alice"><style>body{font:14px Arial}.ghx-issue-compact{position:relative;border:1px solid #ddd;width:800px}.ghx-issue-content{height:28px;display:flex;align-items:center}.ghx-issue-compact:after{content:"";display:table;clear:both}</style><div class="ghx-issue-compact" data-issue-key="QA-1"><div class="ghx-issue-content"><a href="#issue" class="ghx-key">QA-1</a><span class="ghx-summary">Long backlog summary remains a native Jira row</span></div></div>`});});
  await page.exposeFunction('rpc',m=>{calls.push(m);return m.type==='boardPrefsGet'?{ok:true,data:{visuals:true,privateNotes:true}}:{ok:true,data:{revision:0,notes:[]}};});
  await page.addInitScript(()=>{const attach=Element.prototype.attachShadow;globalThis.testRoots=new WeakMap();Element.prototype.attachShadow=function(o){const r=attach.call(this,o);testRoots.set(this,r);return r;};globalThis.chrome={runtime:{sendMessage:rpc,onMessage:{addListener(){}}}};});
  await page.goto('https://jira.example/secure/RapidBoard.jspa?rapidView=2&view=planning.nodetail');
  const original=await page.locator('.ghx-issue-compact').boundingBox();
  for(const file of ['attention-content.js','private-notes.js'])await page.addScriptTag({content:fs.readFileSync(path.join(__dirname,'../src',file),'utf8')});
  await page.waitForSelector('[data-jbp-notes-button]');
  const boxes=()=>page.evaluate(()=>{const card=document.querySelector('.ghx-issue-compact'),box=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height};};return {card:box(card),pin:box(testRoots.get(card.querySelector('[data-jbp-attention]')).querySelector('button')),notes:box(testRoots.get(card.querySelector('[data-jbp-notes-button]')).querySelector('button')),summary:box(card.querySelector('.ghx-issue-content'))};});
  let b=await boxes();
  assert.ok(Math.abs(b.pin.y-b.notes.y)<5,'Queue and notes must share one compact action row');
  assert.ok(b.card.h-original.height<=40,'Personal actions must not add two full rows to every backlog issue');
  assert.ok(b.pin.x+b.pin.w<=b.notes.x,'Actions must not overlap');
  assert.ok(b.summary.y+b.summary.h<=b.pin.y,'Actions must not cover the native summary');
  await page.getByRole('button',{name:'В очередь QA-1',exact:true}).click();
  assert.equal(calls.filter(m=>m.op==='pin').length,1);
  await page.locator('.ghx-key').click();assert.equal(new URL(page.url()).hash,'#issue');
  await page.setViewportSize({width:375,height:800});await page.addStyleTag({content:'.ghx-issue-compact{width:340px}.ghx-summary{overflow:hidden;white-space:nowrap}'});
  b=await boxes();assert.ok(Math.abs(b.pin.y-b.notes.y)<5);assert.ok(b.notes.x+b.notes.w<=b.card.x+b.card.w);
  await page.screenshot({path:path.join(__dirname,'../test-output/backlog-actions.png')});
  console.log('Backlog actions: compact shared row, no overlap, native link and local pin preserved, narrow viewport, no Jira requests.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
