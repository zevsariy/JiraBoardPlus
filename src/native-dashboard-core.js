/* Personal geometry only. No gadget data, Jira layout API or network calls. */
globalThis.JbpNativeDashboard=(()=>{
 const validId=v=>typeof v==='string'&&/^[1-9]\d{0,14}$/.test(v);
 function dashboardId(href,meta=''){
  let u;try{u=new URL(href);}catch{return null;}
  if(!/\/secure\/Dashboard\.jspa$/.test(u.pathname))return null;
  const ids=[...u.searchParams.getAll('selectPageId'),...u.searchParams.getAll('pageId')];
  if(ids.some(v=>!validId(v))||new Set(ids).size>1||meta&&!validId(meta))return null;
  if(ids.length&&meta&&ids[0]!==meta)return null;
  return ids[0]||meta||null;
 }
 function profile(v={version:3,revision:0,enabled:false,items:[]}){
  if(!v||![1,2,3].includes(v.version)||!Number.isSafeInteger(v.revision)||v.revision<0||typeof v.enabled!=='boolean'||!Array.isArray(v.items)||v.items.length>100)throw Error('Некорректная личная раскладка дашборда.');
  const seen=new Set(),items=v.items.map(x=>{const columns=v.version===1?12:(x?.columns??12);if(!x||!validId(x.id)||seen.has(x.id)||!Number.isInteger(columns)||columns<1||columns>12||!Number.isInteger(x.width)||x.width<1||x.width>columns||v.version===1&&![4,6,8,12].includes(x.width)||typeof x.newRow!=='boolean')throw Error('Некорректные размеры или повторяющиеся ID гаджетов.');const height=v.version===3?(x.height??null):null;if(height!==null&&(!Number.isInteger(height)||height<120||height>3000))throw Error('Высота содержимого должна быть целым числом от 120 до 3000 px.');seen.add(x.id);return {id:x.id,width:x.width,columns,newRow:x.newRow,...(height===null?{}:{height})};});
  return {version:3,revision:v.revision,enabled:v.enabled,items};
 }
 // Rows are derived from the visible sequence. Gadgets never need DOM wrappers or reparenting.
 function layout(value,visible){
  const p=profile(value),present=visible?new Set(visible):null,rows=[];let row;
  for(const item of p.items){if(present&&!present.has(item.id))continue;if(!row||item.newRow||row.columns!==item.columns||row.used+item.width>row.columns){row={columns:item.columns,used:0,items:[]};rows.push(row);}row.items.push({...item,start:row.used});row.used+=item.width;}
  // Union of fractional boundaries: at most 47 tracks for 1..12 columns, not an enormous LCM grid.
  const boundaries=[...new Set([0,1,...rows.flatMap(r=>r.items.flatMap(x=>[x.start/r.columns,(x.start+x.width)/r.columns]))])].sort((a,b)=>a-b);
  return {rows,tracks:boundaries.slice(1).map((v,i)=>v-boundaries[i]),items:rows.flatMap((r,i)=>r.items.map(x=>({...x,row:i+1,columnStart:boundaries.indexOf(x.start/r.columns)+1,columnEnd:boundaries.indexOf((x.start+x.width)/r.columns)+1})))};
 }
 function setColumns(value,anchor,columns,visible){
  if(!Number.isInteger(columns)||columns<1||columns>12)throw Error('Выберите от 1 до 12 колонок.');const p=profile(value),rows=layout(p,visible).rows,index=rows.findIndex(r=>r.items.some(x=>x.id===anchor));if(index<0)return p;
  const row=rows[index];if(row.columns===columns)return p;const widths=row.items.map(x=>Math.max(1,Math.floor(x.width*columns/row.columns))),target=Math.max(row.items.length,Math.round(row.used*columns/row.columns));
  let total=widths.reduce((a,b)=>a+b,0);const order=row.items.map((x,i)=>({i,remainder:x.width*columns/row.columns-Math.floor(x.width*columns/row.columns)})).sort((a,b)=>b.remainder-a.remainder);
  while(total<target){for(const {i}of order){if(total>=target)break;if(widths[i]<columns){widths[i]++;total++;}}}
  while(total>target){const i=widths.findIndex(w=>w>1);if(i<0)break;widths[i]--;total--;}
  const changes=new Map(row.items.map((x,i)=>[x.id,{columns,width:widths[i],...(i===0&&index>0?{newRow:true}:{})}]));const next=rows[index+1]?.items[0]?.id;
  return profile({...p,items:p.items.map(x=>({...x,...changes.get(x.id),...(x.id===next?{newRow:true}:{})}))});
 }
 function storageKey(base,account,dashboard){if(!validId(String(dashboard))||typeof account!=='string'||!account.trim()||account.length>200)throw Error('Не определён пользователь или ID дашборда.');return `jbpNativeDashboard:${encodeURIComponent(base)}:${encodeURIComponent(account)}:${dashboard}`;}
 function reconcile(value,observed){const p=profile(value),seen=new Set(p.items.map(x=>x.id)),present=new Set(observed.map(x=>x.id)),added=observed.filter(x=>!seen.has(x.id)).map(x=>({id:x.id,width:x.width||6,newRow:false}));let spare=100-present.size;const kept=p.items.filter(x=>present.has(x.id)||spare-->0);return profile({...p,items:[...kept,...added]});}
 function move(value,id,before){const p=profile(value),item=p.items.find(x=>x.id===id);if(!item||id===before)return p;const items=p.items.filter(x=>x.id!==id),index=before==null?items.length:items.findIndex(x=>x.id===before);if(index<0)return p;items.splice(index,0,item);return {...p,items};}
 return {validId,dashboardId,profile,storageKey,reconcile,move,layout,setColumns};
})();
