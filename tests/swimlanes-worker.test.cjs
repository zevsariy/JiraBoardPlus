const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const JbpSwimlanes=require('../src/swimlanes-core.js');
const base='https://jira.example/team';
const board='4',key='jbpLaneTimer:'+base+':4',profileKey='jbpSwimlanes:'+base+':4';
function fixture(){
  const local={},session={},alarms=new Map(),tabs=new Map(),queries=[];
  const area=db=>({
    get:async k=>({[k]:structuredClone(db[k])}),
    set:async o=>Object.assign(db,structuredClone(o)),
    remove:async k=>delete db[k]
  });
  const chrome={
    permissions:{contains:async()=>true},
    alarms:{get:async k=>alarms.get(k),clear:async k=>alarms.delete(k),create:async(k,v)=>alarms.set(k,v)},
    storage:{local:area(local),session:area(session)},
    tabs:{
      query:async()=>[...tabs.values()],get:async id=>tabs.get(id),
      create:async o=>{tabs.set(8,{...o,id:8});return tabs.get(8);},
      update:async(id,o)=>Object.assign(tabs.get(id),o),remove:async id=>tabs.delete(id)
    }
  };
  const config={jql:'project = QA',components:true};
  const profile=local[profileKey]={config,saved:{'component-4':{id:'17',query:'"Epic Link" in (QA-1)',name:'Manual'}}};
  const data=[{id:'1',key:'QA-1',fields:{components:[{id:'4',name:'A'}]}}];
  const context=vm.createContext({chrome,URL,crypto,read:async()=>({baseUrl:base}),JbpConnection:{from:x=>x},
    JbpSwimlanes:{...JbpSwimlanes,client:()=>async q=>{queries.push(q);return data;}}});
  const api=vm.runInContext(fs.readFileSync(require.resolve('../src/swimlanes-worker.js'),'utf8')+';JbpLaneSchedule',context);
  const send=(op,params={},id=8)=>api.message({op,board,...params},{tab:{id}},base);
  const enable=()=>send('set',{minutes:60,config:{components:true,jql:config.jql}});
  return {api,enable,profile,queries,local,alarms,tabs,data,send,session};
}
test('default off, opt-in and restore do not search or modify profile',async()=>{
  const {api,local,alarms,enable,queries,send}=fixture();
  const before=structuredClone(local[profileKey]);
  await api.restore(local);
  await api.tick(key);
  assert.equal(alarms.size,0);
  await assert.rejects(send('set',{minutes:1,config:before.config}));
  await enable();
  alarms.clear();
  await api.restore(local);
  assert.equal(alarms.get(key).periodInMinutes,60);
  await send('set',{minutes:0});
  await api.tick(key);
  assert.equal(alarms.size,0);
  assert.deepEqual(queries,[]);
  assert.deepEqual(local[profileKey],before);
});
test('settings tab, changed config and stable groups skip work',async()=>{
  const {api,enable,tabs,queries,profile}=fixture();
  await enable();
  tabs.set(2,{url:base+'/secure/RapidView.jspa?rapidView=4'});
  await api.tick(key);
  assert.equal(queries.length,0);
  tabs.clear();
  await Promise.all([api.tick(key),api.tick(key)]);
  assert.equal(queries.length,1);
  assert.equal(tabs.size,0);
  profile.config.jql='different';
  await api.tick(key);
  assert.equal(queries.length,1);
});
test('only the inactive job tab may write, disabling cancels it, never closes user tabs',async()=>{
  const {api,enable,tabs,data,send,session}=fixture();
  await enable();
  data.push({...data[0],key:'QA-2'});
  await api.tick(key);
  assert.equal(tabs.get(8).active,false);
  assert.equal((await send('job')).groups[0].query,'"Epic Link" in (QA-1, QA-2)');
  assert.equal(await send('job',{},9),null);
  await assert.rejects(send('check',{},9));
  tabs.get(8).active=true;
  await assert.rejects(send('check'));
  tabs.get(8).active=false;
  await send('set',{minutes:0});
  await assert.rejects(send('check'));
  tabs.get(8).url=base+'/browse/QA-1';
  await api.tick('jbpLaneClose:8');
  assert.equal(tabs.size,1);
  assert.equal(Object.keys(session).length,0);
  assert.equal(await send('status'),null);
});
test('empty result never deletes, conflicts and manual names are protected',async()=>{
  const {api,enable,tabs,data,profile}=fixture();
  await enable();
  data.length=0;
  await api.tick(key);
  assert.equal(tabs.size,0);
  const groups=[{id:'component-4',name:'Auto',query:'new'}];
  const plan=row=>JbpSwimlanes.automatic(JbpSwimlanes.plan(groups,[row],profile.saved,true));
  assert.deepEqual(plan({id:'17',name:'Mine',query:'changed manually'}),[]);
  assert.equal(plan({...profile.saved['component-4'],name:'Mine'})[0].name,'Mine');
  assert.deepEqual(JbpSwimlanes.automatic([{kind:'Удалить'}]),[]);
});
test('successful sync closes its own tab and records result separately',async()=>{
  const {api,enable,tabs,data,send}=fixture();
  await enable();
  data[0].key='QA-3';
  await api.tick(key);
  await send('finish',{result:'updated'});
  assert.equal(tabs.size,0);
  assert.equal((await send('status')).message,'updated');
});
