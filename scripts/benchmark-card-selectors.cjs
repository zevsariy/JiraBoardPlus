// Compare field selector strategies on synthetic cards; never accesses user Jira.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch({headless:true});try{
 const page=await browser.newPage();await page.route('**/*',r=>r.abort());await page.setContent('<main></main>');
 const result=await page.evaluate(()=>{
  const selectors=['.ghx-summary','.ghx-status','.ghx-avatar img','.ghx-type','[data-field-id]','.ghx-parent-key','.ghx-epic-link'];
  function separate(card){return selectors.map(s=>s==='[data-field-id]'?[...card.querySelectorAll(s)].find(n=>n.getAttribute('data-field-id')==='customfield_10200'):card.querySelector(s));}
  function combined(card){const nodes=[...card.querySelectorAll(selectors.join(','))];return selectors.map(s=>nodes.find(n=>n.matches(s)&&(s!=='[data-field-id]'||n.getAttribute('data-field-id')==='customfield_10200')));}
  const out=[];for(const rich of [false,true]){
   document.querySelector('main').innerHTML=Array.from({length:3000},(_,i)=>'<article><span class="ghx-summary">Task '+i+'</span>'+(rich?'<div class="ghx-avatar"><img title="Alice"></div><span class="ghx-type" title="Task"></span><span class="ghx-status">Doing</span><span data-field-id="other">Other</span><span data-field-id="customfield_10200">Team</span><span class="ghx-parent-key">D-1</span><span class="ghx-epic-link">Epic</span>':'')+'</article>').join('');
   const cards=[...document.querySelectorAll('article')];
   for(const c of cards){const a=separate(c),b=combined(c);if(a.some((n,i)=>(n||null)!==(b[i]||null)))throw Error('Different matched field nodes');}
   const samples={separate:[],combined:[]};let checksum=0;
   for(let round=0;round<12;round++)for(const [name,fn]of round%2?[['combined',combined],['separate',separate]]:[['separate',separate],['combined',combined]]){
    const start=performance.now();for(const c of cards)checksum+=fn(c).filter(Boolean).length;const ms=performance.now()-start;if(round>1)samples[name].push(ms);
   }
   const median=a=>[...a].sort((a,b)=>a-b)[Math.floor(a.length/2)];out.push({rich,cards:cards.length,checksum,separateMedianMs:median(samples.separate),combinedMedianMs:median(samples.combined),samples});
  }return out;
 });assert.equal(result.length,2);console.log(JSON.stringify(result,null,2));
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
