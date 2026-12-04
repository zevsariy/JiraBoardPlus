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
 for(const bad of [{...p,items:[p.items[0],p.items[0]]},{...p,items:[{id:'1',width:13,newRow:false}]},{...p,items:[{id:'x',width:4,newRow:false}]},{...p,revision:-1}])assert.throws(()=>C.profile(bad));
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

test('legacy geometry upgrades in memory and row columns preserve independent rows and fractional placement',()=>{
 const legacy={version:1,revision:7,enabled:true,items:[{id:'1',width:12,newRow:false},...[2,3,4].map(id=>({id:String(id),width:4,newRow:false})),{id:'5',width:8,newRow:false},{id:'6',width:4,newRow:false}]},original=structuredClone(legacy);
 const migrated=C.profile(legacy);assert.equal(migrated.version,3);assert.equal(migrated.revision,7);assert.ok(migrated.items.every(x=>x.columns===12));assert.deepEqual(legacy,original);
 assert.deepEqual(C.layout(migrated).rows.map(r=>r.items.map(x=>x.id)),[['1'],['2','3','4'],['5','6']]);
 const fifths=C.setColumns(migrated,'5',5);assert.deepEqual(fifths.items.slice(0,4),migrated.items.slice(0,4));assert.deepEqual(fifths.items.slice(4).map(x=>x.width),[3,2]);assert.equal(C.layout(fifths).rows[2].columns,5);
 const p={...C.profile(),items:[...Array.from({length:5},(_,i)=>({id:String(i+1),columns:5,width:1,newRow:false})),{id:'6',columns:5,width:2,newRow:true},{id:'7',columns:5,width:3,newRow:false},{id:'8',columns:7,width:7,newRow:false}]};
 const l=C.layout(p);assert.deepEqual(l.rows.map(r=>r.items.length),[5,2,1]);assert.equal(l.tracks.reduce((a,b)=>a+b,0),1);assert.ok(l.tracks.length<48);
 const narrower=C.setColumns(p,'1',3);assert.deepEqual(C.layout(narrower).rows.map(r=>r.columns),[3,3,5,7]);assert.deepEqual(narrower.items.slice(5),p.items.slice(5));
 assert.equal(C.layout(p,['6','7']).rows.length,1);assert.deepEqual(C.move(p,'7','6').items.map(x=>x.id),['1','2','3','4','5','7','6','8']);
 for(const columns of [0,13,1.5,'5'])assert.throws(()=>C.setColumns(p,'1',columns));
 for(const item of [{id:'1',columns:5,width:6,newRow:false},{id:'1',columns:0,width:1,newRow:false}])assert.throws(()=>C.profile({...p,items:[item]}));
 assert.throws(()=>C.profile({...legacy,items:[{id:'1',width:5,newRow:false}]}));
});

test('personal heights are bounded, opt-in for legacy layouts, and survive moves and column changes',()=>{
 const item={id:'1',columns:5,width:2,newRow:false},p={version:3,revision:0,enabled:true,items:[{...item,height:420},{...item,id:'2',width:3,height:900}]};
 for(const version of [1,2]){const old={version,revision:4,enabled:true,items:[{id:'1',width:4,newRow:false}]},before=structuredClone(old);assert.equal(C.profile(old).items[0].height,undefined);assert.deepEqual(old,before);}
 assert.deepEqual(C.setColumns(p,'1',7).items.map(x=>x.height),[420,900]);assert.equal(C.move(p,'2','1').items[0].height,900);assert.equal(C.reconcile(p,[{id:'1'},{id:'3',width:6}]).items[0].height,420);
 assert.equal(C.profile({...p,items:[{...item,height:null}]}).items[0].height,undefined);
 for(const height of [0,119,3001,150.5,'400',Infinity,NaN])assert.throws(()=>C.profile({...p,items:[{...item,height}]}),/Высота/);
 for(const height of [120,3000])assert.equal(C.profile({...p,items:[{...item,height}]}).items[0].height,height);
});

test('dashboard home navigation validates the current document before local access',async()=>{
 const base='https://jira.example/jira',sender={id:'extension',frameId:0,tab:{id:1},url:base+'/secure/MyJiraHome.jspa'};let live={url:base+'/secure/Dashboard.jspa',account:'alice',dashboard:'7'},reads=0;
 globalThis.chrome={runtime:{id:'extension'},scripting:{executeScript:async()=>[{result:live}]},storage:{local:{get:async()=>{reads++;return {};}}}};
 const call=()=>JbpNativeDashboardStore.handle({op:'get',account:'alice',dashboard:'7'},sender,base,fn=>fn({}));
 assert.equal((await call()).profile.revision,0);assert.equal(reads,1);
 for(const url of [base+'/browse/TEST-1','https://evil.example/jira/secure/Dashboard.jspa',base+'/secure/MyJiraHome.jspa']){live={...live,url};await assert.rejects(call());}
 live={url:base+'/secure/Dashboard.jspa',account:'bob',dashboard:'7'};await assert.rejects(call());assert.equal(reads,1);
});
