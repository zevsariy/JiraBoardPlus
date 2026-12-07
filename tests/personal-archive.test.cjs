const {test}=require('node:test'),assert=require('node:assert/strict');
for(const f of ['board-workspace-core','composer-core','personal-archive-core','personal-archive-worker'])require('../src/'+f+'.js');
const C=JbpPersonalArchive,base='https://jira.example/jira',account='alice',ck=JbpComposer.key(base,account),ak='jbpAttention:'+encodeURIComponent(base)+':'+account,bk=JbpBoardWorkspaceCore.storageKey(base,account,'7');
const template={id:'template',name:'Bug',summary:'Title',description:'Secret',comment:'Comment',revision:3,updatedAt:100};
test('field bindings and selected option labels survive archive export and restore',()=>{
 const all=fixture(),bindings=[{field:'customfield_10',label:'Epic',kind:'select',values:['D-9'],choices:[{id:'D-9',text:'Release epic'}]}];all[ck].templates[0]={...template,bindings};
 const exported=C.exportArchive(all,base,[account],['template'],true);assert.deepEqual(C.parse(exported,base)[0].value.bindings,bindings);assert.equal(C.parse(exported,base)[0].value.description,'Secret');
});
const draft={id:'draft',context:'D-1',field:'comment',text:'Draft secret',original:'Before',revision:2,updatedAt:100};
function fixture(){const attention={items:[{key:'D-1',note:'Private note',remindAt:100,notifiedAt:null}]};return {jbpReportsV1:{baseUrl:base,queries:[{id:'keep'}]},jbpBoardPrefs:{daily:true},jbpAI:{apiKey:'SECRET'},[ck]:{templates:[template],drafts:[draft],future:'keep'},[ak]:attention,[bk]:{...JbpBoardWorkspaceCore.empty(),views:[{id:'view',name:'Mine',filters:{text:'D'}}],active:'view'}};}
function harness(initial=fixture()){let all=structuredClone(initial),session={},fail=false,schedules=0;const local={get:async k=>structuredClone(k===null?all:Object.fromEntries((Array.isArray(k)?k:[k]).filter(k=>Object.hasOwn(all,k)).map(k=>[k,all[k]]))),set:async v=>{if(fail)throw Error('Quota');Object.assign(all,structuredClone(v));}};global.chrome={runtime:{id:'ext',getURL:p=>'chrome-extension://ext/'+p},storage:{local,session:{get:async k=>({[k]:structuredClone(session[k])}),set:async v=>Object.assign(session,structuredClone(v)),remove:async k=>{delete session[k];}}}};global.JbpConnection={from:v=>v||{}};global.JbpAttentionWorker={reindex:async()=>{},schedule:async()=>{schedules++;}};global.fetch=()=>{throw Error('No network allowed');};let chain=Promise.resolve();const tx=fn=>{const p=chain.catch(()=>{}).then(()=>fn({set:local.set}));chain=p;return p;};const sender={id:'ext',url:'chrome-extension://ext/personal-workspace.html',documentId:'doc'};const call=(m,s=sender)=>JbpPersonalArchiveWorker.handle({client:'client',...m},s,tx);return {call,all:()=>all,session:()=>session,fail:v=>{fail=v;},sender,schedules:()=>schedules};}
function archive(records){return {schema:C.SCHEMA,base,records};}
test('compact board settings survive archive preview, replacement and rollback',async()=>{
 const h=harness(),before=structuredClone(h.all());
 const exported=C.exportArchive(h.all(),base,[account],['board'],false);
 exported.records[0].value.compact={enabled:true,collapsed:['column:20']};
 const preview=await h.call({op:'inspect',archive:exported});assert.equal(preview.rows[0].status,'conflict');
 await h.call({op:'apply',token:preview.token,selected:[{id:'0',action:'replace'}]});
 assert.deepEqual(h.all()[bk].compact,{enabled:true,collapsed:['column:20']});
 assert.deepEqual(h.all()[bk].context,before[bk].context);assert.deepEqual(h.all()[ak],before[ak]);assert.deepEqual(h.all().jbpBoardPrefs,before.jbpBoardPrefs);
 assert.deepEqual(C.parse(C.exportArchive(h.all(),base,[account],['board'],false),base)[0].value.compact,h.all()[bk].compact);
 const undone=C.undo(bk,before[bk],h.all()[bk],h.all()[bk]);assert.deepEqual(undone.compact,before[bk].compact);assert.ok(undone.revision>h.all()[bk].revision);
});
test('selective export excludes secrets/notes by default and requires explicit text inclusion',()=>{
 const all=fixture();const a=C.exportArchive(all,base,[account],['board'],false);assert.equal(a.records.length,1);assert.ok(!JSON.stringify(a).includes('SECRET'));assert.ok(!JSON.stringify(a).includes('Private note'));
 assert.throws(()=>C.exportArchive(all,base,[account],['draft'],false),/явно/);const b=C.exportArchive(all,base,[account],C.kinds,true);assert.equal(b.records.length,3);assert.equal(C.parse(b,base).length,3);
 assert.equal(C.exportArchive(all,base,['bob'],C.kinds,true).records.length,0);
});
test('schema, scope, unsafe properties, limits and duplicate targets rejected without writes',()=>{
 const row={kind:'template',account,value:template};for(const bad of [{...archive([row]),schema:'future'},{...archive([row]),base:'https://other.example'},archive([row,row]),archive([{...row,kind:'jbpAI'}]),archive([{...row,value:{...template,description:'x'.repeat(100001)}}])])assert.throws(()=>C.parse(bad,base));
 assert.throws(()=>C.parse('{"schema":"'+C.SCHEMA+'","base":"'+base+'","records":[],"__proto__":{}}',base));
 const r2={...row,value:{...template,id:'different'}};assert.throws(()=>C.rows([row,r2],fixture(),base),/одну/);
});
test('preview, explicit replacement and rollback preserve settings and invalidate old editors',async()=>{
 const h=harness(),before=structuredClone(h.all()),changed={kind:'template',account,value:{...template,description:'Imported'}};
 const p=await h.call({op:'inspect',archive:archive([changed])});assert.equal(p.rows[0].status,'conflict');assert.deepEqual(h.all(),before);assert.equal(p.rows[0].before.description,'Secret');assert.equal(p.rows[0].after.description,'Imported');
 await assert.rejects(h.call({op:'apply',token:p.token,selected:[{id:'0',action:'add'}]}));
 await h.call({op:'apply',token:p.token,selected:[{id:'0',action:'replace'}]});assert.equal(h.all()[ck].templates[0].description,'Imported');assert.equal(h.all()[ck].templates[0].revision,4);assert.deepEqual(h.all()[ck].drafts,before[ck].drafts);assert.equal(h.all()[ck].future,'keep');assert.deepEqual(h.all().jbpReportsV1,before.jbpReportsV1);assert.deepEqual(h.all().jbpBoardPrefs,before.jbpBoardPrefs);assert.deepEqual(h.all().jbpAI,before.jbpAI);
 await assert.rejects(h.call({op:'apply',token:p.token,selected:[{id:'0',action:'replace'}]}));
 const u=await h.call({op:'undoInspect'});await h.call({op:'apply',token:u.token,selected:[{id:u.rows[0].id,action:'undo'}]});assert.equal(h.all()[ck].templates[0].description,'Secret');assert.ok(h.all()[ck].templates[0].revision>4);assert.deepEqual(h.all()[ck].drafts,before[ck].drafts);await assert.rejects(h.call({op:'undoInspect'}));
});
test('legacy queue records are ignored in imports and rollback without changing settings',async()=>{
 const h=harness(),before=structuredClone(h.all()),legacy={kind:'attention',account,value:{key:'D-1',remindAt:100}};
 for(const version of [1,2,3,4])assert.equal(C.parse({schema:'jira-board-plus/personal-workspace/v'+version,base,records:[legacy,{kind:'template',account,value:template}]},base).length,1);
 const p=await h.call({op:'inspect',archive:archive([legacy])});assert.equal(p.rows.length,0);assert.deepEqual(h.all(),before);
 assert.equal(C.readRecords(h.all(),base).some(r=>r.kind==='attention'),false);
 assert.throws(()=>C.exportArchive(h.all(),base,[account],['attention'],false));
 h.all().jbpPersonalWorkspaceBackup={id:'old',base,keys:{[ak]:{before:before[ak],after:before[ak]}}};
 const undo=await h.call({op:'undoInspect'});assert.equal(undo.rows.length,0);assert.deepEqual(h.all()[ak],before[ak]);assert.equal(h.schedules(),0);
 const plan=h.session()['jbpPersonalPreview:client'];plan.rows=[{id:'legacy',key:ak,status:'new'}];
 await assert.rejects(h.call({op:'apply',token:undo.token,selected:[{id:'legacy',action:'add'}]}));assert.deepEqual(h.all()[ak],before[ak]);
});
test('concurrent edits, changed connection, foreign previews and failed storage are non-mutating',async()=>{
 const h=harness(),row={kind:'draft',account,value:{...draft,text:'Import'}};let p=await h.call({op:'inspect',archive:archive([row])});h.all()[ck].drafts[0].text='New local';let before=structuredClone(h.all());await assert.rejects(h.call({op:'apply',token:p.token,selected:[{id:'0',action:'replace'}]}),/изменились/);assert.deepEqual(h.all(),before);
 p=await h.call({op:'inspect',archive:archive([row])});h.fail(true);await assert.rejects(h.call({op:'apply',token:p.token,selected:[{id:'0',action:'replace'}]}),/Quota/);assert.deepEqual(h.all(),before);h.fail(false);
 await assert.rejects(h.call({op:'apply',token:p.token,selected:[{id:'0',action:'replace'}]},{...h.sender,documentId:'other'}));h.all().jbpReportsV1.baseUrl='https://other.example';await assert.rejects(h.call({op:'apply',token:p.token,selected:[{id:'0',action:'replace'}]}),/Подключение/);
 await assert.rejects(h.call({op:'list'},{id:'ext',url:'https://jira.example/jira/browse/D-1'}));
});
test('rollback refuses post-import edits and partial rollback leaves remaining groups available',async()=>{
 const h=harness(),rows=[{kind:'template',account,value:{...template,description:'Import'}},{kind:'board',account,board:'7',value:{...h.all()[bk],active:''}}];const p=await h.call({op:'inspect',archive:archive(rows)});await h.call({op:'apply',token:p.token,selected:p.rows.map(r=>({id:r.id,action:'replace'}))});h.all()[ck].drafts.push({...draft,id:'new'});
 let u=await h.call({op:'undoInspect'});assert.equal(u.rows.find(r=>r.key===ck).status,'blocked');const b=u.rows.find(r=>r.key===bk);await h.call({op:'apply',token:u.token,selected:[{id:b.id,action:'undo'}]});assert.equal(h.all()[bk].active,'view');u=await h.call({op:'undoInspect'});assert.equal(u.rows.length,1);assert.equal(u.rows[0].status,'blocked');
});
test('adding entries is idempotent, rollback handles initially absent groups, aggregate limits are atomic',async()=>{
 const h=harness({jbpReportsV1:{baseUrl:base}}),row={kind:'draft',account,value:draft};let p=await h.call({op:'inspect',archive:archive([row])});assert.equal(p.rows[0].status,'new');await h.call({op:'apply',token:p.token,selected:[{id:'0',action:'add'}]});p=await h.call({op:'inspect',archive:archive([row])});assert.equal(p.rows[0].status,'same');const u=await h.call({op:'undoInspect'});await h.call({op:'apply',token:u.token,selected:[{id:'0',action:'undo'}]});assert.equal(h.all()[ck].drafts.length,0);
 h.all()[ck].templates=Array.from({length:50},(_,i)=>({...template,id:'t'+i,name:'Template '+i}));p=await h.call({op:'inspect',archive:archive([{kind:'template',account,value:{...template,id:'new',name:'New'}}])});const before=structuredClone(h.all());await assert.rejects(h.call({op:'apply',token:p.token,selected:[{id:'0',action:'add'}]}),/лимит/);assert.deepEqual(h.all(),before);
});
test('expired and replayed previews cannot write; unrelated settings changes survive apply',async()=>{
 const h=harness(),row={kind:'draft',account,value:{...draft,text:'Imported'}};let p=await h.call({op:'inspect',archive:archive([row])});h.session()['jbpPersonalPreview:client'].at=Date.now()-1800001;await assert.rejects(h.call({op:'apply',token:p.token,selected:[{id:'0',action:'replace'}]}),/устарел/);
 p=await h.call({op:'inspect',archive:archive([row])});h.all().jbpBoardPrefs.daily=false;chrome.storage.session.remove=async()=>{throw Error('Session cleanup failed');};await h.call({op:'apply',token:p.token,selected:[{id:'0',action:'replace'}]});assert.equal(h.all().jbpBoardPrefs.daily,false);const before=structuredClone(h.all());await assert.rejects(h.call({op:'apply',token:p.token,selected:[{id:'0',action:'replace'}]}),/уже применена/);assert.deepEqual(h.all(),before);
});

test('scoped templates round-trip criteria and variables, distinguish names across projects and undo',async()=>{
 const h=harness(),scoped={...template,id:'scoped',project:'D',issueType:'Task',criteria:'Acceptance',description:'{{Goal}}'};
 const p=await h.call({op:'inspect',archive:archive([{kind:'template',account,value:scoped}])});assert.equal(p.rows[0].status,'new');await h.call({op:'apply',token:p.token,selected:[{id:'0',action:'add'}]});
 const out=await h.call({op:'export',accounts:[account],kinds:['template'],includeTexts:true});const value=out.records.find(r=>r.value.id==='scoped').value;assert.equal(value.criteria,'Acceptance');assert.equal(value.description,'{{Goal}}');assert.equal(value.project,'D');
 const u=await h.call({op:'undoInspect'});await h.call({op:'apply',token:u.token,selected:[{id:u.rows[0].id,action:'undo'}]});assert.equal(h.all()[ck].templates.length,1);assert.deepEqual(h.all().jbpBoardPrefs,{daily:true});
});

test('AI archives require explicit result/text/source selection and retain legacy compatibility',()=>{
 require('../src/issue-assistant-core.js');const ik=JbpIssueAssistant.key(base,account),r={id:'ai',key:'D-1',revision:1,at:100,state:'ready',text:'Answer secret',payload:JbpIssueAssistant.payload({key:'D-1',summary:'Source secret',description:'Original secret',source:'page'},'rewrite','Criteria secret')},all={...fixture(),[ik]:{items:[r]}};
 assert.throws(()=>C.exportArchive(all,base,[account],['ai'],false,[JSON.stringify([account,'ai'])]),/явно/);assert.throws(()=>C.exportArchive(all,base,[account],['ai'],true),/Выберите результаты/);
 const a=C.exportArchive(all,base,[account],['ai'],true,[JSON.stringify([account,'ai'])],false);assert.equal(a.schema,'jira-board-plus/personal-workspace/v4');assert.ok(JSON.stringify(a).includes('Answer secret'));assert.ok(!JSON.stringify(a).includes('Original secret'));assert.ok(!JSON.stringify(a).includes('Source secret'));assert.ok(!JSON.stringify(a).includes('Criteria secret'));assert.equal(a.records[0].value.payload,null);assert.equal(C.parse(a,base)[0].value.task,'rewrite');
 assert.equal(C.parse({...a,schema:'jira-board-plus/personal-workspace/v3'},base).length,1);
 const full=C.exportArchive(all,base,[account],['ai'],true,[JSON.stringify([account,'ai'])],true);assert.equal(full.records[0].value.payload.issue.description,'Original secret');
 for(const schema of ['jira-board-plus/personal-workspace/v1','jira-board-plus/personal-workspace/v2']){assert.equal(C.parse({schema,base,records:[]},base).length,0);assert.throws(()=>C.parse({...a,schema},base));}
});

test('AI import and rollback never reactivate publication; in-flight records and stale previews are blocked',async()=>{
 require('../src/issue-assistant-core.js');require('../src/issue-assistant-worker.js');const I=JbpIssueAssistant,ik=I.key(base,account),make=(id,state='ready')=>({id,key:'D-1',revision:1,at:100,state,text:'Answer '+id,payload:I.payload({key:'D-1',summary:'Source',description:'Original',source:'page'},'rewrite','rules')});
 const h=harness({...fixture(),[ik]:{items:[make('old'),make('untouched'),make('published','published')]}}),row=value=>({kind:'ai',account,value});
 const p=await h.call({op:'inspect',archive:archive([row({...make('old'),text:'Imported'}),row(make('new')),row({...make('published'),text:'Older ready state'})])});await h.call({op:'apply',token:p.token,selected:p.rows.map(r=>({id:r.id,action:r.status==='new'?'add':'replace'}))});let items=h.all()[ik].items;assert.equal(items.find(x=>x.id==='old').state,'restored');assert.equal(items.find(x=>x.id==='published').restoredState,'published');assert.equal(items.find(x=>x.id==='untouched').state,'ready');
 const sender={id:'ext',frameId:0,tab:{id:1},url:base+'/browse/D-1'};global.JbpNetwork={fetch:()=>{throw Error('Network forbidden');}};
 for(const r of items.filter(x=>x.state==='restored'))await assert.rejects(JbpIssueAssistantWorker.handle({op:'publish',key:'D-1',account,id:r.id,revision:r.revision,text:r.text},sender,base,()=>{throw Error('Unexpected write');}),/Публикация уже/);
 const u=await h.call({op:'undoInspect'});await h.call({op:'apply',token:u.token,selected:u.rows.map(r=>({id:r.id,action:'undo'}))});items=h.all()[ik].items;assert.equal(items.find(x=>x.id==='old').state,'restored');assert.equal(items.find(x=>x.id==='old').text,'Answer old');assert.equal(items.find(x=>x.id==='untouched').state,'ready');assert.equal(items.some(x=>x.id==='new'),false);
 for(const state of ['pending','unknown','analyzing']){h.all()[ik].items=[make('busy',state)];const preview=await h.call({op:'inspect',archive:archive([row({...make('busy'),text:'Import'})])});assert.equal(preview.rows[0].status,'blocked');await assert.rejects(h.call({op:'apply',token:preview.token,selected:[{id:'0',action:'replace'}]}));}
 h.all()[ik].items=[make('old')];const stale=await h.call({op:'inspect',archive:archive([row({...make('old'),text:'Import'})])});h.all()[ik].items[0].revision++;await assert.rejects(h.call({op:'apply',token:stale.token,selected:[{id:'0',action:'replace'}]}),/изменились/);
 assert.deepEqual(h.all().jbpBoardPrefs,{daily:true});
});

test('template builder archive v4 round-trips schema and rollback; v1-v3 still accept legacy records',async()=>{
 const preset=JbpComposer.preset('Bug'),h=harness(),value={...template,...preset};const p=await h.call({op:'inspect',archive:archive([{kind:'template',account,value}])});await h.call({op:'apply',token:p.token,selected:[{id:'0',action:'replace'}]});const out=await h.call({op:'export',accounts:[account],kinds:['template'],includeTexts:true});assert.equal(out.schema,'jira-board-plus/personal-workspace/v4');assert.deepEqual(out.records[0].value.builder,preset.builder);
 const u=await h.call({op:'undoInspect'});await h.call({op:'apply',token:u.token,selected:[{id:u.rows[0].id,action:'undo'}]});assert.equal(h.all()[ck].templates[0].builder,undefined);assert.equal(h.all()[ck].templates[0].description,'Secret');
 for(const schema of ['jira-board-plus/personal-workspace/v1','jira-board-plus/personal-workspace/v2','jira-board-plus/personal-workspace/v3']){assert.equal(C.parse({schema,base,records:[{kind:'template',account,value:template}]},base).length,1);assert.throws(()=>C.parse({...out,schema},base));}
 const bad=structuredClone(out);bad.records[0].value.builder.conditions[0].field='missing';await assert.rejects(h.call({op:'inspect',archive:bad}));assert.equal(h.all()[ck].templates[0].builder,undefined);
});
