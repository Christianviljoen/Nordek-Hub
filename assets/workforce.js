"use strict";
function workforceFactory(base){
 "use strict";
 const req=(x,m)=>{if(!x)throw Error(m)},find=(a,i)=>{const x=a.find(r=>r.id===i);req(x,"Record not found: "+i);return x},str=(x,n,required=false)=>{req(typeof x==="string"&&x.trim().length<=n&&(!required||x.trim()),"Enter valid text (max "+n+" characters).");return x.trim()},id=(p,a)=>p+"-"+String(a.length+1).padStart(3,"0"),add=(s,k,r)=>({...s,[k]:[...s[k],r]}),replace=(s,k,i,r)=>({...s,[k]:s[k].map(x=>x.id===i?r:x)});
 const day=v=>{req(typeof v==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v,"Enter valid date.");return v};
 const stamp=v=>{req(typeof v==="string"&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v,"Invalid timestamp.");return v};
 const clock=v=>{req(typeof v==="string"&&/^([01]\d|2[0-3]):[0-5]\d$/.test(v),"Enter valid time.");return v};
 const num=(v,max=1000000)=>base.amount(v,max),whole=v=>{req(/^\d+$/.test(String(v))&&Number(v)<=9999999,"Enter whole kilometres.");return Number(v)};
 const activeEmployee=(s,i)=>{const e=find(s.employees,i);req(e.status==="Active","Select active employee.");return e};
 const overlap=(a,b,c,d)=>a<d&&c<b;
 function slot(v){const start=clock(v.startTime),end=clock(v.endTime);req(start<end,"End must follow start; split overnight work.");return {startTime:start,endTime:end}}
 function checkReservation(s,jid,employeeId,date,start,end){
  for(const j of s.jobs)if(j.id!==jid&&j.technicianId===employeeId&&j.scheduledDate===date&&j.status!=="Completed")req(!overlap(start,end,j.startTime||"00:00",j.endTime||"23:59"),"Technician already reserved for "+j.id);
  for(const b of s.unavailability)if(!b.cancelled&&b.employeeId===employeeId&&b.on===date)req(!overlap(start,end,b.startTime,b.endTime),"Technician unavailable: "+b.reason);
 }
 function schedule(s,jid,v){
  const e=activeEmployee(s,v.technicianId),d=day(v.scheduledDate),t=slot(v);checkReservation(s,jid,e.id,d,t.startTime,t.endTime);
  const next=base.schedule(s,jid,v),j=find(next.jobs,jid);return replace(next,"jobs",jid,{...j,...t});
 }
 function releaseSchedule(s,jid,reason){const j=find(s.jobs,jid);req(j.status==="Scheduled","Only a scheduled job can be returned to the queue.");const history=j.bookingHistory??[];return replace(s,"jobs",jid,{...j,status:"Awaiting scheduling",scheduledDate:"",technician:"",technicianId:null,startTime:undefined,endTime:undefined,bookingHistory:[...history,{date:j.scheduledDate,start:j.startTime??"",end:j.endTime??"",employee:j.technician,reason:str(reason,200,true)}]})}
 function block(s,v){const e=activeEmployee(s,v.employeeId),on=day(v.on),t=slot(v);
  checkReservation(s,"",e.id,on,t.startTime,t.endTime);
  return add(s,"unavailability",{id:id("BL",s.unavailability),employeeId:e.id,on,...t,reason:str(v.reason,160,true)});
 }
 function removeBlock(s,i){find(s.unavailability,i);return {...s,unavailability:s.unavailability.map(b=>b.id===i?{...b,cancelled:true}:b)}}
 function shiftEvent(s,employeeId,action,at){
  stamp(at);const e=find(s.employees,employeeId),open=s.shifts.find(x=>x.employeeId===employeeId&&!x.out);
  if(action==="Clock in"){activeEmployee(s,employeeId);req(!open,"Already clocked in.");req(!s.shifts.some(x=>x.employeeId===employeeId&&x.out&&x.out>at),"Clock-in overlaps existing shift.");return add(s,"shifts",{id:id("SH",s.shifts),employeeId,name:e.name,in:at,out:null,breaks:[],review:null});}
  req(open,"Clock in first.");const breaks=open.breaks.slice(),last=breaks.at(-1),latest=last?.end||last?.start||open.in;req(at>latest,"Event must follow previous event.");
  if(action==="Break start"){req(!last||last.end,"Break already open.");breaks.push({start:at,end:null});}
  else if(action==="Break end"){req(last&&!last.end,"No open break.");breaks[breaks.length-1]={...last,end:at};}
  else if(action==="Clock out"){req(!last||last.end,"End break before clocking out.");req(Date.parse(at)-Date.parse(open.in)<=24*3600000,"Shift exceeds 24 hours; supervisor review required.");return replace(s,"shifts",open.id,{...open,out:at});}
  else throw Error("Invalid shift action.");
  return replace(s,"shifts",open.id,{...open,breaks});
 }
 function shiftMinutes(x){if(!x.out)return null;return (Date.parse(x.out)-Date.parse(x.in)-x.breaks.reduce((n,b)=>n+Date.parse(b.end)-Date.parse(b.start),0))/60000}
 function reviewShift(s,i,at,reviewer){const x=find(s.shifts,i);req(x.out&&!x.review,"Only closed unreviewed shifts.");stamp(at);req(at>=x.out,"Review cannot precede shift.");return replace(s,"shifts",i,{...x,review:{at,reviewer:str(reviewer,120,true)}})}
 function fleet(s,i){const a=find(s.assetRecords,i);req(a.kind==="Fleet","Select vehicle.");return a}
 function trip(s,v){const a=fleet(s,v.assetId),on=day(v.on),start=whole(v.start),end=whole(v.end);req(end>start,"End odometer must exceed start.");req(["Business","Private"].includes(v.purposeType),"Choose trip classification.");const previous=s.trips.filter(t=>t.assetId===a.id);req(previous.every(t=>!overlap(start,end,t.start,t.end)),"Odometer range overlaps a recorded trip.");const jobId=v.jobId||null;if(jobId)find(s.jobs,jobId);return add(s,"trips",{id:id("TR",s.trips),assetId:a.id,on,start,end,purposeType:v.purposeType,purpose:str(v.purpose,200,true),jobId})}
 function fuel(s,v){const a=fleet(s,v.assetId),on=day(v.on),odometer=whole(v.odometer),litres=num(v.litres,1000),total=num(v.total);req(litres>0&&total>0,"Enter positive litres and amount.");const reference=str(v.reference,160,true);req(!s.fuel.some(x=>x.assetId===a.id&&x.reference===reference),"Fuel receipt already recorded.");return add(s,"fuel",{id:id("FU",s.fuel),assetId:a.id,on,odometer,litres,total,reference})}
 function saveAsset(s,v,i=""){const next=base.saveAsset(s,v,i),a=i?find(next.assetRecords,i):next.assetRecords.at(-1),old=i?find(s.assetRecords,i):null;const warranty=v.warranty?day(v.warranty):"",replacement=v.replacement?day(v.replacement):"";req(!a.purchaseDate||(!warranty||warranty>=a.purchaseDate)&&(!replacement||replacement>=a.purchaseDate),"Warranty/replacement cannot precede acquisition.");const owner=v.ownership||"Company";req(["Company","Employee-owned","Leased"].includes(owner),"Select ownership.");const category=str(v.category|| (a.kind==="Fleet"?"Vehicle":"Equipment"),80,true);
  const record={...a,category,ownership:owner,warranty,replacement,purchaseCost:v.purchaseCost===""||v.purchaseCost==null?null:num(v.purchaseCost)};
  let out=replace(next,"assetRecords",a.id,record);
  if(!old||old.employeeId!==record.employeeId)out=add(out,"assetAssignments",{id:id("AA",out.assetAssignments),assetId:a.id,employeeId:a.employeeId??null,name:a.assignedName||"",on:day(v.assignmentDate||v.purchaseDate||new Date().toISOString().slice(0,10))});
  return out;
 }
 function project(s,v,i=""){
  const customer=find(s.customers,v.customerId),name=str(v.name,160,true),status=v.status;req(["Planning","Active","On hold","Completed"].includes(status),"Select project status.");
  const record={customerId:customer.id,name,status,description:str(v.description??"",1000),target:v.target?day(v.target):""};
  if(i){const old=find(s.projects,i);req(old.customerId===record.customerId,"Project customer cannot change.");return replace(s,"projects",i,{id:i,...record})}
  return add(s,"projects",{id:id("PRJ",s.projects),...record});
 }
 function linkProject(s,projectId,quoteId){const p=find(s.projects,projectId),q=find(s.quotes,quoteId);req(p.customerId===q.customerId,"Project and quote customers must match.");req(!q.projectId||q.projectId===p.id,"Quote already assigned to another project.");return replace(s,"quotes",q.id,{...q,projectId:p.id})}
 function revise(s,qid,on,reason){const original=find(s.quotes,qid),next=base.revise(s,qid,on,reason),q=next.quotes.at(-1);return original.projectId?replace(next,"quotes",q.id,{...q,projectId:original.projectId}):next}
 const linkTypes={Company:null,Employee:"employees",Asset:"assetRecords",Project:"projects",Quote:"quotes",Job:"jobs",Customer:"customers"};
 function checkLink(s,type,ref){req(Object.hasOwn(linkTypes,type),"Invalid record type.");if(type==="Company")req(!ref,"Company link does not need ID.");else find(s[linkTypes[type]],ref)}
 function doc(s,v,i=""){
  checkLink(s,v.linkType,v.linkId);const record={title:str(v.title,160,true),category:str(v.category,80,true),revision:str(v.revision,40,true),linkType:v.linkType,linkId:v.linkId||"",reference:str(v.reference,300,true),on:day(v.on),notes:str(v.notes??"",500)};
  if(i){find(s.documents,i);return replace(s,"documents",i,{id:i,...record})}
  return add(s,"documents",{id:id("DOC",s.documents),...record});
 }
 function compliance(s,v,i=""){
  checkLink(s,v.linkType,v.linkId);if(v.documentId)find(s.documents,v.documentId);
  const status=v.status;req(["To verify","Current","Action required"].includes(status),"Invalid compliance status.");
  const record={title:str(v.title,160,true),category:str(v.category,80,true),linkType:v.linkType,linkId:v.linkId||"",owner:str(v.owner,120,true),due:v.due?day(v.due):"",status,documentId:v.documentId||"",notes:str(v.notes??"",1000)};
  req(status!=="Current"||record.documentId,"Current status requires evidence reference.");
  if(i){find(s.compliance,i);return replace(s,"compliance",i,{id:i,...record})}
  return add(s,"compliance",{id:id("CMP",s.compliance),...record});
 }
 function saveSettings(s,v){const product=v.product;req(["Not selected","MYOB Business","AccountRight"].includes(product),"Select MYOB product.");return {...s,settings:{company:str(v.company,160,true),branch:str(v.branch,120,true),product,companyFile:str(v.companyFile??"",160),account:str(v.account??"",40),taxCode:str(v.taxCode??"",20)}}}
 function setMYOBQuote(s,qid,v){const q=find(s.quotes,qid);const reference=str(v.reference,100,true);req(!s.quotes.some(x=>x.id!==qid&&x.myobQuote?.toLowerCase()===reference.toLowerCase()),"MYOB quote reference already linked.");req(!q.myobQuote||q.myobQuote===reference,"Existing MYOB quote reference cannot be overwritten.");return replace(s,"quotes",q.id,{...q,myobQuote:reference})}
 function billing(s,i){const inv=find(s.invoices,i),j=find(s.jobs,inv.jobId),q=find(s.quotes,j.quoteId),v=base.customerView(q);return {reference:inv.id,quote:q.id,job:j.id,customer:v.customer,customerReference:v.reference,myobQuote:q.myobQuote||"",description:v.description,lines:v.presentation==="Lump sum"?[{description:v.lines.map(l=>[l.description,l.measurement,...l.scope].join("\n")).join("\n\n"),amount:inv.subtotal}]:v.lines.map(l=>({description:[l.description,l.measurement,...l.scope].join("\n"),amount:l.amount})),subtotal:inv.subtotal,gst:inv.gst,total:inv.total}}
 function recordMYOB(s,i,v){const inv=find(s.invoices,i),reference=str(v.reference,100,true);req(!inv.myob,"MYOB reference already recorded.");req(!s.invoices.some(x=>x.myob?.reference.toLowerCase()===reference.toLowerCase()),"MYOB invoice reference already linked.");return replace(s,"invoices",i,{...inv,myob:{reference,on:day(v.on),note:str(v.note??"",300)}})}

 function csv(rows){
  return rows.map(row=>row.map(v=>{
   let t=String(v??"");if(/^[\s]*[=+\-@]/.test(t)||/^[\t\r\n]/.test(t))t="'"+t;
   return '"'+t.replace(/"/g,'""')+'"';
  }).join(",")).join("\r\n");
 }
 function period(s,v){
  const from=day(v.from),to=day(v.to);req(from<=to,"Report end precedes start.");
  const include=d=>d>=from&&d<=to;
  if(v.kind==="Trips")return csv([["Vehicle","Date","Start km","End km","Distance km","Classification","Purpose","Job"],...s.trips.filter(t=>include(t.on)).map(t=>[fleet(s,t.assetId).code,t.on,t.start,t.end,t.end-t.start,t.purposeType,t.purpose,t.jobId||""])]);
  if(v.kind==="Fuel")return csv([["Vehicle","Date","Odometer km","Litres","Paid incl GST AUD","Receipt"],...s.fuel.filter(f=>include(f.on)).map(f=>[fleet(s,f.assetId).code,f.on,f.odometer,(f.litres/100).toFixed(2),(f.total/100).toFixed(2),f.reference])]);
  if(v.kind==="Attendance")return csv([["Employee","Clock in UTC","Clock out UTC","Break timestamps UTC","Exact net minutes","Review status","Reviewer"],...s.shifts.filter(x=>include(x.in.slice(0,10))).map(x=>[x.name,x.in,x.out||"",x.breaks.map(b=>b.start+" / "+(b.end||"")).join("; "),shiftMinutes(x)??"",x.review?"Reviewed":x.out?"Unreviewed":"Open",x.review?.reviewer||""])]);
  throw Error("Invalid report kind.");
 }
 function upgrade(old){
  const v=base.validate(old);let s={...v,version:4,unavailability:[],shifts:[],trips:[],fuel:[],assetAssignments:[],projects:[],documents:[],compliance:[],settings:{company:"NORDEK INDUSTRIES",branch:"Adelaide",product:"Not selected",companyFile:"",account:"",taxCode:""}};
  s=project(s,{customerId:s.customers[0].id,name:"Example workshop upgrade",status:"Planning",description:"Fictional example: site inspection, quotation, installation and handover."});
  s=doc(s,{title:"Example site scope",category:"Project scope",revision:"A",linkType:"Project",linkId:"PRJ-001",reference:"DEMO-SCOPE-001 (example reference, no file)",on:"2026-12-16",notes:"Example only: confirm work area, access and handover."});
  s=doc(s,{title:"Example equipment manual",category:"Manual",revision:"1",linkType:"Company",linkId:"",reference:"DEMO-MANUAL-001 (example reference, no file)",on:"2026-12-16",notes:"Replace with manufacturer manual reference."});
  for(const [title,category,notes] of [["Insurance evidence","Insurance","Confirm policy scope and expiry with broker."],["Training / competency evidence","Training","Check role-specific qualifications and expiry."],["Site risk assessment / SWMS review","Site safety","Determine applicable requirements with competent person."],["Equipment inspection records","Equipment","Review inspection/service evidence; not certification."]])s=compliance(s,{title,category,linkType:"Company",linkId:"",owner:"Office review",status:"To verify",notes});
  return validate(s);
 }
 function validate(s){
  req(s&&s.version===4,"Unsupported v4 data.");s={...base.validate({...s,version:3}),version:4};
  for(const [k,p] of [["unavailability","BL"],["shifts","SH"],["trips","TR"],["fuel","FU"],["assetAssignments","AA"],["projects","PRJ"],["documents","DOC"],["compliance","CMP"]])req(Array.isArray(s[k])&&s[k].every((x,i)=>x.id===id(p,{length:i})),"Invalid "+k);
  for(const b of s.unavailability){find(s.employees,b.employeeId);day(b.on);slot(b);str(b.reason,160,true)}
  for(const j of s.jobs)if(j.startTime!==undefined){slot(j);req(j.technicianId,"Booked employee required.");if(j.status!=="Completed")checkReservation(s,j.id,j.technicianId,j.scheduledDate,j.startTime,j.endTime)}
  const open=new Set(),byEmployee=new Map();
  for(const x of s.shifts){find(s.employees,x.employeeId);stamp(x.in);str(x.name,160,true);let latest=x.in;req(Array.isArray(x.breaks),"Invalid breaks.");for(const b of x.breaks){req(stamp(b.start)>latest,"Invalid break start.");if(b.end)req(stamp(b.end)>b.start,"Invalid break end.");else req(b===x.breaks.at(-1)&&!x.out,"Open break in closed shift.");latest=b.end||b.start}
   if(x.out){req(stamp(x.out)>latest&&Date.parse(x.out)-Date.parse(x.in)<=86400000,"Invalid shift end.");if(x.review){req(stamp(x.review.at)>=x.out,"Invalid review.");str(x.review.reviewer,120,true)}}
   else{req(!open.has(x.employeeId)&&!x.review,"Invalid open shift.");open.add(x.employeeId)}
   const list=byEmployee.get(x.employeeId)||[];req(list.every(y=>!overlap(x.in,x.out||"9999",y.in,y.out||"9999")),"Overlapping shifts.");list.push(x);byEmployee.set(x.employeeId,list);
  }
  for(const t of s.trips){fleet(s,t.assetId);day(t.on);req(Number.isInteger(t.start)&&Number.isInteger(t.end)&&t.start>=0&&t.end>t.start,"Invalid odometer.");req(["Business","Private"].includes(t.purposeType),"Invalid trip classification.");str(t.purpose,200,true);if(t.jobId)find(s.jobs,t.jobId);req(s.trips.every(x=>x.id===t.id||x.assetId!==t.assetId||!overlap(t.start,t.end,x.start,x.end)),"Overlapping trips.")}
  for(const f of s.fuel){fleet(s,f.assetId);day(f.on);req(Number.isInteger(f.odometer)&&f.odometer>=0&&Number.isInteger(f.litres)&&f.litres>0&&Number.isInteger(f.total)&&f.total>0,"Invalid fuel record.");str(f.reference,160,true)}
  for(const a of s.assetRecords){if(a.warranty)day(a.warranty);if(a.replacement)day(a.replacement);if(a.ownership)req(["Company","Employee-owned","Leased"].includes(a.ownership),"Invalid ownership.")}
  for(const a of s.assetAssignments){find(s.assetRecords,a.assetId);if(a.employeeId)find(s.employees,a.employeeId);day(a.on)}
  for(const p of s.projects){find(s.customers,p.customerId);str(p.name,160,true);req(["Planning","Active","On hold","Completed"].includes(p.status),"Invalid project.");if(p.target)day(p.target)}
  for(const q of s.quotes)if(q.projectId)req(find(s.projects,q.projectId).customerId===q.customerId,"Invalid project quote link.");
  for(const d of s.documents){checkLink(s,d.linkType,d.linkId);day(d.on);str(d.title,160,true);str(d.reference,300,true)}
  for(const c of s.compliance){checkLink(s,c.linkType,c.linkId);if(c.documentId)find(s.documents,c.documentId);if(c.due)day(c.due);req(["To verify","Current","Action required"].includes(c.status)&&(c.status!=="Current"||c.documentId),"Invalid compliance status.")}
  const quoteRefs=new Set();for(const q of s.quotes)if(q.myobQuote){const ref=str(q.myobQuote,100,true).toLowerCase();req(!quoteRefs.has(ref),"Duplicate MYOB quote reference.");quoteRefs.add(ref)}
  const refs=new Set();for(const i of s.invoices)if(i.myob){const ref=str(i.myob.reference,100,true).toLowerCase();req(!refs.has(ref),"Duplicate MYOB reference.");refs.add(ref);day(i.myob.on)}
  saveSettings(s,s.settings);return s;
 }
 return {...base,initial:()=>upgrade(base.initial()),migrate:v=>upgrade(base.migrate(v)),upgrade,upgradeV2:v=>upgrade(base.upgrade(v)),validate,schedule,releaseSchedule,block,removeBlock,shiftEvent,shiftMinutes,reviewShift,trip,fuel,saveAsset,project,linkProject,revise,doc,compliance,saveSettings,billing,recordMYOB,setMYOBQuote,period,linkTypes};
}
const NordekWorkforce=workforceFactory(typeof module!=="undefined"&&module.exports?require("./catalogue.js"):NordekCatalogue);
if(typeof module!=="undefined")module.exports=NordekWorkforce;
