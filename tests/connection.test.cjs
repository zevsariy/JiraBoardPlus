const {test}=require('node:test');const assert=require('node:assert/strict');
require('../src/connection.js');require('../src/sprint-core.js');require('../src/sprint-client.js');
test('connection migrates legacy context and normalizes URL without credentials or query',()=>{
 const C=JbpConnection;assert.deepEqual(C.from({context:'/jira'}),{baseUrl:'',project:'',projects:[]});
 assert.equal(C.normalize(' https://jira.example.com/jira/ '),'https://jira.example.com/jira');
 for(const value of ['http://jira.example','https://user:password@jira.example','https://jira.example?token=x','https://jira.example/#x','not-a-url'])assert.throws(()=>C.normalize(value));
});
test('sprint client paginates server-capped lists and rejects incomplete lists',async()=>{
 const c=new JbpSprint.Client('','https://jira.example/jira');let calls=[];
 c.get=async path=>{calls.push(path);return calls.length===1?{startAt:0,values:[{id:1}],isLast:false}:{startAt:1,values:[{id:2}],isLast:true};};
 assert.deepEqual(await c.boards('DEMO'),[{id:1},{id:2}]);assert.match(calls[0],/projectKeyOrId=DEMO/);assert.match(calls[1],/startAt=1/);
 c.get=async()=>({startAt:0,values:[],isLast:false});await assert.rejects(c.sprints('1'),/полный список/);
 c.get=async()=>({startAt:5,values:[],isLast:true});await assert.rejects(c.boards('DEMO'),/формат/);
});

test('client reports Jira query errors separately from login failures and bounds details',async t=>{
 const c=new JbpSprint.Client('','https://jira.example');
 t.mock.method(globalThis,'fetch',async()=>new Response(JSON.stringify({errorMessages:['Invalid JQL'],errors:{field:'Unknown field'}}),{status:400}));
 await assert.rejects(c.get('api/2/search'),e=>e.message.includes('Invalid JQL')&&e.message.includes('Unknown field')&&!e.message.includes('сессию'));
 globalThis.fetch=async()=>new Response('<html>login</html>',{status:401});
 await assert.rejects(c.get('api/2/search'),/Войдите в Jira/);
 globalThis.fetch=async()=>new Response(JSON.stringify({errorMessages:['x'.repeat(10000)]}),{status:400});
 await assert.rejects(c.get('api/2/search'),e=>e.message.length<1700);
});

test('multiple projects normalize without mutating legacy settings; selection is local',()=>{
 const C=JbpConnection,old={baseUrl:'https://jira.example',project:'DEMO',extra:42},before=structuredClone(old);
 assert.deepEqual(C.from(old).projects,['DEMO']);assert.deepEqual(old,before);
 assert.deepEqual(C.projects('demo, SUPPORT; demo\n10100'),['DEMO','SUPPORT','10100']);
 for(const v of ['BAD PROJECT','DEMO OR 1=1',['../x'],Array.from({length:51},(_,i)=>'P'+i)])assert.throws(()=>C.projects(v));
 const config=C.update(old,{baseUrl:old.baseUrl,projects:['DEMO','SUPPORT'],project:'DEMO'});
 assert.equal(C.selection(config,{...config,project:'SUPPORT'}).project,'SUPPORT');assert.equal(config.project,'DEMO');
 assert.equal(C.selection({...config,projects:['DEMO']},{...config,project:'SUPPORT'}).project,'DEMO');
 assert.equal(C.selection({...config,baseUrl:'https://other.example'},{...config,project:'SUPPORT'}).project,'DEMO');
 assert.deepEqual(C.update(config,{baseUrl:config.baseUrl,project:'SUPPORT'}).projects,['SUPPORT','DEMO']);
 assert.deepEqual(C.update(config,{baseUrl:config.baseUrl,projects:[],project:''}).projects,[]);
});
