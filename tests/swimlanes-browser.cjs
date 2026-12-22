const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch();
 try {
  const page=await browser.newPage({reducedMotion:'reduce'});
  const capture=async (name,selector)=>{
    if(process.env.JBP_CAPTURE)await page.locator(selector).screenshot({path:'test-output/lanes-'+name+'.png'});
  };
  const fits=async selector=>assert.ok(await page.locator(selector).evaluate(e=>e.scrollWidth<=e.clientWidth+1));
  page.on('pageerror',console.error);
  page.setDefaultTimeout(3000);
  let count=0,fieldRequests=0,empty=false,transfer=false;
  await page.route('**/*',route=>{
    if(route.request().isNavigationRequest()) return route.fulfill({contentType:'text/html',body:`
      <style>body{font:14px "Segoe UI",sans-serif}</style><table id="ghx-swimlane-table"><tbody><tr><td><input name="name"><textarea id="ghx-swimlane-jql-create"></textarea><input type="submit"></td></tr></tbody></table>
      <script>
      let db={};
      window.chrome ??= {}; window.chrome.runtime={sendMessage:async msg=>{
        if(msg.type!=='swimlaneProfile'||msg.board!=='4')throw Error('wrong board');
        if(msg.op)return {ok:true,data:null};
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
    if(transfer){
      const issues=[1,2,3].map(i=>({id:String(i),key:'QA-'+i,fields:{components:[{id:i===3?'5':'4',name:'Group'}]}}));
      return route.fulfill({json:{issues,total:3,startAt:0}});
    }
    const issues=empty?[]:Array.from({length:Math.min(2,++count)},(_,i)=>({id:String(i),key:'QA-'+(i+1),fields:{components:[{id:'4',name:'Payments'}]}}));
    return route.fulfill({json:{issues,total:issues.length,startAt:0}});
  });
  await page.goto('https://jira.example/secure/RapidView.jspa?rapidView=4&tab=swimlanes');
  for(const name of ['jira-ui','swimlanes-core','swimlanes'])await page.addScriptTag({path:'src/'+name+'.js'});
  const rules=page.getByText('Настроить правила',{exact:true});
  // Host shortcuts can suppress the native dialog cancel action.
  await page.evaluate(()=>document.addEventListener('keydown',e=>{
    if(e.key==='Escape')e.preventDefault();
  }));
  await rules.click();
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('dialog').isVisible(),false);
  assert.equal(await rules.evaluate(e=>document.activeElement===e),true);
  await rules.press('Enter');
  await capture('rules','dialog');
  for(const width of [390,768,1440]){
    await page.setViewportSize({width,height:700});
    await fits('.jbp-body');
    await fits('#jbp-lanes');
  }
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
  await page.locator('#jbp-root-jql').fill('project = QA');
  assert.equal(count,0);
  const apply=page.locator('dialog button').filter({hasText:'Применить'});
  await page.locator('dialog').getByText('Проверить изменения').click();
  await page.getByText(/Добавить · Payments/).waitFor();
  await page.getByRole('checkbox',{name:/Добавить/}).uncheck();
  assert.equal(await apply.isHidden(),true);
  await page.getByRole('checkbox',{name:/Добавить/}).check();
  assert.equal(await apply.innerText(),'Применить (1)');
  assert.equal(await page.locator('.results details').evaluate(el=>el.open),false);
  await apply.click();
  await page.locator('#jbp-lanes').getByText(/Изменено строк/).waitFor();
  await page.locator('tr[data-id]').evaluate(e=>e.dataset.name='Manual');
  await page.locator('#jbp-lanes').getByText('Проверить изменения').click();
  await page.getByText(/Обновить · Manual/).waitFor();
  await capture('changes','dialog');
  assert.equal(await page.getByText('К правилам',{exact:true}).isVisible(),true);
  await page.locator('.results summary').first().click();
  await page.getByText('Скрыть JQL',{exact:true}).waitFor({timeout:2000});
  await page.getByText('Скрыть JQL',{exact:true}).click();
  await page.getByText('Показать JQL',{exact:true}).first().waitFor();

  assert.match(await page.locator('.results').innerText(),/QA-2/);
  await apply.click();
  await page.locator('#jbp-lanes').getByText(/Изменено строк/).waitFor();
  await page.locator('#jbp-lanes').getByText('Проверить изменения').click();
  await page.getByText(/Без изменений · Manual/).waitFor();
  assert.equal(await apply.isHidden(),true);
  await page.keyboard.press('Escape');
  await capture('bar','#jbp-lanes');
  assert.ok(await page.locator('#jbp-lanes [role=status]').evaluate(el=>getComputedStyle(el).flexGrow==='0'));
  await page.getByText('Правила',{exact:true}).click();
  await page.locator('#jbp-root-jql').fill('changed');
  await page.getByText('Отмена',{exact:true}).click();
  await page.getByText('Правила',{exact:true}).click();
  assert.equal(await page.locator('#jbp-root-jql').inputValue(),'project = QA');
  await page.keyboard.press('Escape');
  await page.addStyleTag({content:'body{--ds-border:#454f59;--ds-background-information:#09326c;--ds-text-information:#cce0ff;--ds-text:#eee;--ds-text-subtle:#bbb;--ds-surface-overlay:#22272b;--ds-background-input:#282e33;--ds-link:#85b8ff;background:#1d2125;color-scheme:dark}'});
  await page.setViewportSize({width:390,height:650});
  await page.getByText('Расписание',{exact:true}).click();
  await fits('.jbp-body');
  await capture('timer','dialog');
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('dialog').isVisible(),false);
  assert.equal(count,3);
  assert.equal(await page.locator('tr[data-id]').count(),1);
  empty=true;
  await page.locator('tr[data-id]').evaluate(row=>{
    const button=document.createElement('button');
    button.className='aui-restfultable-delete';
    row.insertCell().append(button);
    button.onclick=()=>{
      if(document.querySelector('dialog[open]'))throw Error('Jira confirmation blocked');
      const confirm=document.createElement('button');
      confirm.textContent='Confirm Jira';
      confirm.onclick=()=>{row.remove();confirm.remove();};
      document.body.append(confirm);
    };
  });
  await page.locator('#jbp-lanes').getByText('Проверить изменения').click();
  const remove=page.getByRole('checkbox',{name:/Удалить/});
  await remove.waitFor();
  assert.equal(await remove.isChecked(),false);
  assert.equal(await apply.isHidden(),true);
  await remove.check();
  await apply.click();
  await page.getByText('Confirm Jira').click();
  await page.locator('tr[data-id]').waitFor({state:'detached'});
  await page.locator('#jbp-lanes').getByText(/0 групп/).waitFor();
  transfer=true;
  await page.evaluate(()=>{
    db.saved={};
    for(const [id,name,keys] of [['4','Витрина','QA-1'],['5','Покупки','QA-2, QA-3']]){
      const row=document.querySelector('tbody').insertRow();
      row.className='aui-restfultable-readonly';
      Object.assign(row.dataset,{id,name,query:'"Epic Link" in ('+keys+')'});
      row.insertCell().textContent=name;
      db.saved['component-'+id]={...row.dataset};
    }
  });
  await page.setViewportSize({width:1100,height:740});
  await page.locator('#jbp-lanes').getByText('Проверить изменения').click();
  await page.getByText('QA-2 · Покупки → Витрина').waitFor();
  assert.equal(await apply.innerText(),'Применить (2)');
  await capture('move','dialog');
  await page.getByRole('checkbox',{name:/Витрина/}).uncheck();
  assert.equal(await page.locator('[data-moves]').isVisible(),false);
  assert.equal(await apply.innerText(),'Применить (1)');
 } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
