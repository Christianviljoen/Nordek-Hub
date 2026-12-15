"use strict";
const legacy=require("../assets/core.js"),ops=require("../assets/operations.js");
function tests(ops,legacy){
 let n=0;function eq(a,b){if(a!==b)throw Error("Expected "+b+", got "+a);n++;}function reject(f){let ok=false;try{f();}catch{ok=true;}eq(ok,true);}
 const day="2026-12-16",at=day+"T00:00:00.000Z";
 let s=ops.initial();eq(s.version,2);eq(s.items.length,3);eq(ops.stock(s,"P-001"),800);eq(s.items[0].cost,null);
 s=ops.saveCustomer(s,{name:"Test Company",contact:"A. Test",email:"test@example.invalid",phone:"123",siteAddress:"Test site",billingAddress:"Test billing",abn:"",notes:"Demo"});eq(s.customers[1].contact,"A. Test");
 reject(()=>ops.saveCustomer(s,{name:"Invalid",email:"bad"}));s=ops.saveCustomer(s,{...s.customers[1],phone:"456"},"C-002");eq(s.customers[1].phone,"456");
 s=ops.saveItem(s,{sku:"CAT6-305",name:"Cable",unit:"box",location:"ADL-WH",cost:"100",sale:"150",reorder:"2"},"P-001");
 eq(s.items[0].cost,10000);eq(s.items[0].sale,15000);reject(()=>ops.saveItem(s,{sku:"cat6-305",name:"Duplicate",unit:"box",location:"A"}));
 s=ops.movement(s,"P-001","Receipt","2","Delivery",at);eq(ops.stock(s,"P-001"),1000);
 reject(()=>ops.movement(s,"P-001","Issue","11","Issue",at));
 const q={customerId:"C-002",description:"Install network",siteAddress:"Test site",issued:day,validUntil:"2027-01-01",reference:"RFQ",terms:"Demo terms",lines:[{type:"Material",itemId:"P-001",description:"Cable",quantity:"3",unitPrice:"150"},{type:"Labour",description:"Installation",quantity:"4",unitPrice:"120"}]};
 s=ops.saveQuote(s,q);eq(s.quotes[0].total,102300);eq(s.jobs.length,0);
 reject(()=>ops.approve(s,"Q-001",day,"email"));s=ops.saveQuote(s,{...q,description:"Updated scope"},"Q-001");eq(s.quotes[0].description,"Updated scope");
 s=ops.send(s,"Q-001",day);eq(s.quotes[0].status,"Sent");eq(s.jobs.length,0);
 reject(()=>ops.saveQuote(s,q,"Q-001"));reject(()=>ops.approve(s,"Q-001",day,""));reject(()=>ops.approve(s,"Q-001","2027-02-01","email"));
 s=ops.approve(s,"Q-001",day,"Email approval TEST-1");eq(s.quotes[0].status,"Accepted");eq(s.jobs[0].status,"Awaiting scheduling");eq(s.jobs.length,1);reject(()=>ops.approve(s,"Q-001",day,"again"));
 reject(()=>ops.advance(s,"WO-001",at));reject(()=>ops.invoice(s,"WO-001"));
 s=ops.saveEmployee(s,{name:"Demo tech",role:"Technician",specialisation:"Networking",status:"Active",email:"demo@example.invalid"});eq(s.employees[0].id,"EMP-001");
 reject(()=>ops.saveEmployee(s,{name:"Bad",role:"Tech",status:"Other"}));
 s=ops.schedule(s,"WO-001",{scheduledDate:day,technicianId:"EMP-001",instructions:"Test"});eq(s.jobs[0].status,"Scheduled");eq(s.jobs[0].technicianId,"EMP-001");eq(s.jobs[0].technician,"Demo tech");
 s=ops.saveEmployee(s,{...s.employees[0],name:"Renamed tech",status:"Inactive"},"EMP-001");eq(s.jobs[0].technician,"Demo tech");reject(()=>ops.schedule(s,"WO-001",{scheduledDate:day,technicianId:"EMP-001"}));reject(()=>ops.time(s,"WO-001",day,1,"early"));
 s=ops.advance(s,"WO-001",at);eq(s.jobs[0].status,"In progress");eq(s.jobs[0].startedAt,at);reject(()=>ops.signOff(s,"WO-001",day,"Customer","Ref",""));s=ops.note(s,"WO-001","Test note",at);eq(s.jobs[0].notes.length,1);
 s=ops.time(s,"WO-001",day,"3.5","Installation");eq(s.jobs[0].timeEntries[0].hours,350);reject(()=>ops.time(s,"WO-001",day,21,"too much"));
 s=ops.movement(s,"P-001","Job usage","3","Used on job",at,"WO-001");eq(ops.stock(s,"P-001"),700);eq(s.movements.at(-1).jobId,"WO-001");
 reject(()=>ops.complete(s,"WO-001",day,""));s=ops.complete(s,"WO-001",day,"Installation complete");eq(s.jobs[0].status,"Completed");eq(s.jobs[0].completion.summary,"Installation complete");reject(()=>ops.time(s,"WO-001",day,1,"late"));reject(()=>ops.movement(s,"P-001","Job usage",1,"late",at,"WO-001"));
 s=ops.signOff(s,"WO-001",day,"Demo customer","External email","Acknowledged");eq(s.jobs[0].signOff.reference,"External email");reject(()=>ops.signOff(s,"WO-001",day,"Demo customer","Again",""));s=ops.invoice(s,"WO-001");eq(s.invoices[0].total,102300);reject(()=>ops.invoice(s,"WO-001"));
 s=ops.saveCustomer(s,{...s.customers[1],name:"Changed name"},"C-002");eq(s.quotes[0].customerSnapshot.name,"Test Company");
 s=ops.saveQuote(s,q);s=ops.send(s,"Q-002",day);s=ops.decline(s,"Q-002",day,"Not proceeding");eq(s.jobs.length,1);eq(s.quotes[1].status,"Declined");
 eq(ops.validate(JSON.parse(JSON.stringify(s))).invoices.length,1);reject(()=>ops.validate({...s,quotes:[{...s.quotes[0],total:0},s.quotes[1]]}));reject(()=>ops.validate({...s,jobs:[]}));
 let old=legacy.initial();old=legacy.quote(old,"C-001","Old job",450,4,120);old=legacy.accept(old,"Q-001");old=legacy.advance(old,"WO-001");old=legacy.advance(old,"WO-001");old=legacy.invoice(old,"WO-001");const saved=JSON.stringify(old);
 let rev=ops.initial();rev=ops.saveQuote(rev,{...q,customerId:"C-001"});rev=ops.send(rev,"Q-001",day);rev=ops.revise(rev,"Q-001",day,"Changed scope");eq(rev.quotes[0].status,"Superseded");eq(rev.quotes[1].revisesQuoteId,"Q-001");eq(rev.quotes[1].status,"Draft");eq(rev.jobs.length,0);reject(()=>ops.approve(rev,"Q-001",day,"Old approval"));eq(ops.validate(rev).quotes.length,2);
 const migrated=ops.migrate(old);eq(JSON.stringify(old),saved);eq(migrated.invoices[0].total,102300);eq(migrated.jobs[0].status,"Completed");eq(migrated.quotes[0].approval,null);eq(migrated.quotes[0].legacy,true);eq(migrated.quotes[0].status,"Accepted");
 return n;
}
console.log(tests(ops,legacy)+" operations assertions passed");
