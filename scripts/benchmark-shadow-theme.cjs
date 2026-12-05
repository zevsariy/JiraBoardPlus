const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
process.chdir(path.resolve(__dirname,'..'));
(async()=>{const browser=await chromium.launch({headless:true});try{
 const results=[],ref=process.argv[2];const source=ref?require('node:child_process').execFileSync('git',['show',ref+':src/ui-theme.js'],{encoding:'utf8'}):fs.readFileSync('src/ui-theme.js','utf8');
 for(const mode of ['current','clone','adopted'])for(let sample=0;sample<3;sample++){
  const page=await browser.newPage();await page.route('**/*',r=>{assert.equal(r.request().resourceType(),'document');return r.fulfill({contentType:'text/html',body:'<main></main>'});});await page.goto('https://jira.example/fixture');
  const session=await page.context().newCDPSession(page);await session.send('Performance.enable');await session.send('Emulation.setCPUThrottlingRate',{rate:Number(process.env.JBP_CPU_RATE)||1});
  await page.addScriptTag({content:source});
  const measured=await page.evaluate(mode=>{
   JbpUI.native=true;let template,sheet;const start=performance.now();
   if(mode!=='current'){
    const probe=document.createElement('div').attachShadow({mode:'open'});JbpUI.mount(probe,true);template=probe.querySelector('style[data-ui-theme]');
    if(mode==='adopted'){sheet=new CSSStyleSheet();sheet.replaceSync(template.textContent);}
   }
   for(let i=0;i<300;i++){
    const host=document.createElement('article'),root=host.attachShadow({mode:'open'});
    root.innerHTML='<style>.tags button{font:11px sans-serif}</style><div class="tags"><button class="age">15 ч</button><button class="overdue">Просрочено</button></div>';
    if(mode==='current')JbpUI.mount(root,true);else if(mode==='clone')root.append(template.cloneNode(true));else root.adoptedStyleSheets=[sheet];
    // Existing consumers append local overrides after mounting the common theme.
    const later=document.createElement('style');later.textContent='.tags .age{color:rgb(17,34,51)!important}';root.append(later);
    document.querySelector('main').append(host);
   }
   const mountMs=performance.now()-start,button=document.querySelector('article').shadowRoot.querySelector('button'),style=getComputedStyle(button);
   return {mountMs,color:style.color,height:button.getBoundingClientRect().height,font:style.fontSize};
  },mode);
  await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  const metrics=await session.send('Performance.getMetrics'),get=n=>metrics.metrics.find(x=>x.name===n).value;
  results.push({mode,sample,...measured,taskMs:get('TaskDuration')*1000,layoutMs:get('LayoutDuration')*1000,nodes:get('Nodes')});await page.close();
 }
 console.log(JSON.stringify(results,null,2));
 assert.ok(results.filter(r=>r.mode==='current'||r.mode==='clone').every(r=>r.color==='rgb(17, 34, 51)'));
 }finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
