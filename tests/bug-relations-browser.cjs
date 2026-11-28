const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch({channel:process.env.JBP_TEST_CHANNEL||'chromium',headless:true});try{
 const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[],calls=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(7000);
 const ago=n=>new Date(Date.now()-n*86400000).toISOString();
 const statuses=[{id:'1',name:'Todo'},{id:'2',name:'Doing'},{id:'3',name:'Done',statusCategory:{key:'done'}},{id:'4',name:'Blocked'}];
 function issue(key,type,status,changes,partial=false){return{key,fields:{summary:'Демо '+key,created:ago(20),status:statuses.find(s=>s.id===status),issuetype:{name:type},assignee:null,issuelinks:status==='4'?[{type:{inward:'is blocked by'},inwardIssue:{key:'DEMO-2',fields:{status:{name:'Done'}}}}]:[]},changelog:{startAt:0,total:partial?50:changes.length,histories:changes.map(([days,from,to])=>({created:ago(days),items:[{field:'status',from,to}]}))}};}
 const feature=issue('DEMO-10','Feature','2',[]),epic=issue('DEMO-11','Epic','2',[]),bug=issue('DEMO-1','Bug','2',[]),closed=issue('DEMO-2','Bug','3',[[2,'2','3']]),outside=issue('DEMO-3','Bug','2',[]);
 feature.fields.parent={key:'DEMO-11'};bug.fields.parent={key:'DEMO-10'};bug.fields.issuelinks=[{type:{id:'7',name:'relates to'},outwardIssue:{key:'DEMO-11'}}];closed.fields.customfield_42='DEMO-11';outside.fields.parent={key:'OUT-1'};const issues=[feature,epic,bug,closed,outside];

 await page.route('**/*',async route=>{const u=new URL(route.request().url());assert.equal(u.origin,'https://jira.example.com');let data;
  if(u.pathname.includes('/rest/')){calls.push(u.pathname+u.search);
   if(u.pathname.endsWith('/board'))data={startAt:0,isLast:true,values:[{id:1,name:'Product',type:'scrum'},{id:2,name:'Support',type:'kanban'}]};
   else if(u.pathname.endsWith('/configuration'))data={name:'Demo',filter:{id:99},estimation:{type:'issueCount'},columnConfig:{columns:[]}};
   else if(u.pathname.endsWith('/status'))data=statuses;
   else if(u.pathname.endsWith('/search'))data={startAt:0,total:issues.length,issues};
   else if(u.pathname.endsWith('/sprint'))data={startAt:0,isLast:true,values:[{id:21,name:'Sprint 1',state:'closed',completeDate:ago(15)},{id:22,name:'Sprint 2',state:'closed',completeDate:ago(2)}]};
   else throw Error('Unexpected API '+u.pathname);
   return route.fulfill({contentType:'application/json',body:JSON.stringify(data)});
  }
  const f=path.join(__dirname,'..',u.pathname.slice(1));return route.fulfill({body:fs.readFileSync(f),contentType:f.endsWith('.js')?'application/javascript':f.endsWith('.css')?'text/css':f.endsWith('.svg')?'image/svg+xml':'text/html'});
 });
 await page.addInitScript(()=>{const state=JSON.parse(localStorage.getItem('fixture-state')||'null')||{jbpBoardPrefs:{workStatusNames:'Doing',doneStatusNames:'Done',doneCategory:true,blockedStatusNames:'Blocked',unblockingStatusNames:'Done'}},listeners=[];globalThis.chrome={storage:{local:{get:async k=>({[k]:state[k]}),set:async v=>{if(globalThis.failStorage)throw Error('Хранилище недоступно');Object.assign(state,v);globalThis.savedState=state;localStorage.setItem('fixture-state',JSON.stringify(state));}},onChanged:{addListener:f=>listeners.push(f),removeListener:f=>{const i=listeners.indexOf(f);if(i>=0)listeners.splice(i,1);}}},runtime:{sendMessage:async m=>{if(m.type==='networkBudget')return {ok:true,data:{bypass:true}};if(m.type==='connectionGet')return{ok:true,data:{baseUrl:'https://jira.example.com',project:'DEMO'}};if(m.type==='aiGet')return{ok:true,data:{enabled:true,board:true,sprint:true,endpoint:'https://llm.example/v1',model:'demo'}};if(m.type==='aiAnalyze'){globalThis.aiPayload=JSON.parse(m.payload);return{ok:true,data:{text:'Проверьте DEMO-3'}};}if(m.type==='sprintStore')return{ok:true,data:{mode:'auto',statusRules:state.jbpBoardPrefs}};return{ok:true};}}};});
 await page.goto('https://jira.example.com/metrics.html');await page.locator('#board').fill('support');await page.locator('#board').press('Enter');await page.locator('#flow-data').waitFor({state:'visible'});

 await page.locator('[data-widget="cycle"] svg').waitFor();
 assert.equal(await page.locator('[data-widget="cfd"] svg').count(),1);
 const initialCalls=calls.length;
 const widget=page.locator('[data-widget="bug-relations"]'),key='jbpDashboard:'+encodeURIComponent('https://jira.example.com')+':2:analytics';
 const apply=()=>widget.getByRole('button',{name:'Применить связи',exact:true}).click();
 assert.match(await widget.textContent(),/Со связью с выбранными фичами\/Epic: 1/);
 await page.locator('#metric-bugs-links').selectOption(['id:7']);await apply();await page.waitForFunction(key=>savedState[key]?.bugs.links[0]==='id:7',key);
 await page.locator('#metric-bugs-target').fill('DEMO-11');await apply();await page.waitForFunction(key=>savedState[key].bugs.targetKey==='DEMO-11',key);
 assert.equal(await widget.locator('table a').count(),1);await widget.locator('table details summary').click();assert.match(await widget.locator('table details').textContent(),/Родительская иерархия: DEMO-1 → DEMO-10 → DEMO-11; relates to/);
 await widget.locator('table tr').nth(1).getByRole('button',{name:'1',exact:true}).first().click();assert.match(await page.locator('#flow-drill-title').textContent(),/DEMO-11/);assert.equal(calls.length,initialCalls);
 await page.locator('#metric-bugs-field').fill('customfield_42');await apply();await widget.getByText(/Поле Epic Link изменено/).waitFor();assert.equal(calls.length,initialCalls,'Saving field must not fetch');
 await page.locator('#flow-refresh').click();await page.locator('#flow-data').waitFor({state:'visible'});await page.waitForFunction(()=>!document.querySelector('[data-widget="bug-relations"]').textContent.includes('Поле Epic Link изменено'));
 assert.equal(calls.length,initialCalls+3);assert.ok(calls.some(s=>s.includes('customfield_42')));assert.match(await widget.textContent(),/Со связью с выбранными фичами\/Epic: 2/);
 await page.getByRole('textbox',{name:'Название представления'}).fill('Epic bugs');await page.getByRole('button',{name:'Сохранить вид',exact:true}).click();await page.locator('#analytics-view option').filter({hasText:'Epic bugs'}).waitFor({state:'attached'});
 await page.locator('#metric-bugs-parents').uncheck();await apply();await page.waitForFunction(key=>savedState[key].bugs.parents===false,key);await page.locator('#analytics-view').selectOption('0');await page.waitForFunction(key=>savedState[key].bugs.parents===true,key);
 const beforeFailure=await page.evaluate(key=>JSON.stringify(savedState[key]),key);await page.evaluate(()=>globalThis.failStorage=true);await page.locator('#metric-bugs-target').fill('DEMO-10');await apply();await widget.locator('.analytics-bugs-error').filter({hasText:'Хранилище недоступно'}).waitFor();assert.equal(await page.evaluate(key=>JSON.stringify(savedState[key]),key),beforeFailure);await page.evaluate(()=>globalThis.failStorage=false);
 await page.reload();await page.locator('#board').fill('support');await page.locator('#board').press('Enter');await widget.waitFor();assert.equal(await page.locator('#metric-bugs-target').inputValue(),'DEMO-11');assert.equal(await page.locator('#metric-bugs-field').inputValue(),'customfield_42');assert.match(await widget.textContent(),/Со связью с выбранными фичами\/Epic: 2/);
 const beforeExport=calls.length;const dl=page.waitForEvent('download');await page.locator('#flow-export').click();const payload=JSON.parse(fs.readFileSync(await(await dl).path(),'utf8'));assert.equal(payload.analytics.bugRelations.total.total,2);assert.equal(payload.analytics.profile.bugs.parentField,'customfield_42');assert.equal(calls.length,beforeExport);
 await widget.screenshot({path:'test-output/bug-relations-desktop.png'});await page.setViewportSize({width:390,height:844});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);assert.equal(await page.locator('#metric-bugs-target').inputValue(),'DEMO-11');assert.deepEqual(errors,[]);
 console.log('Bug relations: parents, explicit links, field only on manual refresh, unique totals, evidence, drill, saved views, failed storage, reload, export and mobile passed.');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
