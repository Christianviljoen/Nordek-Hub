"use strict";
const api=require("../assets/guided.js");
function tests(api){
 let n=0;const eq=(a,b)=>{if(a!==b)throw Error("Expected "+b+" got "+a);n++;};const reject=f=>{let ok=false;try{f();}catch{ok=true;}eq(ok,true);};
 const on="2026-12-16",at=on+"T00:00:00.000Z";let s=api.initial();const before=JSON.stringify(s);s=api.example(s,on,at);
 eq(JSON.stringify(api.initial()),before);eq(s.exampleLoaded,true);eq(s.jobs.length,2);eq(s.invoices.length,1);eq(s.photos.length,3);eq(s.quotes[0].subtotal,12000);eq(api.suggestedMinutes(s.quotes[0]),60);eq(s.jobs[0].booking.start,"09:00");eq(s.jobs[1].status,"Completed");eq(api.photosFor(s,s.quotes[1].id).length,2);reject(()=>api.example(s,on,at));
 s=api.saveQuote(s,{customerId:s.customers.at(-1).id,description:"Booking collision",issued:on,lines:[{type:"Service",description:"Test",quantity:"1",unitPrice:"50"}]});
 const q=s.quotes.at(-1).id;s=api.send(s,q,on);s=api.approve(s,q,on,"Test approval");const jid=s.jobs.at(-1).id,employeeId=s.employees.at(-1).id;
 reject(()=>api.reserve(s,jid,{scheduledDate:on,technicianId:employeeId,startTime:"09:30",endTime:"10:30"}));
 reject(()=>api.reserve(s,jid,{scheduledDate:on,technicianId:employeeId,startTime:"10:30",endTime:"10:00"}));
 s=api.reserve(s,jid,{scheduledDate:on,technicianId:employeeId,startTime:"10:00",endTime:"11:00"});eq(s.jobs.at(-1).booking.start,"10:00");
 s=api.reserve(s,jid,{scheduledDate:on,technicianId:employeeId,startTime:"11:00",endTime:"12:00"});eq(s.jobs.at(-1).booking.start,"11:00");
 reject(()=>api.addPhoto(s,{quoteId:q,jobId:s.jobs[0].id,stage:"After",caption:"Test",reference:"Test",at}));
 reject(()=>api.addPhoto(s,{quoteId:q,stage:"After",caption:"Test",reference:"Test",at}));
 reject(()=>api.addPhoto(s,{quoteId:q,stage:"Before",caption:"Test",reference:"Test",at,data:"data:image/svg+xml;base64,AAAA"}));
 s=api.addPhoto(s,{quoteId:q,jobId:jid,stage:"Before",caption:"Test",reference:"Test",at,data:"data:image/png;base64,AAAA"});eq(api.photosFor(s,q).length,1);
 eq(api.validate(JSON.parse(JSON.stringify(s))).photos.length,4);
 eq(s.projects.length,1);eq(s.quotes[0].projectId,s.projects[0].id);eq(s.quotes[1].projectId,s.projects[0].id);eq(api.documentsFor(s,s.quotes[0].id).length,2);eq(api.documentsFor(s,s.quotes[1].id).length,2);eq(s.obligations.length,2);eq(api.dueStatus(s.obligations[0],on),"Due within 30 days");eq(api.dueStatus(s.obligations[1],on),"Evidence missing");reject(()=>api.saveQuote(s,{customerId:"C-001",projectId:s.projects[0].id,description:"Wrong customer",issued:on,lines:[{type:"Service",description:"Test",quantity:"1",unitPrice:"1"}]}));
 const completed=s.jobs.find(j=>j.status==="Completed"),draft=s.invoices.find(i=>i.jobId===completed.id);
 reject(()=>api.prepareMyob(s,s.jobs[0].id,at));
 s=api.prepareMyob(s,completed.id,at);eq(s.invoices.length,1);eq(s.invoices[0].myobHandoff.status,"Prepared locally");
 const payload=api.myobPayload(s,completed.id);eq(payload.transmitted,false);eq(payload.totalCents,draft.total);eq(payload.reference,draft.id);eq(payload.evidence.length,2);eq(Object.hasOwn(payload,"estimatedCost"),false);
 eq(JSON.stringify(api.prepareMyob(s,completed.id,at)),JSON.stringify(s));eq(api.validate(s).invoices.length,1);
 return n;
}
console.log(tests(api)+" guided workflow assertions passed");
