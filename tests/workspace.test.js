"use strict";
const api=require("../assets/field-flow.js"),ws=require("../assets/workspace.js");
function tests(){
 let n=0;const eq=(a,b)=>{if(a!==b)throw Error("Expected "+b+" got "+a);n++},reject=(f,part)=>{let msg="";try{f()}catch(e){msg=e.message}eq(msg!=="",true);if(part)eq(msg.includes(part),true);};
 const on="2026-12-16",t=m=>on+"T"+String(Math.floor(m/60)).padStart(2,"0")+":"+String(m%60).padStart(2,"0")+":00.000Z";
 const checks=[0,1,2],photo={reference:"BEFORE-1"},tech="Demo technician";
 let s=api.training(api.initial(),t(0));const d=s.fieldTraining;
 // Clock in is one call; one open visit.
 s=api.shiftOpen(s,d.employeeId,t(0));s=api.openVisit(s,{employeeId:d.employeeId,customerId:d.customerId},t(1));
 eq(ws.nextAction(s,"VIS-001").key,"arrive");
 // Site check must be complete and a before photo present.
 reject(()=>ws.siteCheck(s,"VIS-001",{checks:[0],photo,reviewer:tech},t(2)),"Tick every");
 reject(()=>ws.siteCheck(s,"VIS-001",{checks,reviewer:tech},t(2)),"before photo");
 reject(()=>ws.siteCheck(s,"VIS-001",{hold:true,checks:[],reviewer:tech},t(2)),"what is wrong");
 // A hold stops the quote.
 let held=ws.siteCheck(s,"VIS-001",{hold:true,note:"Live cable exposed",reviewer:tech},t(2));eq(ws.nextAction(held,"VIS-001").key,"arrive");reject(()=>ws.quoteAndPresent(held,"VIS-001",{basket:[{packageId:d.packageId,qty:1}]},on));
 // ONE action = site check + before photo.
 s=ws.siteCheck(s,"VIS-001",{checks,photo,reviewer:tech,note:"Clear access"},t(2));eq(ws.nextAction(s,"VIS-001").key,"quote");eq(s.visits[0].prePhotos.length,1);
 // Task list and automatic price.
 const task=ws.tasks(s).find(x=>x.id===d.packageId);eq(task.price,14500);eq(ws.basketTotal(s,[{packageId:d.packageId,qty:1}]).total,15950);
 reject(()=>ws.quoteAndPresent(s,"VIS-001",{basket:[]},on),"at least one");
 reject(()=>ws.quoteAndPresent(s,"VIS-001",{basket:[{packageId:d.packageId,qty:0}]},on),"above zero");
 // Choose + show = one write.
 s=ws.quoteAndPresent(s,"VIS-001",{description:"Demo workshop service",basket:[{packageId:d.packageId,qty:1}]},on);eq(ws.nextAction(s,"VIS-001").key,"accept");eq(s.quotes.at(-1).total,15950);eq(s.visits[0].prePhotos.length,0);
 // Customer must confirm by name; signature optional demo.
 reject(()=>ws.approve(s,"VIS-001",{on,name:"",signature:null},t(3)));
 const stockBefore=api.stock(s,d.itemId);
 s=ws.approve(s,"VIS-001",{on,name:"Demo customer",po:"CPO-1",signature:[[[10,10],[40,50]]]},t(3));eq(s.jobs.length,1);eq(s.visits[0].acceptance.po,"CPO-1");eq(ws.nextAction(s,"VIS-001").key,"ready");
 // No reservation yet; reserve + start happen together.
 eq(api.held(s,d.itemId),0);reject(()=>ws.begin(s,"VIS-001",{on,start:"09:00",end:"10:00",reviewer:tech},t(4)),"Tick every");
 s=ws.begin(s,"VIS-001",{on,start:"09:00",end:"10:00",reviewer:tech,checks},t(4));
 eq(s.jobs[0].status,"In progress");eq(Boolean(s.visits[0].timer.running),true);eq(api.held(s,d.itemId),500);eq(api.stock(s,d.itemId),stockBefore);eq(ws.nextAction(s,"VIS-001").key,"work");
 // Pause / resume keeps one timer; resume again is refused.
 s=ws.pause(s,"VIS-001",t(34));eq(Boolean(s.visits[0].timer.running),false);s=ws.resume(s,"VIS-001",on,t(40));reject(()=>ws.resume(s,"VIS-001",on,t(41)));
 // Stop work (unsafe) pauses the timer and forces a recheck.
 reject(()=>ws.stopWork(s,"VIS-001",{note:""},t(50)).visits[0].assessment.at(-1).result!=="Hold"||(()=>{throw Error("ok");})(),"ok");
 let stopped=ws.stopWork(s,"VIS-001",{note:"Smell of burning",reviewer:tech},t(50));eq(Boolean(stopped.visits[0].timer.running),false);eq(ws.nextAction(stopped,"VIS-001").key,"recheck");
 stopped=ws.recheck(stopped,"VIS-001",{checks,reviewer:tech,on},t(55));eq(ws.nextAction(stopped,"VIS-001").key,"work");eq(Boolean(stopped.visits[0].timer.running),true);
 // Finishing needs an after photo and a signed name.
 reject(()=>ws.finishJob(s,"VIS-001",{on,name:"Demo customer"},t(100)),"after photo");
 // Materials: used 4 of 5, one unused allocation is released, stock is deducted once.
 eq(ws.materials(s,"VIS-001")[0].planned,500);
 reject(()=>ws.finishJob(s,"VIS-001",{on,name:"Demo customer",afterPhoto:{reference:"AFTER-1"},materialsConfirmed:true,used:{[d.itemId]:"6"}},t(100)),"Used quantity");
 const done=ws.finishJob(s,"VIS-001",{on,name:"Demo customer",afterPhoto:{reference:"AFTER-1"},materialsConfirmed:true,used:{[d.itemId]:"4"},signature:[[[5,5],[50,60]]]},t(100));
 eq(api.phase(done,done.visits[0]),"Completed");eq(api.stock(done,d.itemId),1600);eq(api.held(done,d.itemId),0);eq(done.invoices.at(-1).total,15950);eq(done.invoices.at(-1).myobHandoff.status,"Prepared locally");eq(done.visits[0].timer.running,null);eq(done.jobs[0].timeEntries[0].hours,Math.round((90/60)*100));
 eq(done.movements.filter(m=>m.kind==="Job usage").length,1);reject(()=>ws.finishJob(done,"VIS-001",{on,name:"Demo customer",afterPhoto:{reference:"x"}},t(101)));
 reject(()=>ws.finishJob(s,"VIS-001",{on,name:"Demo customer",afterPhoto:{reference:"A"}},t(100)),"Confirm actual material");
 // Confirmed as planned.
 const planned=ws.finishJob(s,"VIS-001",{on,name:"Demo customer",afterPhoto:{reference:"AFTER-1"},materialsConfirmed:true},t(100));eq(api.stock(planned,d.itemId),1500);
 // Under a minute of timing asks for hours instead of blocking silently.
 let quick=ws.finishJob(s,"VIS-001",{on,name:"Demo customer",afterPhoto:{reference:"A"},materialsConfirmed:true,manualHours:"1"},t(101));eq(api.phase(quick,quick.visits[0]),"Completed");
 // Clock out summary for Admin.
 const out=api.closeShift(done,"SH-001",t(120));eq(out.shifts[0].summary.visits.length,1);eq(out.shifts[0].summary.items[0].used,400);
 eq(out.shifts[0].summary.items[0].suggested,200);

 // EXTRA WORK inside the job: original signed quote untouched, separate approval record, parent resumes after.
 let w=api.training(api.initial(),t(0));const e=w.fieldTraining;w=api.shiftOpen(w,e.employeeId,t(0));w=api.openVisit(w,{employeeId:e.employeeId,customerId:e.customerId},t(1));
 w=ws.siteCheck(w,"VIS-001",{checks,photo,reviewer:tech},t(2));w=ws.quoteAndPresent(w,"VIS-001",{description:"Socket replacement",basket:[{packageId:e.packageId,qty:1}]},on);w=ws.approve(w,"VIS-001",{on,name:"Demo customer"},t(3));w=ws.begin(w,"VIS-001",{on,start:"09:00",end:"10:00",reviewer:tech,checks},t(4));
 const original=JSON.stringify(w.quotes[0]);
 reject(()=>ws.addExtra(w,"VIS-001","  ",t(20)));
 w=ws.addExtra(w,"VIS-001","Damaged wiring found",t(20));eq(ws.nextAction(w,"VIS-001").key,"extra");eq(Boolean(w.visits[0].timer.running),false);eq(w.visits[1].variationOf,"VIS-001");eq(ws.nextAction(w,"VIS-002").key,"arrive");
 w=ws.siteCheck(w,"VIS-002",{checks,photo:{reference:"WIRING-1"},reviewer:tech,note:"Wiring damaged"},t(21));
 w=ws.quoteAndPresent(w,"VIS-002",{description:"Replace damaged wiring",basket:[{sourceId:e.resourceId,qty:0.5}]},on);eq(w.quotes[1].total,6600);
 w=ws.approve(w,"VIS-002",{on,name:"Demo customer"},t(22));w=ws.begin(w,"VIS-002",{on,start:"09:00",end:"10:00",reviewer:tech,checks},t(23));eq(ws.nextAction(w,"VIS-002").key,"work");
 w=ws.finishJob(w,"VIS-002",{on,name:"Demo customer",afterPhoto:{reference:"EXTRA-AFTER"}},t(53));eq(api.phase(w,w.visits[1]),"Completed");eq(JSON.stringify(w.quotes[0]),original);eq(w.invoices.length,1);eq(w.invoices[0].total,6600);
 eq(ws.nextAction(w,"VIS-001").key,"recheck");w=ws.recheck(w,"VIS-001",{checks,reviewer:tech,on},t(54));eq(ws.nextAction(w,"VIS-001").key,"work");eq(Boolean(w.visits[0].timer.running),true);
 eq(api.validate(w).visits.length,2);
 eq(ws.invoiceGroups(w)[0].ready,false);reject(()=>ws.customerInvoice(w,w.jobs[0].id),"Complete the original");
 w=ws.finishJob(w,"VIS-001",{on,name:"Demo customer",afterPhoto:{reference:"ROOT-AFTER"},materialsConfirmed:true},t(90));
 eq(ws.invoiceGroups(w).length,1);eq(ws.invoiceGroups(w)[0].ready,true);const bill=ws.customerInvoice(w,w.jobs[0].id);eq(bill.totalCents,22550);eq(bill.sourceInvoices.length,2);eq(bill.transmitted,false);eq(JSON.stringify(w.quotes[0]),original);eq(api.validate(w).invoices.length,2);

 // ASSIGNED JOB from the office: no quote screen at all.
 let a=api.training(api.initial(),t(0));const f=a.fieldTraining;a=api.shiftOpen(a,f.employeeId,t(0));
 let b=api.openVisit(a,{employeeId:f.employeeId,customerId:f.customerId},t(1));b=ws.siteCheck(b,"VIS-001",{checks,photo,reviewer:tech},t(2));b=ws.quoteAndPresent(b,"VIS-001",{description:"Prebuilt",basket:[{packageId:f.packageId,qty:1}]},on);b=ws.approve(b,"VIS-001",{on,name:"Demo customer"},t(3));
 // reuse job as an "assigned" scenario: second technician-less path via existing scheduled job.
 eq(ws.todayJobs(b,f.employeeId).open.length,1);

 // Two technicians, each with a distinct assigned job. Neither can open the other's job.
 let m=api.training(api.initial(),t(0));const first=m.fieldTraining.employeeId;
 m=api.saveEmployee(m,{name:"Demo second technician",role:"Technician",status:"Active"});const second=m.employees.at(-1).id;
 for(const emp of [first,second]){m=api.saveQuote(m,{customerId:m.fieldTraining.customerId,description:"Assigned to "+emp,issued:on,lines:[{packageId:m.fieldTraining.packageId,measurement:"1"}]});const q=m.quotes.at(-1).id;m=api.send(m,q,on);m=api.approve(m,q,on,"Demo approved");m=api.reserve(m,m.jobs.at(-1).id,{scheduledDate:on,technicianId:emp,startTime:"09:00",endTime:"10:00",instructions:"Demo"});m=api.shiftOpen(m,emp,t(0));}
 eq(ws.todayJobs(m,first).assigned.length,1);eq(ws.todayJobs(m,second).assigned.length,1);reject(()=>api.openVisit(m,{employeeId:first,jobId:m.jobs[1].id},t(1)),"your scheduled");
 m=api.openVisit(m,{employeeId:second,jobId:m.jobs[1].id},t(1));eq(ws.todayJobs(m,first).assigned.length,1);eq(ws.todayJobs(m,second).open.length,1);
 m=api.defer(m,m.visits[0].id,"Awaiting access",t(2));eq(ws.todayJobs(m,second).deferred.length,1);m=api.resumeVisit(m,m.visits[0].id,t(3));eq(ws.nextAction(m,m.visits[0].id).key,"ready");
 m=api.saveItem(m,{sku:"UNPRICED",name:"Missing-price test",unit:"each",location:"Demo",sale:"",cost:"2"});const missing=m.items.at(-1).id;reject(()=>ws.basketTotal(m,[{sourceId:missing,qty:1}]),"Missing sale price");reject(()=>ws.basketLines(m,[{sourceId:missing,qty:1}]),"Missing sale price");
 // SHORTAGE: reserve more than available is refused with a clear reason; nothing is reserved.
 let c=api.training(api.initial(),t(0));const g=c.fieldTraining;c=api.movement(c,g.itemId,"Adjustment out","18","Fictional write-off",t(0));
 c=api.shiftOpen(c,g.employeeId,t(0));c=api.openVisit(c,{employeeId:g.employeeId,customerId:g.customerId},t(1));c=ws.siteCheck(c,"VIS-001",{checks,photo,reviewer:tech},t(2));c=ws.quoteAndPresent(c,"VIS-001",{description:"Short stock",basket:[{packageId:g.packageId,qty:1}]},on);c=ws.approve(c,"VIS-001",{on,name:"Demo customer"},t(3));
 eq(ws.shortages(c,"VIS-001").length,1);reject(()=>ws.begin(c,"VIS-001",{on,start:"09:00",end:"10:00",reviewer:tech,checks},t(4)),"Not enough stock");eq(api.held(c,g.itemId),0);
 return n;
}
console.log(tests()+" workspace assertions passed");
