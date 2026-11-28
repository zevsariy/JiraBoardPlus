const {test}=require('node:test'),assert=require('node:assert/strict');
require('../src/native-dashboard-core.js');require('../src/native-dashboard-store.js');const C=JbpNativeDashboard;
test('dashboard identities fail closed for ambiguous routes; accounts and context paths are isolated',()=>{
 const base='https://jira.example/jira/secure/Dashboard.jspa';
 assert.equal(C.dashboardId(base,'123'),'123');assert.equal(C.dashboardId(base+'?selectPageId=123','123'),'123');
 for(const url of [base+'?selectPageId=12&pageId=13',base+'?selectPageId=0',base+'?selectPageId=12&selectPageId=13',base+'evil?selectPageId=123'])assert.equal(C.dashboardId(url,'123'),null);
 assert.equal(C.dashboardId(base+'?selectPageId=12','123'),null);
 assert.notEqual(C.storageKey('https://jira.example','alice','1'),C.storageKey('https://jira.example','bob','1'));
 assert.notEqual(C.storageKey('https://jira.example','alice','1'),C.storageKey('https://jira.example/jira','alice','1'));
});
test('geometry validates and reconciles missing/new gadgets without mutating original settings',()=>{
 const p={...C.profile(),enabled:true,items:[{id:'1',width:12,newRow:false},{id:'2',width:4,newRow:true}]},before=structuredClone(p);
 const next=C.reconcile(p,[{id:'1',width:6},{id:'3',width:4}]);assert.deepEqual(p,before);assert.deepEqual(next.items.map(x=>x.id),['1','2','3']);assert.equal(next.items[0].width,12);
 assert.deepEqual(C.move(next,'3','1').items.map(x=>x.id),['3','1','2']);assert.deepEqual(C.move(next,'1').items.map(x=>x.id),['2','3','1']);
 for(const bad of [{...p,items:[p.items[0],p.items[0]]},{...p,items:[{id:'1',width:5,newRow:false}]},{...p,items:[{id:'x',width:4,newRow:false}]},{...p,revision:-1}])assert.throws(()=>C.profile(bad));
 assert.equal(C.profile({...p,secret:'discard'}).secret,undefined);
});
test('worker verifies live dashboard/account, serializes revisions and leaves unrelated settings intact',async()=>{
 const base='https://jira.example/jira',url=base+'/secure/Dashboard.jspa?selectPageId=7',sender={id:'extension',frameId:0,tab:{id:1},url},data={jbpBoardPrefs:{daily:true,unknown:42},jbpAI:{key:'keep'}};let live={url,account:'alice',dashboard:'7'},fail=false;
 globalThis.chrome={runtime:{id:'extension'},scripting:{executeScript:async()=>[{result:live}]},storage:{local:{get:async key=>({[key]:structuredClone(data[key])}),set:async patch=>{if(fail)throw Error('quota');Object.assign(data,structuredClone(patch));}}}};
 let chain=Promise.resolve();const tx=fn=>{const p=chain.then(()=>fn(chrome.storage.local));chain=p.catch(()=>{});return p;},call=m=>JbpNativeDashboardStore.handle({op:'get',account:'alice',dashboard:'7',...m},sender,base,tx);
 const initial=JSON.stringify(data),p=await call({});assert.equal(JSON.stringify(data),initial);
 const value={...p.profile,enabled:true,items:[{id:'11',width:12,newRow:false}]};const race=await Promise.allSettled([1,2].map(()=>call({op:'set',revision:0,value})));assert.deepEqual(race.map(x=>x.status),['fulfilled','rejected']);assert.match(race[1].reason.message,/другой вкладке/);
 assert.deepEqual(data.jbpBoardPrefs,{daily:true,unknown:42});assert.equal(data.jbpAI.key,'keep');
 const before=JSON.stringify(data);fail=true;await assert.rejects(call({op:'set',revision:1,value}),/quota/);assert.equal(JSON.stringify(data),before);fail=false;
 live={...live,account:'bob'};await assert.rejects(call({}),/изменился/);live={url,account:'alice',dashboard:'8'};await assert.rejects(call({}),/изменился/);
 live={url,account:'alice',dashboard:'7'};for(const invalid of [{...sender,frameId:1},{...sender,url:'https://evil.example/secure/Dashboard.jspa'},{...sender,url:base+'/browse/X-1'}])await assert.rejects(JbpNativeDashboardStore.handle({op:'get',account:'alice',dashboard:'7'},invalid,base,tx));
});
