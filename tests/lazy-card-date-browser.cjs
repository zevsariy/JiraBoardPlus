const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch({headless:true});try{
 const page=await browser.newPage(),errors=[];let requests=0;page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',r=>{
  if(r.request().resourceType()==='document')return r.fulfill({contentType:'text/html',body:'<div id="ghx-pool"><div class="ghx-issue" data-issue-key="D-1">Task</div></div>'});
  if(r.request().url().includes('/tis/'))return r.fulfill({contentType:'application/json',body:JSON.stringify({multiVisitBehavior:'last',table:{header:{valueColumns:[{id:'1',value:'Doing'}]},body:{rows:[{headerColumns:[{id:'issuekey',value:'D-1'}],valueColumns:[{id:'1',raw:'3600000'}]}]}}})});
  assert.match(r.request().url(),/\/rest\/api\/2\/issue\/D-1\?/);requests++;
  return r.fulfill({contentType:'application/json',body:JSON.stringify({key:'D-1',fields:{created:'2026-01-01T00:00:00Z',updated:'2026-01-01T00:00:00Z',duedate:'2020-01-01',status:{id:'1',name:'Doing'},issuetype:{name:'Task'}},changelog:{startAt:0,total:0,histories:[]}})});
 });
 await page.goto('https://jira.example/secure/RapidBoard.jspa?rapidView=1');
 await page.addScriptTag({content:`
  globalThis.snapshot=Date.parse('2026-12-01T12:34:56Z');Date.now=()=>snapshot;
  globalThis.dateCalls=0;globalThis.originalLocale=Date.prototype.toLocaleString;globalThis.originalTime=Date.prototype.toLocaleTimeString;
  for(const name of ['toLocaleString','toLocaleTimeString']){const original=Date.prototype[name];Date.prototype[name]=function(...args){dateCalls++;return original.apply(this,args);};}
  globalThis.prefs={visuals:true,age:true,source:'jira',daily:false,scope:false,summary:false,nativeRefreshMode:'manual',nativeRefreshPauseHidden:false};
  globalThis.listeners=[];globalThis.chrome={runtime:{onMessage:{addListener:fn=>listeners.push(fn)},sendMessage:async m=>({ok:true,data:m.type==='controlRulesGet'?[]:prefs})}};
  globalThis.change=patch=>{prefs={...prefs,...patch};listeners.forEach(fn=>fn({type:'boardPrefsChanged',prefs}));};
 `});
 for(const name of ['work-calendar-core','board-core','control-core','active-board']){if(name==='active-board')await page.addScriptTag({content:`globalThis.historyCalculations=0;const calculate=JbpBoard.jiraTimes;JbpBoard.jiraTimes=(...args)=>{historyCalculations++;return calculate(...args);};`});await page.addScriptTag({path:`src/${name}.js`});}
 const age=page.locator('button.age');await age.waitFor();
 assert.equal(await page.evaluate(()=>historyCalculations),1,'A fetched history must be calculated once, not again during its first draw');
 assert.equal(await page.evaluate(()=>dateCalls),0,'Rendering a card must not localize an unopened tooltip timestamp');
 const expected=await page.evaluate(()=>originalLocale.call(new Date(snapshot)));
 await age.focus();await page.locator('[data-jbp-tooltip]').waitFor();
 assert.ok((await page.locator('[data-jbp-tooltip] p').textContent()).includes(expected));
 assert.equal(await page.evaluate(()=>dateCalls),1);
 await page.keyboard.press('Escape');await age.click();await page.locator('[data-jbp-tooltip]').waitFor();
 assert.equal(await page.evaluate(()=>dateCalls),1,'Reopening the same tooltip reuses its description');
 await page.keyboard.press('Escape');await page.mouse.move(1100,600);await age.evaluate(node=>node.blur());await page.evaluate(()=>change({agePopup:false}));
 await page.waitForFunction(()=>!document.querySelector('[data-jbp-card]').shadowRoot.querySelector('.age').hasAttribute('aria-expanded'));
 assert.equal(await page.evaluate(()=>dateCalls),1,'Disabling popups does not eagerly format native titles');
 await age.hover();assert.ok((await age.getAttribute('title')).includes(expected));await age.focus();assert.ok((await age.getAttribute('title')).includes(expected));assert.equal(await page.locator('[data-jbp-tooltip]').count(),0);
 assert.equal(await page.evaluate(()=>dateCalls),2);assert.equal(requests,1);
 // A stationary pointer can enter the new risk badge when it replaces age.
 // Keep it outside the card while measuring rendering before the first focus.
 await page.mouse.move(1100,600);
 await age.evaluate(node=>node.blur());
 await page.evaluate(()=>{change({age:false});listeners.forEach(fn=>fn({type:'controlRulesChanged',rules:[{name:'Late',metric:'dueDays',op:'lt',value:0,color:'#ff0000'}]}));});
 const risk=page.locator('button.risk');await risk.waitFor();assert.equal(await page.evaluate(()=>dateCalls),2);
 await risk.focus();await page.locator('[data-jbp-tooltip]').waitFor();assert.ok((await page.locator('[data-jbp-tooltip] p').textContent()).includes(expected));
 assert.equal(await page.evaluate(()=>dateCalls),3);assert.equal(requests,2);assert.deepEqual(errors,[]);
 await page.keyboard.press('Escape');await page.mouse.move(1100,600);await page.evaluate(()=>change({age:true,source:'timepiece',agePopup:true}));
 await page.getByRole('button',{name:'1 ч',exact:true}).waitFor();assert.equal(await page.evaluate(()=>dateCalls),3,'Timepiece response does not localize its timestamp eagerly');
 const time=await page.evaluate(()=>originalTime.call(new Date(snapshot)));
 await age.focus();await page.locator('[data-jbp-tooltip]').waitFor();assert.ok((await page.locator('[data-jbp-tooltip] p').textContent()).includes(time));
 assert.equal(await page.evaluate(()=>dateCalls),4);assert.deepEqual(errors,[]);
 console.log('Card dates: no eager localization, exact snapshot, popup/focus/native title, reuse and risk tooltip passed.');
 }finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
