function gadgetUI(page,id){
 const host=page.locator(`[data-jbp-dashboard-control][data-gadget-id="${id}"]`);
 const wrap=loc=>new Proxy(loc,{get(target,key){const member=target[key];if(typeof member!=='function')return member;if(['getByRole','getByText','locator'].includes(key))return(...args)=>wrap(member.apply(target,args));return async(...args)=>{const options=host.locator('[popover]');if(await options.count()&&!await options.evaluate(n=>n.matches(':popover-open')))await host.getByRole('button',{name:/^Параметры /}).click();return member.apply(target,args);};}});
 return wrap(host);
}
function panelUI(page){
 const raw=page.locator('#jbp-native-dashboard'),toggle=raw.locator('[data-jbp-panel-toggle]');
 const wrap=loc=>new Proxy(loc,{get(target,key){const member=target[key];if(typeof member!=='function')return member;if(['getByRole','getByText','filter','locator'].includes(key))return(...args)=>wrap(member.apply(target,args));return async(...args)=>{await raw.waitFor({state:'attached'});if(await page.locator('#jbp-dashboard-editor details').count()){const details=page.locator('#jbp-dashboard-editor details');if(await details.count()&&!await details.evaluate(n=>n.open))await details.locator('summary').click();}else if(await toggle.getAttribute('aria-expanded')!=='true'){await page.getByRole('button',{name:'JBP',exact:true}).click();await page.getByRole('button',{name:'Раскладка дашборда',exact:true}).click();}try{return await member.apply(target,args);}finally{const details=page.locator('#jbp-dashboard-editor details');await details.evaluateAll(ns=>ns.forEach(n=>n.open=false));if(await toggle.getAttribute('aria-expanded')==='true')await page.keyboard.press('Escape');}};}});
 return wrap(page.locator('#jbp-native-dashboard, #jbp-dashboard-editor'));
}
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
(async()=>{
 const root=path.resolve(__dirname,'..'),temp=fs.mkdtempSync(path.join(os.tmpdir(),'jbp-native-dashboard-')),extension=path.join(temp,'extension');fs.mkdirSync(extension);fs.mkdirSync(path.join(root,'test-output'),{recursive:true});
 for(const name of ['src','icons',...fs.readdirSync(root).filter(n=>n.endsWith('.html'))])fs.cpSync(path.join(root,name),path.join(extension,name),{recursive:true});
 const nativeFile=path.join(extension,'src/native-dashboard.js');fs.writeFileSync(nativeFile,fs.readFileSync(nativeFile,'utf8').replace(' function scan(){',' function scan(){document.documentElement.dataset.fixtureDashboardScans=String(Number(document.documentElement.dataset.fixtureDashboardScans||0)+1);'));
 const manifest=JSON.parse(fs.readFileSync(path.join(root,'manifest.json'),'utf8'));manifest.host_permissions=['https://jira.example.test/*'];fs.writeFileSync(path.join(extension,'manifest.json'),JSON.stringify(manifest));
 const context=await chromium.launchPersistentContext(path.join(temp,'profile'),{channel:process.env.JBP_TEST_CHANNEL||'chromium',headless:true,viewport:{width:1440,height:1100},args:[`--disable-extensions-except=${extension}`,`--load-extension=${extension}`],ignoreDefaultArgs:['--disable-extensions']});
 context.setDefaultTimeout(8000);
 const gadget=id=>`<div id="gadget-${id}-renderbox" class="gadget color1" data-id="${id}" style="position:absolute;left:${id%2?0:50}%;top:${id<=2?0:id<=4?300:id*300}px;width:49%;height:280px"><div class="dashboard-item-frame gadget-container"><div class="dashboard-item-header"><h2 class="dashboard-item-title" tabindex="0">Гаджет ${id}</h2><button class="maximize">Развернуть</button><button class="refresh">Обновить гаджет</button></div><div class="dashboard-item-content"><iframe title="Содержимое ${id}" src="/fixture-frame?id=${id}"></iframe></div></div></div>`;
 const html=(id,user='alice',unsupported=false)=>`<!doctype html><meta charset="utf-8"><meta name="ajs-remote-user" content="${user}"><meta name="ajs-dashboard-id" content="${id}"><title>Native Jira fixture</title><style>body{font:14px system-ui;margin:24px;background:#fff}#dashboard-content{position:relative;height:600px;width:100%}.gadget{box-sizing:border-box;border:1px solid #b3bac5;background:white}.dashboard-item-header{padding:10px;background:#f4f5f7}h2{margin:0 0 8px;font-size:17px}iframe{border:0;width:100%;height:155px}.column{float:left;width:49%;margin:0;padding:0;list-style:none}.layout{height:600px}li.gadget{height:280px}</style><h1>Дашборд команды</h1><div id="dashboard"><main><div id="dashboard-content"><div class="aui-page-header"><h1>Dashboard heading</h1><button>Dashboard tools</button></div><div class="dashboard-shim"></div>${unsupported?'<div class="unknown">Unknown dashboard</div>':`<div class="layout layout-aa"><ul class="column first"><li class="gadget" id="rep-1"></li><li class="gadget" id="rep-3"></li></ul><ul class="column second"><li class="gadget" id="rep-2"></li><li class="gadget" id="rep-4"></li></ul><ul class="column third"></ul></div>${[1,2,3,4].map(gadget).join('')}`}</div></main></div><script>
 window.guardBeforeJira=!!window.jbpNativeDashboardGuard;window.nativeDrags=0;window.nativeKeys=0;window.refreshClicks=0;window.maximizeClicks=0;
 window.addEventListener('mousedown',e=>{if(e.target.closest('.dashboard-item-header'))nativeDrags++;},true);
 window.addEventListener('keydown',e=>{if(e.target.closest('.dashboard-item-header')&&(e.key===' '||e.ctrlKey&&e.key.startsWith('Arrow')))nativeKeys++;},true);
 window.addEventListener('click',e=>{if(e.target.closest('.refresh'))refreshClicks++;if(e.target.closest('.maximize'))maximizeClicks++;});
 </script>`;
 try{
  const requests=[],errors=[];await context.route('https://**/*',route=>{const u=new URL(route.request().url());assert.equal(u.hostname,'jira.example.test');requests.push({path:u.pathname,method:route.request().method()});if(u.pathname.endsWith('/Dashboard.jspa'))return route.fulfill({contentType:'text/html',body:html(u.searchParams.get('selectPageId')||'7',u.searchParams.get('user')??'alice',u.searchParams.has('unknown'))});if(u.pathname==='/fixture-frame')return route.fulfill({contentType:'text/html',body:'<body style="font:14px system-ui;padding:15px"><p>Данные гаджета</p><input aria-label="Черновик" value="unsaved"><script>window.loaded=Date.now()</script>'});return route.fulfill({contentType:'application/json',body:'{}'});});
  const worker=context.serviceWorkers()[0]||await context.waitForEvent('serviceworker');await worker.evaluate(()=>serial(async()=>{await chrome.storage.local.set({jbpReportsV1:{baseUrl:'https://jira.example.test',queries:[],results:{},jobs:{}},jbpBoardPrefs:{daily:true,unknownSetting:42}});await syncContent();}));
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));await page.goto('https://jira.example.test/secure/Dashboard.jspa?selectPageId=7');const panel=panelUI(page);await page.getByRole('button',{name:'JBP',exact:true}).waitFor();assert.equal(await page.locator('#jbp-native-dashboard [data-jbp-panel-toggle]').getAttribute('aria-expanded'),'false');const launcher=page.getByRole('button',{name:'JBP',exact:true});assert.ok((await page.locator('#jbp-native-dashboard').boundingBox()).height<40);assert.equal(await launcher.evaluate(n=>{const r=n.getBoundingClientRect();return document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)===n.getRootNode().host;}),true,'launcher is clickable before saving any layout');await launcher.click();await page.getByRole('button',{name:'Раскладка дашборда',exact:true}).click();assert.equal(await page.locator('#jbp-native-dashboard [popover]').evaluate(n=>{const r=n.getBoundingClientRect();return document.elementFromPoint(r.left+30,r.top+30)===n.getRootNode().host;}),true,'unsaved native gadgets cannot cover the menu');await page.keyboard.press('Escape');await panel.getByRole('button',{name:'Настроить раскладку',exact:true}).waitFor();
  await page.waitForTimeout(300);
  const scansBefore=await page.evaluate(()=>Number(document.documentElement.dataset.fixtureDashboardScans));
  await page.evaluate(async()=>{const noise=document.createElement('aside');document.body.append(noise);for(let i=0;i<5;i++){noise.replaceChildren(document.createElement('span'));await new Promise(r=>setTimeout(r,120));}noise.remove();});
  await page.waitForTimeout(150);
  assert.equal(await page.evaluate(()=>Number(document.documentElement.dataset.fixtureDashboardScans)),scansBefore,'Unrelated page updates must not rescan gadget geometry');
  assert.equal(await page.evaluate(()=>guardBeforeJira),true);assert.equal(await page.locator('[data-jbp-native-layout]').count(),0);
  await page.waitForFunction(()=>[...document.querySelectorAll('iframe')].every(f=>f.contentWindow.loaded));
  const original=await page.locator('#gadget-1-renderbox').getAttribute('style');await page.evaluate(()=>{window.framesBefore=[...document.querySelectorAll('iframe')].map(f=>({node:f,win:f.contentWindow,loaded:f.contentWindow.loaded,parent:f.parentNode}));framesBefore[0].win.document.querySelector('input').value='Keep my draft';});
  const requestCount=requests.length;
  await panel.getByRole('button',{name:'Настроить раскладку',exact:true}).click();
  assert.equal(await page.getByRole('button',{name:'Сохранить',exact:true}).isVisible(),true,'Save must remain directly visible after leaving JBP');
  const toolbar=page.locator('#jbp-dashboard-editor .bar');
  assert.ok((await toolbar.boundingBox()).height<=64,'Collapsed desktop editor fits one row');
  const firstControl=page.locator('[data-gadget-id="1"]');
  const opener=firstControl.getByRole('button',{name:/^Параметры /});
  await opener.click();
  const pop=firstControl.locator('[popover]');
  assert.ok(await pop.getByRole('button',{name:'Выше Гаджет 1'}).isDisabled());
  assert.ok(await pop.evaluate(n=>n.scrollWidth<=n.clientWidth));
  await pop.getByRole('spinbutton').press('Escape');
  await pop.waitFor({state:'hidden',timeout:2000});
  assert.ok(await opener.evaluate(n=>n.matches(':focus')),'Escape restores gadget settings focus');
  const headingBox=await page.locator('#dashboard-content > .aui-page-header').boundingBox(),firstBox=await page.locator('#gadget-1-renderbox').boundingBox();assert.ok(firstBox.y>=headingBox.y+headingBox.height,'Dashboard heading must remain above the personal gadget grid');
  const control=id=>gadgetUI(page,id);
  await control(1).getByRole('combobox').selectOption('12');for(const id of [2,3,4])await control(id).getByRole('combobox').selectOption('4');
  const rects=await page.locator('[data-jbp-native-item]').evaluateAll(nodes=>nodes.map(n=>({id:n.dataset.id,x:n.getBoundingClientRect().x,y:n.getBoundingClientRect().y,width:n.getBoundingClientRect().width})));
  assert.ok(rects[0].width>rects[1].width*2.9);assert.equal(rects[1].y,rects[2].y);assert.equal(rects[2].y,rects[3].y);assert.ok(rects[0].y<rects[1].y);
  const inspectorBox=await page.locator('[data-gadget-id="4"] [popover]').boundingBox();assert.ok(inspectorBox.x>=rects[3].x-1,'Inspector follows its gadget after width changes');
  await page.evaluate(()=>window.scrollTo(0,500));const saveRect=await page.getByRole('button',{name:'Сохранить',exact:true}).boundingBox();assert.ok(saveRect.y>=0&&saveRect.y<200,'Save stays at the top while scrolling');await page.evaluate(()=>window.scrollTo(0,0));
  await page.screenshot({path:path.join(root,'test-output/native-dashboard-editor.png'),fullPage:true});
  // Height changes preserve iframe instances, native inline height and unsaved contents.
  const height=control(1).getByRole('spinbutton',{name:'Высота содержимого Гаджет 1',exact:true}),body=page.locator('#gadget-1-renderbox .dashboard-item-content');
  await height.fill('420');await height.press('Tab');assert.equal(await body.evaluate(n=>n.getBoundingClientRect().height),420);
  await height.fill('119');await control(1).getByRole('combobox').selectOption('12');await panel.getByRole('button',{name:'Сохранить',exact:true}).click();assert.equal(await height.evaluate(n=>n.validity.valid),false);await control(1).getByRole('button',{name:'Авто-высота',exact:true}).click();assert.ok(await body.evaluate(n=>n.getBoundingClientRect().height<420));
  await page.locator('#gadget-1-renderbox iframe').evaluate(n=>{n.style.height='800px';});await height.fill('300');await height.press('Tab');assert.equal(await body.evaluate(n=>n.clientHeight),300);assert.ok(await body.evaluate(n=>n.scrollHeight>=800));await body.evaluate(n=>n.scrollTop=400);assert.ok(await body.evaluate(n=>n.scrollTop>0));assert.equal(await page.locator('#gadget-1-renderbox iframe').evaluate(n=>n.style.height),'800px');
  await height.fill('420');await height.press('Tab');
  // Check with the popover still open. Closing it first masks pointer interception.
  const checkHeaders=async()=>{
   await page.waitForFunction(()=>{
    const panel=document.querySelector('[data-gadget-id="1"]').shadowRoot.querySelector('[popover]:popover-open');
    if(!panel?.style.top)return false;
    const p=panel.getBoundingClientRect();
    return [...document.querySelectorAll('.dashboard-item-header .refresh')].every(button=>{
     const r=button.getBoundingClientRect();
     return p.bottom<=r.top||p.top>=r.bottom||p.right<=r.left||p.left>=r.right;
    });
   });
  };
  await checkHeaders();
  const viewport=page.viewportSize();
  await page.setViewportSize({width:1100,height:800});await checkHeaders();
  await page.setViewportSize(viewport);await checkHeaders();
  // Native capture handlers must never receive plugin-controlled drag/keyboard gestures.
  await page.locator('#gadget-1-renderbox h2').dispatchEvent('mousedown',{bubbles:true,cancelable:true});await page.locator('#gadget-1-renderbox h2').dispatchEvent('keydown',{key:' ',bubbles:true,cancelable:true});await page.locator('#gadget-1-renderbox .maximize').dispatchEvent('click',{bubbles:true,cancelable:true});await page.locator('#gadget-1-renderbox .refresh').click();
  assert.deepEqual(await page.evaluate(()=>[nativeDrags,nativeKeys,maximizeClicks,refreshClicks]),[1,0,0,1]); // only the real refresh button's mousedown passes through
  const grip=firstControl.locator('.handle');
  await grip.press('ArrowDown');
  assert.equal(await page.locator('#gadget-1-renderbox').evaluate(n=>getComputedStyle(n).order),'1');
  await grip.press('ArrowUp');
  assert.equal(await page.locator('#gadget-1-renderbox').evaluate(n=>getComputedStyle(n).order),'0');
  await grip.hover();await page.mouse.down();
  await page.locator('[data-jbp-drag-shield]').waitFor({state:'attached'});
  await page.evaluate(()=>window.dispatchEvent(new Event('blur')));
  await page.locator('[data-jbp-drag-shield]').waitFor({state:'detached'});
  await page.mouse.up();
  // Our own handle performs a visual reorder, not a native Jira drag.
  const handle=await control(4).getByRole('button',{name:'Переместить Гаджет 4',exact:true}).boundingBox(),target=await page.locator('#gadget-2-renderbox').boundingBox();
  await page.mouse.move(handle.x+15,handle.y+10);await page.mouse.down();await page.mouse.move(target.x+target.width/2,target.y+15,{steps:6});await page.mouse.up();
  assert.ok(Number(await page.locator('#gadget-4-renderbox').evaluate(n=>getComputedStyle(n).order))<Number(await page.locator('#gadget-2-renderbox').evaluate(n=>getComputedStyle(n).order)));
  await control(4).getByRole('checkbox').check();await control(4).getByRole('button',{name:'Ниже Гаджет 4',exact:true}).click();
  await panel.getByRole('button',{name:'Сохранить',exact:true}).click();await panel.getByRole('status').filter({hasText:'Личная раскладка сохранена.'}).waitFor();
  assert.equal(requests.length,requestCount,'layout edits must not reload frames or request Jira');assert.equal(await page.evaluate(()=>framesBefore.every(f=>f.node.isConnected&&f.node.contentWindow===f.win&&f.node.parentNode===f.parent&&f.win.loaded===f.loaded)),true);assert.equal(await page.frameLocator('iframe[title="Содержимое 1"]').getByRole('textbox').inputValue(),'Keep my draft');
  const storageKey='jbpNativeDashboard:'+encodeURIComponent('https://jira.example.test')+':alice:7',saved=await worker.evaluate(key=>chrome.storage.local.get(key).then(x=>x[key]),storageKey);assert.deepEqual(saved.items.map(x=>x.id),['1','2','4','3']);assert.equal(saved.items.find(x=>x.id==='4').newRow,true);assert.equal(saved.items.find(x=>x.id==='1').height,420);
  await panel.getByRole('button',{name:'Вид Jira',exact:true}).click();await page.waitForFunction(()=>!document.querySelector('[data-jbp-native-layout]'));assert.equal(await page.locator('#gadget-1-renderbox').getAttribute('style'),original);assert.ok(await body.evaluate(n=>n.clientHeight>=800));assert.equal(await page.evaluate(()=>framesBefore.every(f=>f.win.loaded===f.loaded)),true);
  await page.locator('#gadget-1-renderbox h2').dispatchEvent('mousedown',{bubbles:true});assert.equal(await page.evaluate(()=>nativeDrags),2);
  await panel.getByRole('button',{name:'Включить личную',exact:true}).click();await page.locator('[data-jbp-native-layout]').waitFor();await page.reload();await page.locator('[data-jbp-native-layout]').waitFor();assert.equal(await body.evaluate(n=>n.clientHeight),420);assert.ok(await page.locator('#gadget-1-renderbox').evaluate(n=>Math.abs(n.getBoundingClientRect().width-n.parentNode.clientWidth)<1));
  await panel.getByRole('button',{name:'Настроить раскладку',exact:true}).click();
  assert.equal(await page.getByRole('button',{name:'Сохранить',exact:true}).isDisabled(),true,'Entering a saved layout must not mark it dirty');
  assert.equal(await page.getByText('Изменения ещё не сохранены.',{exact:true}).isVisible(),false);
  await panel.getByRole('button',{name:'Отменить',exact:true}).click();
  // Independent dashboard IDs and accounts never inherit another personal layout.
  const other=await context.newPage();await other.goto('https://jira.example.test/secure/Dashboard.jspa?selectPageId=8');await panelUI(other).getByRole('button',{name:'Настроить раскладку',exact:true}).waitFor();assert.equal(await other.locator('[data-jbp-native-layout]').count(),0);await other.goto('https://jira.example.test/secure/Dashboard.jspa?selectPageId=7&user=bob');await panelUI(other).getByRole('button',{name:'Настроить раскладку',exact:true}).waitFor();assert.equal(await other.locator('[data-jbp-native-layout]').count(),0);
  // A second tab changes storage while this draft is open: stale save must fail.
  await panel.getByRole('button',{name:'Настроить раскладку',exact:true}).click();await control(1).getByRole('combobox').selectOption('6');await worker.evaluate(async key=>{const v=(await chrome.storage.local.get(key))[key];await chrome.storage.local.set({[key]:{...v,revision:v.revision+1}});},storageKey);await panel.getByRole('status').filter({hasText:'другой вкладке'}).waitFor();await panel.getByRole('button',{name:'Сохранить',exact:true}).click();await panel.getByRole('status').filter({hasText:'Перечитайте'}).waitFor();await panel.getByRole('button',{name:'Перечитать сохранённое',exact:true}).click();await panel.getByRole('button',{name:'Настроить раскладку',exact:true}).waitFor();assert.ok(await page.locator('#gadget-1-renderbox').evaluate(n=>Math.abs(n.getBoundingClientRect().width-n.parentNode.clientWidth)<1));
  // Failed writes keep the draft and all prior data. Cancel restores the saved geometry.
  await panel.getByRole('button',{name:'Настроить раскладку',exact:true}).click();await control(1).getByRole('combobox').selectOption('8');
  await worker.evaluate(()=>{globalThis.nativeOriginalTransaction=JbpStorage.transaction;JbpStorage.transaction=async fn=>fn({set:async()=>{throw Error('fixture quota failure');}});});
  await panel.getByRole('button',{name:'Сохранить',exact:true}).click();await panel.getByRole('status').filter({hasText:'fixture quota failure'}).waitFor();assert.equal(await control(1).getByRole('combobox').inputValue(),'8');assert.equal((await worker.evaluate(key=>chrome.storage.local.get(key).then(x=>x[key]),storageKey)).items[0].width,12);
  await worker.evaluate(()=>{JbpStorage.transaction=nativeOriginalTransaction;});await panel.getByRole('button',{name:'Отменить',exact:true}).click();assert.ok(await page.locator('#gadget-1-renderbox').evaluate(n=>Math.abs(n.getBoundingClientRect().width-n.parentNode.clientWidth)<1));
  await panel.getByRole('button',{name:'Настроить раскладку',exact:true}).click();await control(1).getByRole('button',{name:'Авто-высота',exact:true}).click();assert.ok(await body.evaluate(n=>n.clientHeight<420));await panel.getByRole('button',{name:'Отменить',exact:true}).click();assert.equal(await body.evaluate(n=>n.clientHeight),420);
  // Changing the explicit URL ID while the DOM still belongs to the old dashboard is rejected.
  await page.evaluate(()=>history.pushState({},'',location.pathname+'?selectPageId=8'));await page.waitForFunction(()=>!document.querySelector('[data-jbp-native-layout]'));await panel.getByText(/Нужны пользователь/).waitFor();await page.evaluate(()=>history.pushState({},'',location.pathname+'?selectPageId=7'));await page.locator('[data-jbp-native-layout]').waitFor();
  // New nodes are included locally, removed gadgets stay in the saved profile, no automatic writes.
  const revision=await worker.evaluate(key=>chrome.storage.local.get(key).then(x=>x[key].revision),storageKey);
  await page.evaluate(markup=>{const p=document.createElement('li');p.id='rep-5';p.className='gadget';document.querySelector('.column.first').append(p);document.querySelector('#dashboard-content').insertAdjacentHTML('beforeend',markup);},gadget(5));await page.locator('#gadget-5-renderbox[data-jbp-native-item]').waitFor();assert.equal(await worker.evaluate(key=>chrome.storage.local.get(key).then(x=>x[key].revision),storageKey),revision);
  await page.evaluate(()=>{document.querySelector('#rep-2').remove();document.querySelector('#gadget-2-renderbox').remove();});await page.waitForFunction(()=>document.querySelectorAll('[data-jbp-native-item]').length===4);assert.ok((await worker.evaluate(key=>chrome.storage.local.get(key).then(x=>x[key].items),storageKey)).some(x=>x.id==='2'));
  await page.setViewportSize({width:700,height:1000});assert.equal(await page.locator('#gadget-4-renderbox').evaluate(n=>getComputedStyle(n).gridColumn),'1 / -1');await page.setViewportSize({width:1440,height:1100});
  await page.screenshot({path:path.join(root,'test-output/native-dashboard.png'),fullPage:true});
  await page.evaluate(()=>{document.querySelector('meta[name="ajs-remote-user"]').content='bob';});await page.waitForFunction(()=>!document.querySelector('[data-jbp-native-layout]'));await panel.getByRole('button',{name:'Настроить раскладку',exact:true}).waitFor();
  await other.goto('https://jira.example.test/secure/Dashboard.jspa?selectPageId=7&unknown');await panelUI(other).getByText(/Для этой разметки/).waitFor();assert.equal(await other.locator('[data-jbp-native-layout]').count(),0);
  await other.goto('https://jira.example.test/secure/Dashboard.jspa?selectPageId=7&user=');await panelUI(other).getByText(/Нужны пользователь/).waitFor();assert.equal(await other.locator('[data-jbp-native-layout]').count(),0);
  await other.goto('https://jira.example.test/secure/Dashboard.jspa');await other.locator('[data-jbp-native-layout]').waitFor();
  // Existing v1 layouts render identically and opening the page does not migrate storage.
  const legacyKey='jbpNativeDashboard:'+encodeURIComponent('https://jira.example.test')+':alice:10',legacy={version:1,revision:8,enabled:true,items:[{id:'1',width:12,newRow:false},...[2,3,4].map(id=>({id:String(id),width:4,newRow:false}))]};await worker.evaluate(({key,value})=>chrome.storage.local.set({[key]:value}),{key:legacyKey,value:legacy});const old=await context.newPage();await old.goto('https://jira.example.test/secure/Dashboard.jspa?selectPageId=10');await old.locator('[data-jbp-native-layout]').waitFor();assert.deepEqual(await worker.evaluate(key=>chrome.storage.local.get(key).then(x=>x[key]),legacyKey),legacy);const oldBoxes=await old.locator('[data-jbp-native-item]').evaluateAll(nodes=>nodes.map(n=>({w:n.getBoundingClientRect().width,y:n.getBoundingClientRect().y})));assert.ok(Math.abs((oldBoxes[0].w+16)/3-(oldBoxes[1].w+16))<1);assert.equal(oldBoxes[1].y,oldBoxes[3].y);await old.close();
  // Arbitrary rows: full-width, five fifths, then two fifths plus three fifths.
  const custom=await context.newPage();await custom.goto('https://jira.example.test/secure/Dashboard.jspa?selectPageId=9');const cp=panelUI(custom);await cp.getByRole('button',{name:'Настроить раскладку',exact:true}).waitFor();
  for(const id of [5,6,7,8])await custom.evaluate(({id,markup})=>{const p=document.createElement('li');p.id='rep-'+id;p.className='gadget';document.querySelector('.column.first').append(p);document.querySelector('#dashboard-content').insertAdjacentHTML('beforeend',markup);},{id,markup:gadget(id)});
  await custom.waitForFunction(()=>document.querySelectorAll('iframe').length===8&&[...document.querySelectorAll('iframe')].every(f=>f.contentWindow.loaded));await cp.getByRole('button',{name:'Настроить раскладку',exact:true}).click();await custom.locator('[data-gadget-id="8"]').waitFor();
  const cc=id=>gadgetUI(custom,id);for(const id of [1,2,3,4,5,6,7,8])await cc(id).getByRole('combobox').selectOption('1');
  await cp.getByRole('combobox',{name:'Колонки ряда 1',exact:true}).selectOption('5');await cc(1).getByRole('combobox').selectOption('5');await cc(7).getByRole('combobox').selectOption('2');await cc(8).getByRole('combobox').selectOption('3');await cp.getByRole('combobox',{name:'Колонки ряда 1',exact:true}).selectOption('3');
  const geometry=()=>custom.locator('[data-jbp-native-item]').evaluateAll(nodes=>nodes.map(n=>({id:n.dataset.id,x:n.getBoundingClientRect().x,y:n.getBoundingClientRect().y,w:n.getBoundingClientRect().width})).sort((a,b)=>Number(a.id)-Number(b.id)));
  const boxes=await geometry();assert.ok(boxes[0].y<boxes[1].y);assert.ok(boxes.slice(1,6).every(b=>b.y===boxes[1].y&&Math.abs(b.w-boxes[1].w)<1));assert.ok(boxes[6].y>boxes[1].y);assert.equal(boxes[6].y,boxes[7].y);assert.ok(Math.abs((boxes[6].w+16)/(boxes[7].w+16)-2/3)<0.001);
  const nc=requests.length;await custom.evaluate(()=>{window.retained=[...document.querySelectorAll('iframe')].map(n=>({n,w:n.contentWindow,t:n.contentWindow.loaded}));retained[0].w.document.querySelector('input').value='custom draft';});
  await cp.getByRole('button',{name:'Сохранить',exact:true}).click();await cp.getByRole('status').filter({hasText:'Личная раскладка сохранена.'}).waitFor();await cp.getByRole('button',{name:'Настроить раскладку',exact:true}).click();await cp.getByRole('combobox',{name:'Колонки ряда 2',exact:true}).selectOption('3');await cp.getByRole('button',{name:'Отменить',exact:true}).click();assert.deepEqual((await geometry()).map(({y,...b})=>b),boxes.map(({y,...b})=>b));await custom.screenshot({path:path.join(root,'test-output/native-dashboard-fifths.png'),fullPage:true});assert.ok(await custom.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.equal(await custom.evaluate(()=>retained.every(f=>f.n.contentWindow===f.w&&f.w.loaded===f.t)),true);assert.equal(await custom.frameLocator('iframe[title="Содержимое 1"]').getByRole('textbox').inputValue(),'custom draft');assert.equal(requests.length,nc);
  await custom.reload();await custom.locator('[data-jbp-native-layout]').waitFor();const customKey='jbpNativeDashboard:'+encodeURIComponent('https://jira.example.test')+':alice:9';const customSaved=await worker.evaluate(key=>chrome.storage.local.get(key).then(x=>x[key]),customKey);assert.equal(customSaved.version,3);assert.deepEqual(customSaved.items.map(x=>x.columns),[3,5,5,5,5,5,5,5]);
  // Reload fixture has four gadgets; missing entries remain in saved storage.
  assert.equal(customSaved.items[6].width,2);assert.equal(customSaved.items[7].width,3);
  // Edge/corner resizing is a local draft: pointer capture crosses frames, Escape/cancel roll back.
  custom.on('pageerror',e=>errors.push(e.message));await custom.setViewportSize({width:1440,height:1600});await custom.waitForFunction(()=>[...document.querySelectorAll('iframe')].every(f=>f.contentWindow.loaded));await cp.getByRole('button',{name:'Настроить раскладку',exact:true}).click();
  await custom.evaluate(()=>{window.resizeRetained=[...document.querySelectorAll('iframe')].map(n=>({n,w:n.contentWindow,t:n.contentWindow.loaded,style:n.getAttribute('style')}));resizeRetained[1].w.document.querySelector('input').value='resize draft';});const resizeRequests=requests.length;
  const edge=(id,axis)=>custom.locator(`[data-jbp-resize="${id}"]`).locator('.'+axis),widthInput=cc(2).getByRole('combobox'),heightInput=cc(2).getByRole('spinbutton');
  const beginResize=async(axis)=>{const h=edge(2,axis);await h.scrollIntoViewIfNeeded();const b=await h.boundingBox(),point={x:b.x+b.width/2,y:b.y+b.height/2};await custom.mouse.move(point.x,point.y);await custom.mouse.down();await custom.locator('[data-jbp-resize-shield]').waitFor();return point;};
  const unit=await custom.locator('#dashboard-content').evaluate(n=>(n.getBoundingClientRect().width+16)/5);
  let point=await beginResize('right');await custom.mouse.move(point.x+unit,point.y,{steps:8});await custom.mouse.up();assert.equal(await widthInput.inputValue(),'2');assert.equal(await heightInput.inputValue(),'','horizontal resizing preserves automatic height');
  const baseHeight=await custom.locator('#gadget-2-renderbox .dashboard-item-content').evaluate(n=>n.getBoundingClientRect().height);
  point=await beginResize('bottom');await custom.mouse.move(point.x,point.y+80,{steps:8});await custom.mouse.up();assert.ok(Math.abs(Number(await heightInput.inputValue())-Math.round(baseHeight+80))<=1);const resizedHeight=Number(await heightInput.inputValue());
  point=await beginResize('corner');await custom.mouse.move(point.x+unit,point.y+50,{steps:8});await custom.mouse.up();assert.equal(await widthInput.inputValue(),'3');assert.ok(Math.abs(Number(await heightInput.inputValue())-(resizedHeight+50))<=1);const cornerHeight=await heightInput.inputValue();
  point=await beginResize('right');await custom.mouse.move(point.x-3*unit,point.y,{steps:6});await custom.waitForFunction(()=>document.querySelector('[data-gadget-id="2"]').shadowRoot.querySelector('select').value==='1');await custom.keyboard.press('Escape');await custom.mouse.up();assert.equal(await widthInput.inputValue(),'3');
  point=await beginResize('right');await custom.mouse.move(point.x+2*unit,point.y,{steps:6});await custom.waitForFunction(()=>document.querySelector('[data-gadget-id="2"]').shadowRoot.querySelector('select').value==='5');assert.ok(await custom.evaluate(()=>document.querySelector('#gadget-3-renderbox').getBoundingClientRect().y>document.querySelector('#gadget-2-renderbox').getBoundingClientRect().y));await custom.keyboard.press('Escape');await custom.mouse.up();
  point=await beginResize('corner');await custom.mouse.move(point.x-unit,point.y+70,{steps:5});await custom.keyboard.press('Escape');await custom.mouse.up();assert.equal(await widthInput.inputValue(),'3');assert.equal(await heightInput.inputValue(),cornerHeight);assert.equal(await custom.locator('[data-jbp-resize-shield]').count(),0);
  point=await beginResize('bottom');await custom.mouse.move(point.x,point.y+100,{steps:4});await edge(2,'bottom').dispatchEvent('pointercancel',{pointerId:1,bubbles:true});await custom.mouse.up();assert.equal(await heightInput.inputValue(),cornerHeight);
  point=await beginResize('bottom');await custom.mouse.move(point.x,point.y+60,{steps:4});await custom.mouse.move(point.x,point.y,{steps:4});await custom.mouse.up();assert.equal(await heightInput.inputValue(),cornerHeight,'returning to the starting edge restores original size');
  await cc(2).getByRole('button',{name:'Авто-высота',exact:true}).click();point=await beginResize('bottom');await custom.mouse.move(point.x,point.y+60,{steps:4});await custom.mouse.move(point.x,point.y,{steps:4});await custom.mouse.up();assert.equal(await heightInput.inputValue(),'','returning to the origin preserves auto height');
  await edge(2,'right').press('ArrowLeft');assert.equal(await widthInput.inputValue(),'2');await edge(2,'bottom').press('Shift+ArrowDown');assert.ok(Number(await heightInput.inputValue())>=120);
  await custom.setViewportSize({width:700,height:1200});assert.equal(await edge(2,'right').isVisible(),false);assert.equal(await edge(2,'corner').isVisible(),false);assert.equal(await edge(2,'bottom').isVisible(),true);await custom.setViewportSize({width:1440,height:1600});
  assert.deepEqual(await worker.evaluate(key=>chrome.storage.local.get(key).then(x=>x[key]),customKey),customSaved,'gestures do not write storage');assert.equal(requests.length,resizeRequests);assert.equal(await custom.evaluate(()=>resizeRetained.every(f=>f.n.isConnected&&f.n.contentWindow===f.w&&f.w.loaded===f.t&&f.n.getAttribute('style')===f.style)),true);assert.equal(await custom.frameLocator('iframe[title="Содержимое 2"]').getByRole('textbox').inputValue(),'resize draft');assert.equal(await custom.evaluate(()=>nativeDrags),0);
  const finalHeight=Number(await heightInput.inputValue());await cp.getByRole('button',{name:'Сохранить',exact:true}).click();await cp.getByRole('status').filter({hasText:'Личная раскладка сохранена.'}).waitFor();const resized=await worker.evaluate(key=>chrome.storage.local.get(key).then(x=>x[key]),customKey);assert.equal(resized.items[1].width,2);assert.equal(resized.items[1].height,finalHeight);assert.equal(resized.revision,customSaved.revision+1);assert.equal(await custom.locator('[data-jbp-resize]').count(),0);
  await custom.reload();await custom.locator('[data-jbp-native-layout]').waitFor();await cp.getByRole('button',{name:'Настроить раскладку',exact:true}).click();assert.equal(await widthInput.inputValue(),'2');assert.equal(Number(await heightInput.inputValue()),finalHeight);point=await beginResize('right');await custom.mouse.move(point.x-unit,point.y,{steps:4});await custom.mouse.up();await cp.getByRole('button',{name:'Отменить',exact:true}).click();await cp.getByRole('button',{name:'Настроить раскладку',exact:true}).click();assert.equal(await widthInput.inputValue(),'2');
  point=await beginResize('bottom');await custom.mouse.move(point.x,point.y+60,{steps:4});await custom.evaluate(()=>window.dispatchEvent(new Event('blur')));await custom.mouse.up();assert.equal(Number(await heightInput.inputValue()),finalHeight);assert.equal(await custom.locator('[data-jbp-resize-shield]').count(),0);
  point=await beginResize('right');await custom.mouse.move(point.x+unit,point.y,{steps:4});await edge(2,'right').evaluate(n=>n.releasePointerCapture(1));await custom.mouse.move(point.x+unit+5,point.y);await custom.mouse.up();assert.equal(await widthInput.inputValue(),'2');assert.equal(await custom.locator('[data-jbp-resize-shield]').count(),0);
  await custom.screenshot({path:path.join(root,'test-output/native-dashboard-resize.png'),fullPage:true});
  point=await beginResize('bottom');await custom.mouse.move(point.x,point.y+60,{steps:4});await custom.evaluate(()=>{document.querySelector('#gadget-2-renderbox').remove();document.querySelector('#rep-2').remove();});await custom.mouse.up();await custom.locator('[data-jbp-resize-shield]').waitFor({state:'detached'});await cp.locator('li[data-id="2"]').waitFor({state:'detached'});assert.deepEqual(await worker.evaluate(key=>chrome.storage.local.get(key).then(x=>x[key]),customKey),resized);
  await custom.setViewportSize({width:390,height:844});
  const editor=custom.locator('#jbp-dashboard-editor');
  assert.equal(await editor.getByRole('button',{name:'Сохранить',exact:true}).isVisible(),true);
  assert.equal(await editor.evaluate(n=>n.shadowRoot.querySelector('.bar').scrollWidth<=n.clientWidth),true,'editor actions fit narrow screens');
  await custom.screenshot({path:path.join(root,'test-output/native-dashboard-editor-mobile.png')});
  await editor.getByRole('button',{name:'Отменить',exact:true}).click();
  await editor.getByRole('status').filter({hasText:'Изменения отменены.'}).waitFor();
  await editor.getByRole('button',{name:'Закрыть сообщение'}).click();
  assert.equal(await editor.isVisible(),false,'finished editor leaves no persistent toolbar');
  assert.equal(await custom.locator('#jbp-native-dashboard .bar .status').textContent(),'Применена ваша личная раскладка.');
  assert.equal(requests.filter(x=>x.path.startsWith('/rest/')||x.method!=='GET').length,0,'no Jira API or layout writes');assert.deepEqual(await worker.evaluate(()=>chrome.storage.local.get('jbpBoardPrefs').then(x=>x.jbpBoardPrefs)),{daily:true,unknownSetting:42});assert.deepEqual(errors,[]);
  console.log('Native dashboard browser OK: real early MAIN guard, personal grid/drag/keyboard/rows, edge/corner resize, snapping, cancellation and capture loss, iframe identity and drafts, zero API, persistence, account/dashboard isolation, conflict, new/missing gadgets, unsupported DOM, responsive view and restoration.');
 }finally{await context.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
