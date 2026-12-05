const {test}=require('node:test'),assert=require('node:assert/strict');require('../src/work-calendar-core.js');require('../src/board-core.js');require('../src/onboarding-core.js');
test('wizard patch contains only changed active options; disabled options retain stored values',()=>{
 const base={...JbpBoard.defaults,daily:true,staleDays:9,teamField:'customfield_99'},v={...base,daily:false,staleDays:'bad',age:false,calendar:'bad',team:false,teamField:'invalid'};
 assert.deepEqual(JbpOnboarding.patch(v,base),{daily:false,team:false});assert.equal(base.staleDays,9);assert.equal(base.teamField,'customfield_99');
 assert.deepEqual(JbpOnboarding.patch({...base,staleDays:'12'},base),{staleDays:12});
 assert.throws(()=>JbpOnboarding.patch({...base,staleDays:'bad'},base));
 assert.deepEqual(JbpOnboarding.patch({...base,staleDays:'bad'},base,JbpOnboarding.groups.time),{});
});
test('wizard does not include unrelated settings, external calendar consent or AI',()=>{
 const base=JbpBoard.defaults;assert.deepEqual(JbpOnboarding.patch({...base,workCalendarEnabled:true,holidayConsent:true,aiEnabled:true,cardFields:'x'},base),{});
 assert.equal(new Set(JbpOnboarding.keys).size,JbpOnboarding.keys.length);
 for(const k of JbpOnboarding.keys)assert.ok(Object.hasOwn(base,k),k);
});
