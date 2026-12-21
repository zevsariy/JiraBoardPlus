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

test('switching sources never proposes deletion of another source, even on empty results',()=>{
  const saved={'component-4':{id:'7',query:'A'},'22':{id:'8',query:'B'}};
  const rows=Object.values(saved);
  assert.deepEqual(plan([],rows,saved,false).map(a=>a.id),['22']);
  assert.deepEqual(plan([],rows,saved,true).map(a=>a.id),['component-4']);
});
test('moving an epic preserves both manual names and updates both JQLs',async()=>{
  const groups=await load(config,async q=>q===config.jql?[root,{...root,id:'2',key:'QA-9'}]:
    [epic(2),{key:'QA-3',fields:{customfield_123:{data:{key:'QA-9'}}}}]);
  const saved={1:{id:'10',query:'before A'},2:{id:'11',query:'before B'}};
  const rows=Object.values(saved).map((r,i)=>({...r,name:'Manual '+i}));
  const changes=plan(groups,rows,saved,false);
  assert.deepEqual(changes.map(a=>[a.kind,a.name,a.query]),[
    ['Обновить','Manual 0','"Epic Link" in (QA-2)'],
    ['Обновить','Manual 1','"Epic Link" in (QA-3)']
  ]);
});
