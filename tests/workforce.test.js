"use strict";
const api=require("../assets/workforce.js");
function tests(api){
 let n=0;const eq=(a,b)=>{if(a!==b)throw Error("Expected "+b+" got "+a);n++},reject=f=>{let ok=false;try{f()}catch{ok=true}eq(ok,true)};
 const d="2026-12-16",t=h=>d+"T"+h+":00.000Z";
 let s=api.initial();eq(s.version,4);eq(s.projects.length,1);eq(s.compliance.length,4);
 s=api.saveEmployee(s,{name:"Demo technician",role:"Technician",status:"Active"});
 for(let k=0;k<2;k++){s=api.saveQuote(s,{customerId:"C-001",description:"Test job",issued:d,lines:[{packageId:"PKG-001",measurement:"500"}]});const q=s.quotes.at(-1);s=api.send(s,q.id,d);s=api.approve(s,q.id,d,"Demo");}
 s=api.linkProject(s,"PRJ-001","Q-001");eq(s.quotes[0].projectId,"PRJ-001");
 const v={scheduledDate:d,technicianId:"EMP-001",startTime:"08:00",endTime:"10:00"};
 s=api.schedule(s,"WO-001",v);reject(()=>api.schedule(s,"WO-002",v));reject(()=>api.schedule(s,"WO-002",{...v,technicianId:""}));
 s=api.block(s,{employeeId:"EMP-001",on:d,startTime:"12:00",endTime:"13:00",reason:"Training"});
 reject(()=>api.schedule(s,"WO-002",{...v,startTime:"12:00",endTime:"13:00"}));s=api.schedule(s,"WO-002",{...v,startTime:"10:00",endTime:"12:00"});eq(s.jobs[1].startTime,"10:00");s=api.releaseSchedule(s,"WO-002","Customer changed date");eq(s.jobs[1].status,"Awaiting scheduling");eq(s.jobs[1].bookingHistory[0].reason,"Customer changed date");s=api.schedule(s,"WO-002",{...v,startTime:"10:00",endTime:"12:00"});
 s=api.shiftEvent(s,"EMP-001","Clock in",t("08:00"));reject(()=>api.shiftEvent(s,"EMP-001","Clock in",t("08:01")));s=api.shiftEvent(s,"EMP-001","Break start",t("12:00"));reject(()=>api.shiftEvent(s,"EMP-001","Clock out",t("12:05")));s=api.shiftEvent(s,"EMP-001","Break end",t("12:30"));s=api.shiftEvent(s,"EMP-001","Clock out",t("16:30"));eq(api.shiftMinutes(s.shifts[0]),480);s=api.reviewShift(s,"SH-001",t("17:00"),"Demo manager");eq(s.shifts[0].review.reviewer,"Demo manager");
 s=api.saveAsset(s,{code:"VAN-1",name:"Demo van",location:"ADL",kind:"Fleet",status:"Active",employeeId:"EMP-001",assignmentDate:d});
 s=api.trip(s,{assetId:"AST-001",on:d,start:"1000",end:"1050",purposeType:"Business",purpose:"Visit site",jobId:"WO-001"});reject(()=>api.trip(s,{assetId:"AST-001",on:d,start:"1040",end:"1060",purposeType:"Business",purpose:"Overlap"}));
 s=api.fuel(s,{assetId:"AST-001",on:d,odometer:"1050",litres:"40",total:"75",reference:"D-1"});eq(s.fuel[0].total,7500);reject(()=>api.fuel(s,{assetId:"AST-001",on:d,odometer:"1050",litres:"40",total:"75",reference:"D-1"}));
 s=api.saveAsset(s,{code:"TAB-1",name:"Demo tablet",location:"ADL",kind:"Equipment",status:"Active",employeeId:"EMP-001",category:"Tablet",ownership:"Company",purchaseDate:d,warranty:"2027-12-16",replacement:"2029-12-16",assignmentDate:d});eq(s.assetRecords[1].warranty,"2027-12-16");eq(s.assetAssignments.length,2);
 s=api.advance(s,"WO-001",t("08:00"));s=api.complete(s,"WO-001",d,"Done");s=api.invoice(s,"WO-001");const bill=api.billing(s,"INV-001");eq(bill.total,35750);eq(bill.lines[0].amount,32500);eq(JSON.stringify(bill).includes("21450"),false);
 s=api.recordMYOB(s,"INV-001",{reference:"DEMO-INV-1",on:d});reject(()=>api.recordMYOB(s,"INV-001",{reference:"Again",on:d}));eq(s.invoices[0].myob.reference,"DEMO-INV-1");s=api.setMYOBQuote(s,"Q-001",{reference:"MYOB-Q-1"});eq(api.billing(s,"INV-001").myobQuote,"MYOB-Q-1");eq(api.period(s,{kind:"Trips",from:d,to:d}).includes('"50"'),true);eq(api.period(s,{kind:"Fuel",from:d,to:d}).includes('"75.00"'),true);eq(api.period(s,{kind:"Attendance",from:d,to:d}).includes('"480"'),true);reject(()=>api.period(s,{kind:"Fuel",from:"2027-01-01",to:d}));reject(()=>api.setMYOBQuote(s,"Q-002",{reference:"MYOB-Q-1"}));
 reject(()=>api.compliance(s,{title:"Example",category:"Training",linkType:"Company",linkId:"",owner:"Office",status:"Current"}));
 eq(api.validate(JSON.parse(JSON.stringify(s))).jobs.length,2);return n;
}
console.log(tests(api)+" workforce assertions passed");
