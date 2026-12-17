"use strict";
function guidedFactory(base){
 "use strict";
 const req=(v,m)=>{if(!v)throw Error(m);},find=(xs,id)=>{const x=xs.find(x=>x.id===id);req(x,"Record not found: "+id);return x;};
 const replace=(s,k,id,r)=>({...s,[k]:s[k].map(x=>x.id===id?r:x)});
 const str=(v,n)=>{req(typeof v==="string"&&v.trim()&&v.trim().length<=n,"Enter 1–"+n+" characters.");return v.trim();};
 const clock=v=>{req(typeof v==="string"&&/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(v),"Enter a valid time.");const [h,m]=v.split(":").map(Number);return h*60+m;};
 const day=v=>{req(typeof v==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(v),"Enter a date.");const d=new Date(v+"T00:00:00Z");req(Number.isFinite(+d)&&d.toISOString().slice(0,10)===v,"Invalid date.");return v;};
 const stamp=v=>{req(typeof v==="string"&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v,"Invalid timestamp.");return v;};
 function reserve(s,jid,v){
  const start=clock(v.startTime),end=clock(v.endTime);req(end>start,"Finish must be after start (same day).");
  req(v.technicianId,"Select an employee to reserve time.");
  const next=base.schedule(s,jid,v),j=find(next.jobs,jid);
  const candidate={...j,booking:{start:v.startTime,end:v.endTime}};
  checkConflict(next,candidate);
  return replace(next,"jobs",jid,candidate);
 }
 function checkConflict(s,j){
  if(!j.booking||j.status==="Completed")return;
  const a=clock(j.booking.start),b=clock(j.booking.end);
  for(const other of s.jobs){
   if(other.id===j.id||other.status==="Completed"||!other.booking||other.technicianId!==j.technicianId||other.scheduledDate!==j.scheduledDate)continue;
   req(!(a<clock(other.booking.end)&&clock(other.booking.start)<b),"Technician already reserved for "+other.id+" ("+other.booking.start+"–"+other.booking.end+").");
  }
 }
 function suggestedMinutes(q){
  const minutes=base.quotePlan(q).requirements.filter(r=>r.type==="Labour"&&String(r.unit).toLowerCase()==="hour").reduce((n,r)=>n+r.quantity*60/100,0);
  return Math.ceil(minutes);
 }
 function standardTask(s,v){
  const r=base.source(s,v.resourceId);req(r.type==="Labour"&&r.unit.toLowerCase()==="hour","Select an hourly labour resource.");
  req(r.sale!==null,"Set the labour selling rate in the catalogue first.");
  const minutes=Number(v.minutes);req(Number.isInteger(minutes)&&minutes>=3&&minutes<=600&&minutes%3===0,"Standard duration must be 3–600 minutes in 3-minute increments (0.05 hours).");
  const rate=Math.round(r.sale*minutes/60);
  return base.savePackage(s,{code:v.code,name:v.name,kind:"Service package",unit:"each",baseMeasure:"1",mode:"Measured",rate:String(rate/100),scope:[str(v.scope,300)],components:[{sourceId:v.resourceId,quantity:String(minutes/60),basis:"Proportional"}]});
 }
 function addPhoto(s,v){
  const q=find(s.quotes,v.quoteId);req(["Before","After","Progress"].includes(v.stage),"Select a photo stage.");
  const j=v.jobId?find(s.jobs,v.jobId):null;req(!j||j.quoteId===q.id,"Work order does not match quote.");req(v.stage==="Before"||j,"Progress/after evidence requires a work order.");
  const data=v.data??null;req(data===null||typeof data==="string"&&data.length<=450000&&/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(data),"Use a JPEG, PNG or WebP image under about 330 KB.");
  const photo={id:"PH-"+String(s.photos.length+1).padStart(3,"0"),quoteId:q.id,jobId:j?.id??null,stage:v.stage,caption:str(v.caption,300),reference:str(v.reference,200),at:stamp(v.at),data};
  req(s.photos.length<100,"Demo evidence limit reached.");
  return {...s,photos:[...s.photos,photo]};
 }
 const photosFor=(s,quoteId)=>s.photos.filter(p=>p.quoteId===quoteId);

 const id=(prefix,rows)=>prefix+"-"+String(rows.length+1).padStart(3,"0");
 const opt=(v,n)=>v==null||v===""?"":str(v,n);
 const add=(s,k,r)=>({...s,[k]:[...s[k],r]});
 function saveProject(s,v,editId=""){
  find(s.customers,v.customerId);
  req(["Planned","Active","On hold","Completed"].includes(v.status),"Select a project status.");
  const x={id:editId||id("PRJ",s.projects),customerId:v.customerId,name:str(v.name,160),manager:str(v.manager,120),site:opt(v.site,500),target:v.target?day(v.target):"",status:v.status,notes:opt(v.notes,1000)};
  if(editId){const old=find(s.projects,editId);req(old.customerId===x.customerId||!s.quotes.some(q=>q.projectId===editId),"Customer cannot change once project has quotes.");return replace(s,"projects",editId,x);}
  return add(s,"projects",x);
 }
 function saveQuote(s,v,editId=""){
  const old=editId?find(s.quotes,editId):null,projectId=v.projectId??old?.projectId??"";
  if(projectId){const p=find(s.projects,projectId);req(p.customerId===v.customerId,"Project and quotation must have the same customer.");}
  const next=base.saveQuote(s,v,editId),q=editId?find(next.quotes,editId):next.quotes.at(-1);
  return replace(next,"quotes",q.id,{...q,projectId:projectId||null});
 }
 function revise(s,qid,on,reason){
  const old=find(s.quotes,qid),next=base.revise(s,qid,on,reason),q=next.quotes.at(-1);
  return replace(next,"quotes",q.id,{...q,projectId:old.projectId??null});
 }
 const docTypes=["Manual","Drawing","Site safety","Customer PO","Report","Other"];
 function addDocument(s,v){
  req(docTypes.includes(v.category),"Select document category.");
  const quoteId=v.quoteId||null,projectId=v.projectId||null;
  const q=quoteId?find(s.quotes,quoteId):null;
  if(projectId){find(s.projects,projectId);req(!q||q.projectId===projectId,"Quote and project do not match.");}
  req(quoteId||projectId,"Link the document to a quote or project.");
  return add(s,"documentRefs",{id:id("DOC",s.documentRefs),category:v.category,title:str(v.title,160),revision:str(v.revision,40),reference:str(v.reference,300),quoteId,projectId,notes:opt(v.notes,1000)});
 }
 const obligationTypes=["Training / licence","Site induction","Calibration","Insurance","Vehicle registration","Document review","Other"];
 function saveObligation(s,v,editId=""){
  req(obligationTypes.includes(v.category),"Select an obligation category.");
  const x={id:editId||id("CMP",s.obligations),category:v.category,title:str(v.title,160),owner:str(v.owner,120),due:day(v.due),reference:opt(v.reference,300),notes:opt(v.notes,1000)};
  if(editId){find(s.obligations,editId);return replace(s,"obligations",editId,x);}
  return add(s,"obligations",x);
 }
 function dueStatus(v,on){day(on);if(!v.reference)return "Evidence missing";if(v.due<on)return "Overdue";return (+new Date(v.due+"T00:00:00Z")-+new Date(on+"T00:00:00Z"))/86400000<=30?"Due within 30 days":"Recorded";}
 const documentsFor=(s,qid)=>{const q=find(s.quotes,qid);return s.documentRefs.filter(d=>d.quoteId===qid||(!d.quoteId&&d.projectId&&d.projectId===q.projectId));};
 function validateRegisters(s){
  for(const [key,prefix] of [["projects","PRJ"],["documentRefs","DOC"],["obligations","CMP"]])req(Array.isArray(s[key])&&s[key].every((r,i)=>r.id===id(prefix,{length:i})),"Invalid "+key);
  for(const p of s.projects){const test=saveProject(s,p,p.id).projects.find(x=>x.id===p.id);req(JSON.stringify(test)===JSON.stringify(p),"Invalid project.");}
  for(const q of s.quotes)if(q.projectId)req(find(s.projects,q.projectId).customerId===q.customerId,"Invalid quote/project link.");
  let d={...s,documentRefs:[]};for(const r of s.documentRefs){d=addDocument(d,r);req(JSON.stringify(d.documentRefs.at(-1))===JSON.stringify(r),"Invalid document reference.");}
  for(const o of s.obligations){const test=saveObligation(s,o,o.id).obligations.find(x=>x.id===o.id);req(JSON.stringify(test)===JSON.stringify(o),"Invalid compliance record.");}
 }
 function myobPayload(s,jid){
  const j=find(s.jobs,jid),q=find(s.quotes,j.quoteId);
  req(j.status==="Completed","Complete the work order before preparing MYOB handoff.");
  const invoice=s.invoices.find(i=>i.jobId===jid);
  req(invoice,"Prepare an invoice draft first.");
  const view=base.customerView(q);
  const lines=q.presentation==="Lump sum"?[{description:q.description,quantity:1,unitPriceCents:q.subtotal,totalCents:q.subtotal,scope:view.lines.flatMap(l=>[l.description+" ("+l.measurement+")",...l.scope])}]:q.lines.map((l,i)=>({description:view.lines[i].description,quantity:l.quantity/100,unitPriceCents:l.unitPrice,totalCents:l.total,scope:view.lines[i].scope}));
  return {schema:"NORDEK-DEMO-HANDOFF-1",destination:"MYOB",transmitted:false,reference:invoice.id,quoteId:q.id,workOrderId:j.id,customer:{name:q.customerSnapshot.name,contact:q.customerSnapshot.contact,email:q.customerSnapshot.email,billingAddress:q.customerSnapshot.billingAddress},currency:"AUD",pricesExcludeGST:true,lines,subtotalCents:invoice.subtotal,gstCents:invoice.gst,totalCents:invoice.total,evidence:photosFor(s,q.id).map(p=>({id:p.id,stage:p.stage,caption:p.caption,reference:p.reference}))};
 }
 function prepareMyob(s,jid,at){
  stamp(at);const j=find(s.jobs,jid);req(j.status==="Completed","Complete the work order first.");
  let next=s.invoices.some(i=>i.jobId===jid)?s:base.invoice(s,jid);
  const invoice=next.invoices.find(i=>i.jobId===jid);
  if(invoice.myobHandoff)return next;
  return replace(next,"invoices",invoice.id,{...invoice,myobHandoff:{status:"Prepared locally",preparedAt:at,reference:invoice.id}});
 }
 function initialise(s){return {...s,photos:s.photos??[],exampleLoaded:s.exampleLoaded??false,projects:s.projects??[],documentRefs:s.documentRefs??[],obligations:s.obligations??[]};}
 function validate(input){
  const s=initialise(base.validate(input));
  req(typeof s.exampleLoaded==="boolean"&&Array.isArray(s.photos)&&s.photos.length<=100,"Invalid example/evidence records.");
  for(const j of s.jobs)if(j.booking){req(j.technicianId&&j.scheduledDate&&j.status!=="Awaiting scheduling"&&clock(j.booking.end)>clock(j.booking.start),"Invalid reservation.");checkConflict(s,j);}
  let test={...s,photos:[]};
  for(const p of s.photos){const rebuilt=addPhoto(test,p);req(JSON.stringify(rebuilt.photos.at(-1))===JSON.stringify(p),"Invalid evidence record.");test=rebuilt;}
  for(const i of s.invoices)if(i.myobHandoff){const m=i.myobHandoff;req(m.status==="Prepared locally"&&m.reference===i.id&&Object.keys(m).length===3,"Invalid MYOB handoff.");stamp(m.preparedAt);}
  validateRegisters(s);return s;
 }
 function example(s,on,at){
  day(on);stamp(at);req(!s.exampleLoaded,"The guided example is already loaded.");
  // Append fictional records to the current state; no reset or overwrite.
  s=base.saveCustomer(s,{name:"DEMO – Adelaide Workshop",contact:"Demo site contact",email:"workshop@example.invalid",siteAddress:"Fictional workshop – Adelaide",notes:"Training records only."});
  const customerId=s.customers.at(-1).id;
  s=base.saveEmployee(s,{name:"DEMO – Alex Technician",role:"Technician",status:"Active",specialisation:"Service and maintenance"});
  const employeeId=s.employees.at(-1).id;
  s=saveProject(s,{customerId,name:"DEMO – Workshop maintenance",manager:"Demo service manager",site:"Fictional workshop",target:on,status:"Active",notes:"Training project linking two approved quotes and work orders."});
  const projectId=s.projects.at(-1).id;
  const code=(prefix,rows,key)=>{let i=1;while(rows.some(x=>x[key]===prefix+i))i++;return prefix+i;};
  s=base.saveResource(s,{code:code("DEMO-HOUR-",s.resources,"code"),name:"Demo technician labour",type:"Labour",unit:"hour",cost:"60",sale:"120",notes:"Illustrative hourly pricing."});
  const resourceId=s.resources.at(-1).id;
  s=standardTask(s,{code:code("DEMO-PLUG-",s.packages,"code"),name:"Replace plug/socket fitting – standard task",resourceId,minutes:"15",scope:"Replace agreed fitting and record completion; licensed/authorised work only. Materials, call-out and testing allowances quoted separately."});
  const packageId=s.packages.at(-1).id;
  s=saveQuote(s,{customerId,projectId,description:"Demo – four fitting replacements",issued:on,siteAddress:"Fictional workshop",lines:[{packageId,measurement:"4"}]});
  const qid=s.quotes.at(-1).id;
  s=base.send(s,qid,on);s=base.approve(s,qid,on,"DEMO recorded customer go-ahead");const jid=s.jobs.at(-1).id;
  s=reserve(s,jid,{scheduledDate:on,technicianId:employeeId,startTime:"09:00",endTime:"10:00",instructions:"Training example: review scope, record before/after evidence and actual labour. No physical work authorised."});
  s=addPhoto(s,{quoteId:qid,jobId:jid,stage:"Before",caption:"Demo reference: original fitting condition",reference:"DEMO-BEFORE-01 (no image attached)",at});
  // Completed example to show invoice and evidence linkage.
  s=saveQuote(s,{customerId,projectId,description:"Demo – completed service inspection",issued:on,lines:[{resourceId,description:"Service inspection",quantity:"1",unitPrice:"120"}]});
  const q2=s.quotes.at(-1).id;s=base.send(s,q2,on);s=base.approve(s,q2,on,"DEMO customer authorisation");const j2=s.jobs.at(-1).id;
  s=reserve(s,j2,{scheduledDate:on,technicianId:employeeId,startTime:"07:30",endTime:"08:30",instructions:"Training example of a completed job."});
  s=base.advance(s,j2,at);s=base.time(s,j2,on,"1","Demo inspection",resourceId,"");s=base.setTask(s,j2,"1.1",true,at);
  s=addPhoto(s,{quoteId:q2,jobId:j2,stage:"Before",caption:"Demo reference: pre-service condition",reference:"DEMO-BEFORE-02 (no image attached)",at});
  s=addPhoto(s,{quoteId:q2,jobId:j2,stage:"After",caption:"Demo reference: post-service condition",reference:"DEMO-AFTER-02 (no image attached)",at});
  s=base.complete(s,j2,on,"Fictional inspection finished.");s=base.signOff(s,j2,on,"Demo contact","DEMO acknowledgement","");s=base.invoice(s,j2);
  s=addDocument(s,{projectId,category:"Manual",title:"DEMO – Equipment manual reference",revision:"Example 1",reference:"DEMO-MAN-01",notes:"Illustrates where an approved manufacturer manual would be linked. No actual manual is attached."});
  s=addDocument(s,{quoteId:qid,category:"Site safety",title:"DEMO – Site induction / risk assessment reference",revision:"Example 1",reference:"DEMO-SAFE-01",notes:"Illustrates an evidence link only. Does not authorise work or certify safety."});
  s=addDocument(s,{quoteId:q2,category:"Report",title:"DEMO – Completed service report",revision:"Example 1",reference:"DEMO-RPT-01",notes:"Example reference only; no file attached."});
  s=saveObligation(s,{category:"Calibration",title:"DEMO – Test instrument calibration review",owner:"Demo equipment owner",due:on,reference:"DEMO-CAL-01",notes:"Fictional due-date record, not a certificate."});
  s=saveObligation(s,{category:"Site induction",title:"DEMO – Customer induction evidence",owner:"Demo service manager",due:on,reference:"",notes:"Example of missing evidence."});
  return {...s,exampleLoaded:true};
 }
 return {...base,initial:()=>initialise(base.initial()),migrate:x=>initialise(base.migrate(x)),upgrade:x=>initialise(base.upgrade(x)),validate,reserve,suggestedMinutes,standardTask,addPhoto,photosFor,saveProject,saveQuote,revise,addDocument,documentsFor,docTypes,saveObligation,dueStatus,obligationTypes,myobPayload,prepareMyob,example};
}
const NordekGuided=guidedFactory(typeof module!=="undefined"&&module.exports?require("./catalogue.js"):NordekCatalogue);
if(typeof module!=="undefined")module.exports=NordekGuided;
