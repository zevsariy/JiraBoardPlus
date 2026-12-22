const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');

(async()=>{
 const browser=await chromium.launch({channel:process.env.JBP_TEST_CHANNEL||'chromium'});
 try{
  const page=await browser.newPage();
  const requests=[];
  await page.route('**/*',route=>{requests.push(route.request().url());return route.abort();});
  await page.setContent(`<form>
   <div class="wiki-edit-content"><textarea name="description" id="description" hidden></textarea>
   <div class="rte-container"><iframe class="tox-edit-area__iframe" id="mce_10_ifr"></iframe></div></div>
   <div class="field-group"><label>Epic Link</label><select hidden multiple class="js-epic-picker" name="customfield_10100"></select></div>
   <div class="field-group"><label>Labels</label><select hidden multiple id="labels" name="labels"></select></div>
  </form>`);
  await page.evaluate(()=>{
   const frame=document.querySelector('iframe');
   const editor={getElement:()=>frame,getBody:()=>frame.contentDocument.body,
    undoManager:{transact:fn=>fn()},setContent:s=>frame.contentDocument.body.innerHTML=s,
    getContent:()=>frame.contentDocument.body.innerHTML};
   window.tinymce={get:id=>id==='mce_10'?editor:null};
   window.require=name=>name==='jira/ajs/list/item-descriptor'?class Item{constructor(v){Object.assign(this,v)}}:null;
   const on=(event,selector,fn)=>{
    if(event.split('.')[0]!=='initialized')return;
    for(const target of document.querySelectorAll(selector)){
     const clear=()=>target.replaceChildren();
     const addItem=({label,value})=>target.add(new Option(label,value,true,true));
     fn({target},{model:{$element:[target]},clear,clearLozenges:clear,addItem,setSelection(v){clear();addItem(v)}});
    }
   };
   window.AJS={$:Object.assign(()=>({on}),{fn:{on}})};
  });
  for(const file of ['composer-fields-bridge','composer-rich','composer-fields'])
   await page.addScriptTag({path:path.join(__dirname,'../src/'+file+'.js')});
  await page.evaluate(()=>window.dispatchEvent(new Event('load')));
  for(const editing of [false,true]){
   const result=await page.evaluate(editing=>{
    const f=document.forms[0],fields=JbpComposerFields;
    if(editing)f.elements.customfield_10100.add(new Option('Delivery','key:QA-25',true,true));
    const entries=[{field:'description',kind:'text',values:['*Check*']},
     {field:'customfield_10100',kind:'select',values:['key:QA-17'],choices:[{id:'key:QA-17',text:'Platform'}]},
     {field:'labels',kind:'multi',values:['qa','ui-check','qa']}];
    const plan=fields.plan(f,entries);
    const read=()=>[document.querySelector('iframe').contentDocument.body.innerHTML,
     new FormData(f).getAll('customfield_10100'),new FormData(f).getAll('labels')];
    const before=read();
    fields.apply(f,plan);
    const after=read(),captured=fields.list(f);
    fields.apply(f,plan.map(p=>({...p,before:p.read(),after:p.before})));
    return {before,after,captured,restored:read()};
   },editing);
   assert.match(result.after[0],/<(strong|b)>Check<\//);
   assert.deepEqual(result.after.slice(1),[['key:QA-17'],['qa','ui-check']]);
   assert.deepEqual(result.captured.find(f=>f.label==='Epic Link').choices,[{id:'key:QA-17',text:'Platform'}]);
   assert.deepEqual(result.restored,result.before);
  }
  assert.deepEqual(requests,[]);
  console.log('Jira AUI Create/Edit, TinyMCE iframe, Epic, Labels and rollback passed');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
