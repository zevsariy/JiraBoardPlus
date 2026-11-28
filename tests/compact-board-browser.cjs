const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
require('../src/board-workspace-core.js');const C=JbpBoardWorkspaceCore;
(async()=>{const browser=await chromium.launch({channel:process.env.JBP_TEST_CHANNEL||'chromium',headless:true});try{
 const ctx=await browser.newContext({viewport:{width:1400,height:1000}}),stored=new Map(),network=[],errors=[],messages=[];let fail=false;
 const previous=C.empty();delete previous.compact;previous.views=[{id:'old',name:'Existing',filters:C.filters({})}];previous.context.fields=['due','status'];stored.set('alice:7',previous);
 await ctx.exposeBinding('rpc',async(_,m)=>{
  messages.push(m);if(m.type==='boardPrefsGet')return {ok:true,data:{visuals:true,daily:false,scope:false,age:false,flagged:false}};
  assert.equal(m.type,'boardWorkspace');const key=m.account+':'+m.board,p=C.profile(stored.get(key));
  if(m.op==='get')return {ok:true,data:p};
  if(fail)return {ok:false,error:'Quota test'};
  if(m.revision!==p.revision)return {ok:false,error:'Представления изменились в другой вкладке'};
  const next=C.profile({...m.value,revision:p.revision+1});stored.set(key,next);return {ok:true,data:next};
 });
 await ctx.addInitScript(()=>{globalThis.listeners=[];globalThis.chrome={runtime:{sendMessage:m=>rpc(m),onMessage:{addListener:f=>listeners.push(f)}}};});
 const card=(key,hidden='')=>`<div class="ghx-issue ${hidden}" data-issue-key="${key}" draggable="true" style="height:260px"><div class="ghx-issue-content" style="height:220px;min-height:210px;padding-bottom:30px"><div class="ghx-issue-fields" style="min-height:180px"><div class="ghx-key">${key}</div><div class="ghx-summary">A useful title for this issue with enough details to occupy several lines on a narrow board</div><span class="ghx-type" title="Task">Task</span><span class="ghx-priority">High</span><span class="ghx-avatar">Alice</span><div class="ghx-status">Open</div><div class="ghx-extra-fields" style="height:100px">Many configured extra fields</div><div class="ghx-stat-fields">Statistics</div></div></div></div>`;
 const html=`<meta charset="utf-8"><meta name="ajs-remote-user" content="alice"><style>.ghx-columns,.ghx-column-headers{display:flex;gap:12px}.ghx-column{width:300px;background:#eee;list-style:none}.ghx-issue{padding:22px 12px;margin:12px 4px;background:white;border:1px solid #ccc;min-height:120px}.native-hidden{display:none!important}.ghx-issues{min-height:40px}</style><div class="ghx-column-headers"><div class="ghx-column" data-id="10"><h2>Open</h2></div><div class="ghx-column" data-id="20"><h2>Done</h2></div></div><div id="ghx-pool"><div class="ghx-swimlane"><div class="ghx-columns"><div class="ghx-column" data-id="10"><div class="ghx-issues">${card('D-1')}${card('D-2')}</div></div><div class="ghx-column" data-id="20"><div class="ghx-issues">${card('D-3')}${card('D-4','native-hidden')}</div></div></div></div><div class="ghx-swimlane"><div class="ghx-columns"><div class="ghx-column" data-id="10"><div class="ghx-issues">${card('D-5')}</div></div><div class="ghx-column" data-id="20"><div class="ghx-issues">${card('D-6')}</div></div></div></div></div><div id="ghx-plan" hidden></div>`;
 await ctx.route('**/*',r=>{const u=new URL(r.request().url());if(u.hostname==='jira.example'&&u.pathname==='/secure/RapidBoard.jspa')return r.fulfill({contentType:'text/html',body:html});network.push(u.href);return r.abort();});
 async function page(){const p=await ctx.newPage();p.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});await p.goto('https://jira.example/secure/RapidBoard.jspa?rapidView=7&view=work');for(const f of ['work-calendar-core','board-core','board-workspace-core','compact-board','board-workspace','active-board'])await p.addScriptTag({path:path.join(__dirname,'../src/'+f+'.js')});await p.getByText('Личные настройки загружены.',{exact:true}).waitFor();return p;}
 const p=await page(),first=p.locator('[data-issue-key="D-1"]');const original=await first.boundingBox();
 assert.equal(messages.filter(m=>m.op==='set').length,0);assert.equal(stored.get('alice:7').compact,undefined,'no eager migration');
 await p.evaluate(()=>{globalThis.nativeCard=document.querySelector('[data-issue-key="D-1"]');globalThis.nativeParent=nativeCard.parentNode;globalThis.nativeClicks=0;nativeCard.addEventListener('click',()=>nativeClicks++);let dragging;
  document.addEventListener('dragstart',e=>{dragging=e.target.closest('.ghx-issue');e.dataTransfer.setData('text/plain',dragging.dataset.issueKey);});
  document.addEventListener('dragover',e=>{if(e.target.closest('.ghx-column'))e.preventDefault();});
  document.addEventListener('drop',e=>{const col=e.target.closest('.ghx-column');if(col&&dragging){e.preventDefault();col.querySelector('.ghx-issues').append(dragging);globalThis.nativeDropped=dragging;dragging=null;}});
 });
 await p.getByRole('button',{name:'Компактный список',exact:true}).click();await p.getByRole('button',{name:'Обычный вид',exact:true}).waitFor();
 assert.ok((await first.boundingBox()).height<original.height/2,'nested native fixed heights must actually collapse');assert.equal(await first.locator('.ghx-extra-fields').isVisible(),false);assert.equal(await p.evaluate(()=>nativeCard===document.querySelector('[data-issue-key="D-1"]')&&nativeCard.parentNode===nativeParent),true);
 await first.click();assert.equal(await p.evaluate(()=>nativeClicks),1);
 await p.getByRole('button',{name:'Свернуть колонку Done',exact:true}).click();await p.locator('[data-jbp-compact-hidden]').first().waitFor({state:'attached'});
 assert.equal(await p.locator('[data-jbp-compact-hidden]').count(),2);assert.equal(await p.locator('[data-jbp-folded-column]').count(),2);assert.equal(await p.locator('[data-issue-key="D-4"]').isVisible(),false);
 assert.equal(await p.getByRole('button',{name:'Развернуть колонку Done',exact:true}).evaluate(n=>n===n.getRootNode().activeElement),true,'keyboard focus retained');
 await p.getByRole('button',{name:'Почему задачи нет?',exact:true}).click();await p.getByLabel('Ключ задачи',{exact:true}).fill('D-3');await p.getByRole('button',{name:'Объяснить',exact:true}).click();await p.getByText(/Карточка скрыта свёрнутой колонкой JBP/).waitFor();await p.keyboard.press('Escape');
 // The fixture's own native HTML drag listeners receive the original card and drop node.
 await first.dragTo(p.locator('#ghx-pool .ghx-column[data-id="20"] .ghx-issues').first());
 await p.waitForFunction(()=>globalThis.nativeDropped===nativeCard&&nativeCard.hasAttribute('data-jbp-compact-hidden'));
 assert.equal(await p.locator('[data-jbp-compact-hidden]').count(),3);
 await p.getByRole('button',{name:'Развернуть колонку Done',exact:true}).click();await first.waitFor({state:'visible'});
 // A Jira mutation during pointer drag must not change geometry until release.
 await first.dispatchEvent('pointerdown');await p.evaluate(()=>{nativeCard.querySelector('.ghx-summary').textContent='Dragging';globalThis.added=document.createElement('div');added.className='ghx-issue';added.dataset.issueKey='D-7';nativeParent.append(added);});
 await p.waitForTimeout(200);assert.equal(await p.locator('[data-jbp-compact-hidden]').count(),0);await first.dispatchEvent('pointerup');
 await p.getByRole('button',{name:'Свернуть колонку Done',exact:true}).click();await p.waitForFunction(()=>document.querySelector('[data-issue-key="D-1"]').hasAttribute('data-jbp-compact-hidden'));
 const saved=structuredClone(stored.get('alice:7'));assert.deepEqual(saved.views,previous.views);assert.deepEqual(saved.context,previous.context);
 const second=await page();await second.locator('[data-jbp-compact-hidden]').first().waitFor({state:'attached'});assert.equal(await second.locator('[data-jbp-compact-hidden]').count(),2);
 await second.getByRole('button',{name:'Обычный вид',exact:true}).click();await second.getByRole('button',{name:'Компактный список',exact:true}).waitFor();
 await p.getByRole('button',{name:'Обычный вид',exact:true}).click();await p.getByText(/Представления изменились в другой вкладке/).waitFor();assert.ok(await p.locator('[data-jbp-compact]').count(),'conflict does not overwrite displayed or saved settings');
 await p.getByText('Фильтры и сохранение представления',{exact:true}).click();await p.getByRole('button',{name:'Перечитать сохранённое',exact:true}).click();await p.getByRole('button',{name:'Компактный список',exact:true}).waitFor();
 assert.equal(await p.locator('[data-jbp-compact-hidden]').count(),0);assert.equal((await first.boundingBox()).height,original.height);
 fail=true;await p.getByRole('button',{name:'Компактный список',exact:true}).click();await p.getByText('Quota test',{exact:true}).waitFor();assert.equal(await p.locator('[data-jbp-compact]').count(),0);fail=false;
 await p.getByRole('button',{name:'Компактный список',exact:true}).click();await p.getByRole('button',{name:'Обычный вид',exact:true}).waitFor();
 await p.locator('[data-filter=text]').fill('D-3');await p.getByRole('button',{name:'Применить фильтры',exact:true}).click();assert.equal(await p.locator('[data-jbp-compact-hidden]').count(),1,'fold counts respect personal filter');
 await p.getByRole('button',{name:'Сбросить фильтр',exact:true}).click();
 await p.locator('[data-issue-key="D-2"]').dispatchEvent('pointerdown');
 await p.evaluate(()=>{document.querySelector('#ghx-pool .ghx-column[data-id="20"] .ghx-issues').insertAdjacentHTML('beforeend','<div class="ghx-issue" data-issue-key="D-8">New</div>');});await p.waitForTimeout(200);assert.equal(await p.locator('[data-issue-key="D-8"]').isVisible(),true,'no geometry change during drag');await p.locator('[data-issue-key="D-2"]').dispatchEvent('pointerup');await p.waitForFunction(()=>document.querySelector('[data-issue-key="D-8"]').hasAttribute('data-jbp-compact-hidden'));
 // Own attributes and toolbar updates must settle without polling/scanning loops.
 await p.waitForTimeout(300);await p.evaluate(()=>{globalThis.scans=0;const old=Element.prototype.querySelectorAll;Element.prototype.querySelectorAll=function(s){if(s.includes('ghx-issue[data-issue-key]'))scans++;return old.call(this,s);};});await p.waitForTimeout(450);assert.equal(await p.evaluate(()=>scans),0);
 fs.mkdirSync(path.join(__dirname,'../test-output'),{recursive:true});await p.screenshot({path:path.join(__dirname,'../test-output/compact-board.png'),fullPage:true});
 await p.evaluate(()=>{const column=document.querySelector('#ghx-pool .ghx-column[data-id="20"]');column.parentNode.prepend(column);});await p.waitForTimeout(180);assert.equal(await p.locator('[data-issue-key="D-8"]').isVisible(),false,'reordering columns keeps identity');
 await p.evaluate(()=>{document.querySelectorAll('#ghx-pool .ghx-column[data-id="20"]').forEach(n=>n.setAttribute('data-id','30'));});
 // Jira changes its DOM IDs: no old fold is transferred to a different column.
 await p.evaluate(()=>dispatchEvent(new Event('focus')));await p.waitForFunction(()=>!document.querySelector('[data-jbp-compact-hidden]'));
 await p.evaluate(()=>{document.querySelectorAll('#ghx-pool .ghx-column[data-id="30"]').forEach(n=>n.setAttribute('data-id','20'));dispatchEvent(new Event('focus'));});await p.locator('[data-jbp-compact-hidden]').first().waitFor({state:'attached'});
 await p.evaluate(()=>{const old=document.getElementById('ghx-pool');old.replaceWith(old.cloneNode(true));});await p.waitForTimeout(200);assert.equal(await p.locator('[data-issue-key="D-8"]').isVisible(),false,'replacement DOM receives saved folds');
 await p.evaluate(()=>{history.pushState({},'','?rapidView=8&view=work');dispatchEvent(new PopStateEvent('popstate'));});await p.waitForFunction(()=>!document.querySelector('[data-jbp-compact]'));
 await p.evaluate(()=>{history.pushState({},'','?rapidView=7&view=work');dispatchEvent(new PopStateEvent('popstate'));});await p.locator('[data-jbp-compact-hidden]').first().waitFor({state:'attached'});
 await p.evaluate(()=>{history.pushState({},'','?rapidView=7&view=planning');document.getElementById('ghx-plan').hidden=false;dispatchEvent(new PopStateEvent('popstate'));});await p.waitForFunction(()=>!document.querySelector('[data-jbp-compact]'));assert.equal(await p.getByRole('button',{name:'Обычный вид',exact:true}).count(),0);
 await p.evaluate(()=>{history.pushState({},'','?rapidView=7&view=work');dispatchEvent(new PopStateEvent('popstate'));});await p.locator('[data-jbp-compact]').waitFor();
 await p.evaluate(()=>{document.querySelector('meta[name="ajs-remote-user"]').content='bob';dispatchEvent(new Event('focus'));});await p.waitForFunction(()=>!document.querySelector('[data-jbp-compact]'));assert.equal(await p.locator('[data-jbp-compact-hidden]').count(),0);
 await p.evaluate(()=>{document.querySelector('meta[name="ajs-remote-user"]').content='alice';dispatchEvent(new Event('focus'));});await p.locator('[data-jbp-compact]').waitFor();
 await p.evaluate(()=>listeners.forEach(f=>f({type:'boardPrefsChanged',prefs:{visuals:false}})));await p.locator('[data-jbp-workspace]').waitFor({state:'detached'});assert.equal(await p.locator('[data-jbp-compact-hidden],[data-jbp-folded-column],[data-jbp-compact]').count(),0);
 assert.deepEqual(network,[],'zero additional network calls, including active-board integration');assert.deepEqual(errors,[]);console.log('Compact board OK: geometry, stable native nodes/events/drag, lanes, filters, diagnostics, persistence, conflicts, cleanup and zero network.');
 }finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
