const {chromium}=require('playwright');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const assert=require('node:assert/strict');

(async()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'jbp-lane-schedule-'));
  const ext=path.join(dir,'extension');
  fs.mkdirSync(ext);
  for(const name of ['src','icons','settings.html','popup.html','onboarding.html'])fs.cpSync(name,path.join(ext,name),{recursive:true});
  const base='https://jira.example.com';
  fs.writeFileSync(path.join(ext,'manifest.json'),JSON.stringify({...require('../manifest.json'),host_permissions:[base+'/*']}));
  const context=await chromium.launchPersistentContext(path.join(dir,'profile'),{
    channel:'chromium',headless:true,ignoreDefaultArgs:['--disable-extensions'],
    args:['--disable-extensions-except='+ext,'--load-extension='+ext]
  });
  try {
    context.setDefaultTimeout(5000);
    const worker=context.serviceWorkers()[0]||await context.waitForEvent('serviceworker');
    const config={components:true,jql:'project = QA',field:'',openRoots:false,activeOnly:false};
    const key='jbpSwimlanes:'+base+':4',timer='jbpLaneTimer:'+base+':4';
    await worker.evaluate(async({base,key,config})=>{
      await chrome.storage.local.set({jbpReportsV1:{baseUrl:base,queries:[],results:{},jobs:{}},
        [key]:{config,saved:{'component-4':{id:'7',name:'Original',query:'"Epic Link" in (QA-1)'}}}});
      await serial(syncContent);
      self.searches=0;
      self.fetch=async url=>{
        if(url!==base+'/rest/api/2/search')throw Error('unexpected URL');
        self.searches++;
        return Response.json({total:1,startAt:0,issues:[{id:'2',key:'QA-2',fields:{components:[{id:'4',name:'Default'}]}}]});
      };
    },{base,key,config});
    await context.route(base+'/**',route=>route.fulfill({contentType:'text/html',body:`
      <table id="ghx-swimlane-table">
      <tr><td><textarea id="ghx-swimlane-jql-create"></textarea></td></tr>
      <tr class="aui-restfultable-readonly" data-id="7" data-name="Manual" data-query='"Epic Link" in (QA-1)'>
      <td data-field-name="query">old</td></tr></table>
      <script>
      const cell=document.querySelector('[data-field-name]');
      cell.onclick=()=>{
        cell.onclick=null;
        cell.innerHTML='<textarea id="ghx-swimlane-jql-7"></textarea><input type="submit">';
        cell.lastChild.onclick=()=>{
          cell.textContent=cell.parentElement.dataset.query=cell.firstChild.value;
        };
      };
      </script>`}));
    const page=await context.newPage();
    await page.goto(base+'/secure/RapidView.jspa?rapidView=4&tab=swimlanes');
    await page.getByText('Расписание',{exact:true}).click();
    await page.getByText('Автообновление выключено',{exact:true}).waitFor();
    const save=page.getByText('Сохранить расписание');
    assert.equal(await save.isDisabled(),true);
    await page.locator('#jbp-lane-time').selectOption('60');
    assert.equal(await save.isEnabled(),true);
    await page.getByText('Сохранить расписание').click();
    await page.getByText(/Расписание сохранено/).waitFor();
    assert.equal(await worker.evaluate(()=>self.searches),0);
    assert.equal(await page.locator('dialog[open]').count(),0);
    await page.getByText('Расписание',{exact:true}).click();
    await page.locator('#jbp-lane-time').selectOption('0');
    await page.keyboard.press('Escape');
    await page.getByText('Расписание',{exact:true}).click();
    assert.equal(await page.locator('#jbp-lane-time').inputValue(),'60');
    assert.equal(await save.isDisabled(),true);
    await page.close();
    // The worker can navigate its blank tab before Playwright emits "page".
    // Observe committed URLs (including fragments) in Chrome before arming the alarm.
    // Count document requests separately: reloading the same URL is not a URL change.
    const documents=[];
    context.on('request',request=>{
      if(request.resourceType()==='document'&&request.url().startsWith(base+'/'))documents.push(request.url());
    });
    const completed=context.waitForEvent('page',{timeout:6000}).then(task=>
      task.isClosed()?undefined:task.waitForEvent('close',{timeout:8000}));
    const alarm=await worker.evaluate(async ({timer,base})=>{
      self.openedBoards=[];
      chrome.tabs.onUpdated.addListener((_id,change)=>{
        if(change.url?.startsWith(base+'/'))self.openedBoards.push(change.url);
      });
      const alarm=await chrome.alarms.get(timer);
      await chrome.alarms.create(timer,{when:Date.now()+150});
      return alarm;
    },{timer,base});
    assert.equal(alarm.periodInMinutes,60);
    await completed;
    // Jira 11 sends unknown fragments to ManageRapidViews instead of the board.
    const expected=[base+'/secure/RapidView.jspa?rapidView=4&tab=swimlanes'];
    assert.deepEqual(documents,expected);
    assert.deepEqual(await worker.evaluate(()=>self.openedBoards),expected);
    const result=await worker.evaluate(async({key,timer})=>{
      const data=await chrome.storage.local.get([key,'result:'+timer]);
      return [data[key].saved['component-4'],data['result:'+timer],self.searches];
    },{key,timer});
    assert.equal(result[0].name,'Manual',JSON.stringify(result));
    assert.equal(result[0].query,'"Epic Link" in (QA-2)');
    assert.equal(result[2],1);
  } finally {await context.close();fs.rmSync(dir,{recursive:true,force:true});}
})().catch(error=>{console.error(error);process.exitCode=1;});
