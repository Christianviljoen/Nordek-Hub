"use strict";
const api=require("../assets/field-flow.js");
function tests(api){
 let n=0;const eq=(a,b)=>{if(a!==b)throw Error("Expected "+b+" got "+a);n++},reject=f=>{let ok=false;try{f()}catch{ok=true}eq(ok,true)};
 const on="2026-12-16",at=on+"T00:00:00.000Z",end=on+"T08:00:00.000Z";let s=api.initial();s=api.saveEmployee(s,{name:"Demo technician",role:"Tech",status:"Active"});s=api.shiftOpen(s,"EMP-001",at);reject(()=>api.shiftOpen(s,"EMP-001",at));
 s=api.openVisit(s,{employeeId:"EMP-001",customerId:"C-001",site:"Demo site"},at);const vid="VIS-001",v=()=>s.visits[0];eq(api.phase(s,v()),"Safety review");
 const q={customerId:"C-001",description:"Demo work",issued:on,lines:[{type:"Material",itemId:"P-001",description:"Cable",quantity:"2",unitPrice:"100"}]};
 reject(()=>api.visitQuote(s,vid,q));s=api.assess(s,vid,{result:"Hold",reviewer:"Demo",notes:"Unresolved issue"},at);reject(()=>api.visitQuote(s,vid,q));
 s=api.assess(s,vid,{result:"Reviewed",reviewer:"Demo",notes:"Fictional review only",confirm:"yes"},at);s=api.photo(s,vid,{stage:"Before",caption:"Before",reference:"Demo before"},at);eq(v().prePhotos.length,1);s=api.visitQuote(s,vid,q);eq(v().prePhotos.length,0);eq(s.photos.length,1);s=api.present(s,vid,on);reject(()=>api.approve(s,"Q-001",on,"Bypass"));s=api.accept(s,vid,{on,name:"Demo customer",po:"CPO-1",confirm:"yes"},at);eq(s.jobs.length,1);eq(s.photos[0].jobId,"WO-001");
 reject(()=>api.start(s,vid,{on,start:"09:00",end:"10:00"},at));s=api.release(s,vid);eq(api.held(s,"P-001"),200);eq(api.stock(s,"P-001"),800);
 s=api.start(s,vid,{on,start:"09:00",end:"10:00"},at);reject(()=>api.use(s,vid,"P-001","3",at));s=api.use(s,vid,"P-001","1",at);eq(api.stock(s,"P-001"),700);eq(api.held(s,"P-001"),100);reject(()=>api.closeShift(s,"SH-001",end));reject(()=>api.finish(s,vid,{on,name:"Customer",summary:"Done",confirm:"yes",reconcile:"yes"},at));s=api.photo(s,vid,{stage:"After",caption:"After",reference:"Demo after"},at);s=api.finish(s,vid,{on,name:"Customer",summary:"Done",confirm:"yes",reconcile:"yes"},at);eq(api.held(s,"P-001"),0);eq(api.stock(s,"P-001"),700);eq(s.invoices.length,1);eq(s.invoices[0].myobHandoff.status,"Prepared locally");s=api.closeShift(s,"SH-001",end);eq(s.shifts[0].summary.minutes,480);eq(s.shifts[0].summary.items[0].used,100);eq(s.shifts[0].summary.visits[0].customerPO,"CPO-1");reject(()=>api.closeShift(s,"SH-001",end));eq(api.validate(JSON.parse(JSON.stringify(s))).visits.length,1);return n;
}
console.log(tests(api)+" field flow assertions passed");
