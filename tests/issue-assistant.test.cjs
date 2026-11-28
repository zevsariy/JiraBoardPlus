const {test}=require('node:test'),assert=require('node:assert/strict');
require('../src/composer-core.js');require('../src/issue-assistant-core.js');require('../src/issue-assistant-worker.js');
const C=JbpIssueAssistant,base='https://jira.example/jira',snap={key:'D-1',project:'D',issueType:'Bug',summary:'Failure',description:'Steps',source:'page'};
test('scoped templates preserve old values, resolve variables literally and match arbitrary issue types',()=>{
 const t=JbpComposer.change({}, {op:'templatePut',id:'t',revision:0,name:'Bug',summary:'{{Goal}}',description:'{{Goal}} / {{ Result }}',comment:'',project:'D',issueType:'Bug',criteria:'Expected outcome'}).templates[0];
 assert.deepEqual(JbpComposer.variables(t),['Goal','Result']);assert.equal(JbpComposer.expand(t,{Goal:'$&',Result:'<b>text</b>'}).description,'$& / <b>text</b>');assert.throws(()=>JbpComposer.expand(t,{Goal:'x'}),/Result/);
 assert.equal(JbpComposer.matches(t,{project:['d'],issueType:['bug']}),true);assert.equal(JbpComposer.matches(t,{project:['OTHER'],issueType:['Bug']}),false);
 const updated=JbpComposer.change({templates:[t]}, {op:'templatePut',id:'t',revision:1,name:'Legacy editor',summary:'',description:'',comment:''}).templates[0];assert.equal(updated.criteria,t.criteria);assert.equal(updated.project,'D');
 assert.throws(()=>C.comment(''));assert.ok(C.comment('Edited').endsWith(C.marker));assert.match(C.criteria('Bug'),/воспроизведения/);assert.match(C.criteria('Epic'),/границы/);assert.throws(()=>C.snapshot({...snap,key:'../x'}));
});
test('issue assistant explicit analysis and durable publish: identity, no duplicate/retry, CAS, unknown, recovery',async()=>{
 const all={jbpReportsV1:{baseUrl:base},unrelated:{enabled:true}},calls=[];let mode='ok',account='alice',failStorage=false;
 global.chrome={runtime:{id:'ext',getURL:p=>'chrome-extension://ext/'+p},storage:{local:{get:async keys=>Object.fromEntries((Array.isArray(keys)?keys:[keys]).map(k=>[k,structuredClone(all[k])]))}}};
 global.JbpConnection={from:x=>x};global.aiMessage=async m=>{calls.push({ai:m});return {text:'Analysis <img>',truncated:false};};
 global.JbpNetwork={fetch:async(url,options)=>{calls.push({url,options});if(url.endsWith('/myself'))return Response.json({name:account});if(url.includes('?fields='))return Response.json({key:'D-1',fields:{summary:'Full',description:'Full body',project:{key:'D'},issuetype:{name:'Bug'}}});if(mode==='unknown')throw Error('Connection lost');if(mode==='forbidden')return new Response('{}',{status:403,headers:{'content-type':'application/json'}});return Response.json({id:'123'});}};
 let chain=Promise.resolve();const tx=fn=>{const p=chain.then(()=>fn({set:async v=>{if(failStorage)throw Error('Disk full');Object.assign(all,structuredClone(v));}}));chain=p.catch(()=>{});return p;};
 const sender={id:'ext',tab:{id:1},frameId:0,url:base+'/browse/D-1'},call=(m,s=sender)=>JbpIssueAssistantWorker.handle({key:'D-1',account:'alice',...m},s,base,tx);
 assert.deepEqual(await call({op:'get'}),[]);assert.equal(calls.length,0);
 const analyze=id=>call({op:'analyze',id,snapshot:snap,mode:'review',criteria:'Criteria',destination:{endpoint:'https://model.example',model:'demo'}});
 let a=(await analyze('a')).record;assert.equal(calls.length,1);assert.equal(calls[0].ai.scope,'issue');assert.equal((await call({op:'get'}))[0].text,'Analysis <img>');
 a=await call({op:'save',id:'a',revision:a.revision,text:'Edited'});await assert.rejects(call({op:'save',id:'a',revision:2,text:'stale'}),/изменён/);
 account='bob';await assert.rejects(call({op:'publish',id:'a',revision:a.revision,text:'Edited'}),/другая/);assert.equal(calls.filter(x=>x.options?.method==='POST').length,0);account='alice';
 const concurrent=await Promise.allSettled([call({op:'publish',id:'a',revision:a.revision,text:'Edited'}),call({op:'publish',id:'a',revision:a.revision,text:'Edited'})]);assert.equal(concurrent.filter(x=>x.status==='fulfilled').length,1);assert.equal(calls.filter(x=>x.options?.method==='POST').length,1);assert.ok(JSON.parse(calls.find(x=>x.options?.method==='POST').options.body).body.endsWith(C.marker));
 a=(await call({op:'get'}))[0];assert.equal(a.state,'published');await assert.rejects(call({op:'publish',id:'a',revision:a.revision,text:'Again'}));
 let b=(await analyze('b')).record;mode='unknown';b=await call({op:'publish',id:'b',revision:b.revision,text:b.text});assert.equal(b.state,'unknown');const before=calls.length;await assert.rejects(call({op:'publish',id:'b',revision:b.revision,text:b.text}));assert.equal(calls.length,before);await assert.rejects(call({op:'delete',id:'b',revision:b.revision}));await call({op:'resolve',id:'b',revision:b.revision});
 let c=(await analyze('c')).record;mode='forbidden';c=await call({op:'publish',id:'c',revision:c.revision,text:c.text});assert.equal(c.state,'failed');mode='ok';c=await call({op:'publish',id:'c',revision:c.revision,text:c.text});assert.equal(c.state,'published');
 let d=(await analyze('d')).record;failStorage=true;let posts=calls.filter(x=>x.options?.method==='POST').length;await assert.rejects(call({op:'publish',id:'d',revision:d.revision,text:d.text}),/Disk full/);assert.equal(calls.filter(x=>x.options?.method==='POST').length,posts);failStorage=false;
 const network=JbpNetwork.fetch;JbpNetwork.fetch=async(...args)=>{const r=await network(...args);if(args[1].method==='POST')failStorage=true;return r;};await assert.rejects(call({op:'publish',id:'d',revision:d.revision,text:d.text}),/Disk full/);failStorage=false;JbpNetwork.fetch=network;d=(await call({op:'get'})).find(x=>x.id==='d');assert.equal(d.state,'pending');posts=calls.length;await assert.rejects(call({op:'publish',id:'d',revision:d.revision,text:d.text}));assert.equal(calls.length,posts);await assert.rejects(call({op:'resolve',id:'d',revision:d.revision}),/три минуты/);
 const read=await call({op:'load'});assert.equal(read.description,'Full body');assert.equal(read.source,'jira');assert.deepEqual(all.unrelated,{enabled:true});
 failStorage=true;const count=calls.length;await assert.rejects(analyze('e'),/Disk full/);assert.equal(calls.length,count);failStorage=false;
 for(const s of [{...sender,frameId:1},{...sender,url:base+'/browse/D-2'},{...sender,url:'https://evil.example/browse/D-1'}])await assert.rejects(call({op:'get'},s));
});

test('description comparison is bounded and distinguishes unknown from stale sources',()=>{
 assert.equal(C.freshness(snap,{...snap}).state,'same');assert.equal(C.freshness(snap,{...snap,description:'Changed'}).state,'changed');assert.equal(C.freshness(snap,{...snap,source:'jira'}).state,'unknown');assert.equal(C.freshness(null,snap).state,'unknown');
 const d=C.diff('one\ntwo\nthree','one\nnew\nthree');assert.deepEqual(d.rows.filter(r=>r.kind!=='add').map(r=>r.text),['one','two','three']);assert.deepEqual(d.rows.filter(r=>r.kind!=='remove').map(r=>r.text),['one','new','three']);assert.equal(d.limited,false);assert.equal(C.diff('x\n'.repeat(50000),'y\n'.repeat(30000)).limited,true);
 const r=C.record({id:'a',key:'D-1',revision:1,at:1,state:'ready',text:'Answer',payload:C.payload(snap,'rewrite','rules')});assert.equal(C.restored(r).state,'restored');assert.throws(()=>C.record({...r,state:'restored'}));
});
