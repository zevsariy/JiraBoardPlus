const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch({headless:true});try{
 const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',r=>{assert.equal(r.request().resourceType(),'document');return r.fulfill({contentType:'text/html',body:'<main></main>'});});await page.goto('https://jira.example/fixture');
 await page.addScriptTag({content:`globalThis.styleWrites=0;globalThis.registrations=0;globalThis.JbpTheme={register:()=>registrations++};const text=Object.getOwnPropertyDescriptor(Node.prototype,'textContent');Object.defineProperty(Node.prototype,'textContent',{...text,set(value){if(this.nodeName==='STYLE')styleWrites++;return text.set.call(this,value);}});`});
 await page.addScriptTag({path:'src/ui-theme.js'});
 const result=await page.evaluate(()=>{
  const cases=[];
  for(const native of [false,true])for(const compact of [false,true]){
   JbpUI.native=native;
   for(let i=0;i<20;i++){
    const host=document.createElement('article'),root=host.attachShadow({mode:'open'});document.body.append(host);
    root.innerHTML='<div class="tags"><button class="age">15 ч</button></div>';
    JbpUI.mount(root,compact);JbpUI.mount(root,!compact);
    const theme=root.querySelector('style[data-ui-theme]');
    if(root.querySelectorAll('style[data-ui-theme]').length!==1)throw Error('Duplicate theme');
    cases.push({root,native,compact,css:theme.textContent,profile:theme.dataset.uiTheme});
   }
  }
  const writes=styleWrites;
  for(const item of cases){const later=document.createElement('style');later.textContent=(item.native?'.tags .age':'.tags .age.age.age.age')+'{color:rgb(17,34,51)!important;transition:none!important}';item.root.append(later);if(getComputedStyle(item.root.querySelector('button')).color!=='rgb(17, 34, 51)')throw Error('Later overrides lost priority '+item.native+' '+item.compact+' '+getComputedStyle(item.root.querySelector('button')).color);}
  const first=cases[0].root.querySelector('style[data-ui-theme]');first.textContent='button{color:red}';first.remove();JbpUI.native=false;JbpUI.mount(cases[0].root,false);
  if(cases[0].root.querySelector('style[data-ui-theme]').textContent!==cases[0].css)throw Error('A mounted root poisoned the cached template');
  return {writes,registrations,cases:cases.map(({native,compact,css,profile})=>({native,compact,css,profile}))};
 });
 assert.ok(result.writes<=12,'Prepare at most four theme variants, not CSS strings for every root');
 assert.equal(result.registrations,41,'Extension roots register once; native Jira roots do not register');
 for(const item of result.cases){assert.equal(item.profile,item.native?'jira':'extension');assert.equal(item.css.split('button{min-height:28px;padding:4px 8px;font-size:12px}').length-1,item.compact?2:1);assert.equal(item.css.includes('Jira Server / AUI profile'),item.native);}
 assert.deepEqual(errors,[]);console.log('Shadow themes: bounded preparation, profile/compact variants, later overrides, independent clones and remount passed.');
 }finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
