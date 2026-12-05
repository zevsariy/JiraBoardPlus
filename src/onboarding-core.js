/* Shared wizard scope: changing a feature never resets its inactive options. */
globalThis.JbpOnboarding=(()=>{
 const groups={process:['workStatusNames','doneStatusNames','doneCategory'],daily:['visuals','daily','summary','stale','staleDays','unassigned','overdue','dueSoon','dueSoonDays','dueDateField','flagged'],time:['age','source','calendar','timeUnit','timeMode','agePopup'],sprint:['scope','scopeOutline','scopeLabel','scopeFill','color','fillColor','borderWidth','sprintTools','sprintExport','sprintAssignee','sprintMetrics','sprintHealth'],details:['team','teamField','build','buildStatusNames','buildField'],backlog:['backlog']};
 const parents={daily:['summary','stale','staleDays','unassigned','overdue','dueSoon','dueSoonDays','dueDateField','flagged'],age:['source','calendar','timeUnit','timeMode','agePopup'],scope:['scopeOutline','scopeLabel','scopeFill','color','fillColor','borderWidth'],sprintTools:['sprintExport','sprintAssignee','sprintMetrics','sprintHealth'],team:['teamField'],build:['buildStatusNames','buildField']};
 const keys=Object.values(groups).flat();
 function active(key,v){for(const [parent,children]of Object.entries(parents))if(children.includes(key)&&!v[parent])return false;
  if(key==='staleDays')return !!v.stale;
  if(key==='dueSoonDays')return !!v.dueSoon;
  if(key==='dueDateField')return !!(v.overdue||v.dueSoon);
  if(key==='calendar')return v.source==='timepiece';
  if(['color','borderWidth'].includes(key))return !!v.scopeOutline;
  if(key==='fillColor')return !!v.scopeFill;
  return true;
 }
 function patch(values,baseline,scope=keys){const changed=scope.filter(k=>Object.hasOwn(values,k)&&active(k,values)&&String(values[k])!==String(baseline[k]));const p=Object.fromEntries(changed.map(k=>[k,values[k]]));const valid=JbpBoard.validate({...baseline,...p});return Object.fromEntries(changed.map(k=>[k,valid[k]]));}
 return {groups,parents,keys,active,patch};
})();
