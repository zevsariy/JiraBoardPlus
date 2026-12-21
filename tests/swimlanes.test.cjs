const test = require('node:test');
const assert = require('node:assert/strict');
const {load,plan} = require('../src/swimlanes-core.js');
const config={jql:'project = QA',field:'customfield_123'};
const root={key:'QA-1',id:'1',fields:{summary:'Root',status:{statusCategory:{key:'done'}}}};
const epic=n=>({key:'QA-'+n,fields:{customfield_123:root.key}});
test('one search per level, no per-parent searches, stable JQL',async()=>{
  const queries=[];
  const [g]=await load(config,async q=>{
    queries.push(q);
    return queries.length===1?[root]:[epic(3),epic(2)];
  });
  assert.deepEqual(queries,[config.jql,'issuetype = Epic AND cf[123] in (QA-1)']);
  assert.equal(g.query,'"Epic Link" in (QA-2, QA-3)');
  assert.equal(plan([g],[],{})[0].kind,'Добавить');
});
test('manual rename survives change and reappearance, unmanaged rows ignored',()=>{
  const old={id:'7',name:'Root',query:'old'};
  const row={...old,name:'Custom'};
  const g={id:'1',name:'New root',query:'new'};
  const saved={1:old};
  const [action]=plan([g],[row,{id:'6',query:'priority = Highest'}],saved);
  assert.equal(action.kind,'Обновить');
  assert.equal(action.name,'Custom');
  assert.equal(plan([g],[],{1:{name:row.name}})[0].name,row.name);
  assert.equal(plan([{...g,query:'old'}],[row],saved)[0].kind,'Без изменений');
  assert.equal(plan([], [row],saved)[0].kind,'Удалить');
  assert.deepEqual(plan([], [row],{}),[]);
});
test('manual JQL, missing row and unmanaged duplicates block writes',()=>{
  const row={id:'7',name:'Custom',query:'manual'};
  const g={id:'1',name:'Custom',query:'new'};
  for(const [rows,saved] of [[[row],{1:{...row,query:'old'}}],[[],{1:row}],[[row],{}]])
    assert.equal(plan([g],rows,saved)[0].kind,'Конфликт');
});
test('closed parents and no active descendants are independent options',async()=>{
  const search=async q=>q===config.jql?[root]:q.startsWith('issuetype')?[epic(2)]:[];
  search.fields=async()=>[{id:'customfield_9',schema:{custom:'com.pyxis.greenhopper.jira:gh-epic-link'}}];
  assert.match((await load({...config,openRoots:true},search))[0].reason,/закрыт/);
  assert.match((await load({...config,activeOnly:true},search))[0].reason,/открытых/);
  await assert.rejects(load(config,async q=>q===config.jql?[root]:[{key:'QA-2',fields:{}}]),/родителя/);
});
