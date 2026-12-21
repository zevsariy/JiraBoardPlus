const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch();
 try {
  const page=await browser.newPage();
  page.on('pageerror',console.error);
  page.setDefaultTimeout(3000);
  let count=0,fieldRequests=0;
  await page.route('**/*',route=>{
    if(route.request().isNavigationRequest()) return route.fulfill({contentType:'text/html',body:`
      <table id="ghx-swimlane-table"><tbody><tr><td><input name="name"><textarea id="ghx-swimlane-jql-create"></textarea><input type="submit"></td></tr></tbody></table>
      <script>
      let db={};
      window.chrome ??= {}; window.chrome.runtime={sendMessage:async msg=>{
        if(msg.type!=='swimlaneProfile'||msg.board!=='4')throw Error('wrong board');
        if(msg.profile)db=structuredClone(msg.profile);
        return {ok:true,data:db.saved?structuredClone(db):null};
      }};
      const body=document.querySelector('tbody'),nameInput=document.querySelector('input'),query=document.querySelector('textarea');
      document.querySelector('[type=submit]').onclick=()=>{
        const row=body.insertRow();
        row.className='aui-restfultable-readonly';
        Object.assign(row.dataset,{id:'77',name:nameInput.value,query:query.value});
        row.insertCell().textContent=nameInput.value;
        const cell=row.insertCell();
        cell.dataset.fieldName='query';
        cell.textContent=query.value;
        cell.onclick=()=>{
          if(cell.querySelector('textarea'))return;
          cell.innerHTML='<textarea id="ghx-swimlane-jql-77"></textarea><input type="submit">';
          cell.lastChild.onclick=event=>{
            event.stopPropagation();
            cell.textContent=row.dataset.query=cell.firstChild.value;
          };
        };
        nameInput.value=query.value='';
      };
      </script>`});
    if(route.request().url().endsWith('/field')){
      fieldRequests++;
      return route.fulfill({json:[{id:'customfield_8',name:'Parent Link'},{id:'summary',name:'Summary'}]});
    }
    assert.match(route.request().url(),/rest\/api\/2\/search$/);
    const issues=Array.from({length:Math.min(2,++count)},(_,i)=>({id:String(i),key:'QA-'+(i+1),fields:{components:[{id:'4',name:'Payments'}]}}));
    return route.fulfill({json:{issues,total:issues.length,startAt:0}});
  });
  await page.goto('https://jira.example/secure/RapidView.jspa?rapidView=4&tab=swimlanes');
  for(const name of ['swimlanes-core','swimlanes'])await page.addScriptTag({path:'src/'+name+'.js'});
  await page.locator('summary').press('Enter');
  assert.equal(fieldRequests,0);
  await page.getByText('Выбрать поле').click();
  const picker=page.getByLabel('Поле связи из Jira');
  await picker.selectOption({label:'Parent Link · customfield_8'});
  assert.equal(await page.locator('#jbp-parent-id').inputValue(),'customfield_8');
  await picker.selectOption({label:'Ввести ID вручную'});
  await page.getByText('Выбрать поле').click();
  await picker.waitFor({state:'visible'});
  assert.equal(fieldRequests,1);
  assert.equal(await picker.inputValue(),'customfield_8');
  await page.locator('#jbp-source').selectOption('components');
  await page.locator('#jbp-lanes input').first().fill('project = QA');
  assert.equal(count,0);
  const preview=page.getByText('Предпросмотр'),apply=page.getByText('Применить к общей доске');
  await preview.click();
  await page.getByText(/Добавить · Payments/).waitFor();
  await apply.click();
  await page.getByText(/Изменено строк/).waitFor();
  await page.locator('tr[data-id]').evaluate(e=>e.dataset.name='Manual');
  await preview.click();
  await page.getByText(/Обновить · Manual/).waitFor();
  await apply.click();
  await page.getByText(/Изменено строк/).waitFor();
  await preview.click();
  await page.getByText(/Без изменений · Manual/).waitFor();
  assert.equal(await apply.isDisabled(),true);
  assert.equal(count,3);
  assert.equal(await page.locator('tr[data-id]').count(),1);
 } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
