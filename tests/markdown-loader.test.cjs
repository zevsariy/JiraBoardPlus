const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
test('Markdown loader is local, document-scoped, deduplicated and retries failed injection',async()=>{
 const injections=[];let loaded=false,fail=false;
 const ctx=vm.createContext({URL,read:async()=>({baseUrl:'https://jira.example'}),JbpConnection:{from:x=>x},isJiraPage:(url,base)=>url?.startsWith(base+'/'),chrome:{runtime:{id:'test',getURL:f=>'chrome-extension://test/'+f},storage:{local:{get:()=>{throw Error('Loader must not read AI settings');}}},scripting:{executeScript:async options=>{injections.push(options);if(options.func)return [{result:loaded}];if(fail)throw Error('Document gone');loaded=true;return [{}];}}}});
 vm.runInContext(fs.readFileSync(require.resolve('../src/ai-worker.js'),'utf8'),ctx);
 const sender={id:'test',url:'https://jira.example/secure/RapidBoard.jspa',tab:{id:5},frameId:0,documentId:'fixture-document'};
 const load=s=>ctx.aiMessage({type:'aiMarkdownLoad'},s||sender);
 await Promise.all([load(),load(),load()]);assert.equal(injections.length,2);
 assert.deepEqual(JSON.parse(JSON.stringify(injections[1])),{target:{tabId:5,documentIds:['fixture-document']},files:['src/vendor/marked.umd.js']});
 await load();assert.equal(injections.length,3,'Already loaded parser only needs a probe');
 for(const patch of [{id:'other'},{url:'https://other.example/'},{frameId:1},{tab:undefined},{url:'chrome-extension://test/settings.html'}])await assert.rejects(load({...sender,...patch}));
 assert.equal(injections.length,3,'Invalid sources must never inject');
 loaded=false;fail=true;await assert.rejects(load(),/Document gone/);fail=false;await load();assert.equal(loaded,true);
});
