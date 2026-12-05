const fs=require('node:fs');
const assert=require('node:assert/strict');
const files=process.argv.slice(2);assert.equal(files.length,2,'Usage: node scripts/compare-heaps.cjs before.heapsnapshot after.heapsnapshot');
function summarize(file){
 const dump=JSON.parse(fs.readFileSync(file,'utf8')),meta=dump.snapshot.meta,fields=meta.node_fields,width=fields.length;
 const at=Object.fromEntries(['type','name','id','self_size'].map(key=>[key,fields.indexOf(key)]));
 assert.ok(Object.values(at).every(index=>index>=0),'Unsupported heap schema');
 const types=meta.node_types[at.type],groups=new Map(),ids=new Set(),byType={};let bytes=0;
 for(let offset=0;offset<dump.nodes.length;offset+=width){
  const type=types[dump.nodes[offset+at.type]],name=dump.strings[dump.nodes[offset+at.name]],size=dump.nodes[offset+at.self_size],id=dump.nodes[offset+at.id];
  const key=type+' / '+name,row=groups.get(key)||{count:0,bytes:0};row.count++;row.bytes+=size;groups.set(key,row);ids.add(id);bytes+=size;byType[type]??={count:0,bytes:0};byType[type].count++;byType[type].bytes+=size;
 }
 return {groups,ids,bytes,byType};
}
const before=summarize(files[0]),after=summarize(files[1]),deltas=[];
for(const key of new Set([...before.groups.keys(),...after.groups.keys()])){
 const a=before.groups.get(key)||{count:0,bytes:0},b=after.groups.get(key)||{count:0,bytes:0};
 if(a.count!==b.count||a.bytes!==b.bytes)deltas.push({name:key.slice(0,160),countDelta:b.count-a.count,bytesDelta:b.bytes-a.bytes,beforeCount:a.count,afterCount:b.count});
}
const typeDeltas=Object.fromEntries([...new Set([...Object.keys(before.byType),...Object.keys(after.byType)])].map(type=>[type,{count:(after.byType[type]?.count||0)-(before.byType[type]?.count||0),bytes:(after.byType[type]?.bytes||0)-(before.byType[type]?.bytes||0)}]));
console.log(JSON.stringify({typeDeltas,before:{nodes:before.ids.size,bytes:before.bytes},after:{nodes:after.ids.size,bytes:after.bytes},newNodes:[...after.ids].filter(id=>!before.ids.has(id)).length,removedNodes:[...before.ids].filter(id=>!after.ids.has(id)).length,growth:deltas.sort((a,b)=>b.bytesDelta-a.bytesDelta).slice(0,30),shrinkage:deltas.sort((a,b)=>a.bytesDelta-b.bytesDelta).slice(0,10)},null,2));
