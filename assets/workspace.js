"use strict";
// NORDEK FIELD workspace layer (v1.0 redesign).
// Pure logic, no DOM. It composes the existing v0.9 FIELD functions into a few technician actions.
// It adds NO new business rules: every call below still goes through the v0.9 guarded transitions,
// so the signed quote stays immutable, stock is never deducted twice and safety holds still block work.
function workspaceFactory(api){
 const req=(x,m)=>{if(!x)throw Error(m);};
 const find=(a,id)=>{const r=a.find(x=>x.id===id);req(r,"Record not found: "+id);return r;};
 const visit=(s,vid)=>find(s.visits,vid);
 const job=(s,v)=>v.jobId?find(s.jobs,v.jobId):null;
 const quote=(s,v)=>v.quoteId?find(s.quotes,v.quoteId):null;
 const latest=v=>v.assessment.at(-1);
 const hasBefore=(s,v)=>v.prePhotos.some(p=>p.stage==="Before")||Boolean(v.quoteId&&api.photosFor(s,v.quoteId).some(p=>p.stage==="Before"));
 const hasAfter=(s,v)=>Boolean(v.quoteId&&api.photosFor(s,v.quoteId).some(p=>p.stage==="After"));
 const reviewCurrent=(s,v)=>{const a=latest(v),sh=api.activeShift(s,v.employeeId);return a?.result==="Reviewed"&&a.at>=(sh?.in||v.opened)&&(!v.jobId||a.stage==="Pre-start / changed conditions");};

 // Generic site-check items. A demonstration prompt only: not a SWMS, permit, qualification check or authority to work.
 const SITE_CHECKS=[
  "I have looked at the work area for hazards",
  "Power, isolation and access are controlled for this task (or not needed)",
  "Any induction, permit or site document needed is in place (or not needed)"
 ];

 // ONE next action for a visit. The screen shows this as the single big button.
 function nextAction(s,vid){
  const v=visit(s,vid);
  if(v.completion)return {key:"done",title:"Job complete",hint:"Invoice details are ready for Admin."};
  if(v.deferred)return {key:"deferred",title:"Job on hold",hint:v.deferred.reason||"This job was deferred."};
  const j=job(s,v),running=j?.status==="In progress";
  if(running&&api.pendingVariation(s,v.id))return {key:"extra",title:"Extra work in progress",hint:"Finish the extra work, then return to this job."};
  if(running&&!reviewCurrent(s,v))return {key:"recheck",title:"Check the site again",hint:"Conditions may have changed. Confirm it is safe to continue."};
  const phase=api.phase(s,v);
  if(phase==="Safety review"||phase==="Before evidence")return v.jobId?{key:"ready",title:"Get ready to start",hint:"Check the site, take a before photo, then start."}:{key:"arrive",title:"You have arrived",hint:"Check the site and take a before photo."};
  if(phase==="Quotation")return {key:"quote",title:v.variationOf?"Price the extra work":"Choose the work",hint:"Tap the tasks and quantities. Prices work themselves out."};
  if(phase==="Present quotation"||phase==="Customer acceptance")return {key:"accept",title:v.variationOf?"Customer approves extra work":"Customer approves",hint:"Show the customer the price, then they sign."};
  if(phase==="Reserve materials"||phase==="Start work")return {key:"ready",title:"Get ready to start",hint:"Check the site, then start. Materials are set aside automatically."};
  return {key:"work",title:"Working",hint:"Timer is running. Use the buttons below for photos, extra work or a pause."};
 }

 // The small list of tasks / packages the technician can tap.
 const units=v=>String(v/100);
 function tasks(s){
  return s.packages.filter(p=>api.latest(s,p)).map(p=>{
   try{const pv=api.previewPackage(s,p.id,units(p.baseMeasure));return {id:p.id,name:p.name,unit:p.unit,base:p.baseMeasure,price:pv.sale,priceKnown:pv.sale!=null};}
   catch(e){return {id:p.id,name:p.name,unit:p.unit,base:p.baseMeasure,price:null,priceKnown:false,priceProblem:e.message};}
  });
 }
 // Individual materials / labour / services for "add something else".
 function extras(s){
  return [...s.items.map(i=>({id:i.id,type:"Material",name:i.sku+" · "+i.name,unit:i.unit,price:i.sale})),
   ...s.resources.filter(r=>r.active).map(r=>({id:r.id,type:r.type==="Labour"?"Labour":"Service",name:r.code+" · "+r.name,unit:r.unit,price:r.sale}))];
 }
 // basket: [{packageId,qty} | {sourceId,qty}]  -> lines accepted by visitQuote
 function basketLines(s,basket){
  req(Array.isArray(basket)&&basket.length>0,"Choose at least one task.");
  return basket.map(b=>{
   req(Number.isFinite(Number(b.qty))&&Number(b.qty)>0,"Enter a quantity above zero.");
   if(b.packageId){const pv=api.previewPackage(s,b.packageId,String(b.qty));req(pv.sale!=null,"Missing sale price for "+pv.definition.name+". Ask Admin to set the price.");return {packageId:b.packageId,measurement:String(b.qty)};}
   const src=api.source(s,b.sourceId);
   req(src.sale!=null,"Missing sale price for "+src.name+". Ask Admin to set the price.");
   const price=(src.sale/100).toFixed(2);
   if(src.type==="Stock item")return {type:"Material",itemId:b.sourceId,description:src.name,quantity:String(b.qty),unitPrice:price};
   return {type:src.type==="Labour"?"Labour":"Service",resourceId:b.sourceId,description:src.name,quantity:String(b.qty),unitPrice:price};
  });
 }
 function basketTotal(s,basket){
  basketLines(s,basket); // Validate the entire basket before showing a customer total.
  const rows=basket.map(b=>{
   if(b.packageId)return {total:api.previewPackage(s,b.packageId,String(b.qty)).sale};
   const src=api.source(s,b.sourceId);return {total:Math.round(Number(b.qty)*src.sale)};
  });
  return api.sums(rows);
 }

 // 1. Arrive / ready: one site check + before photo -> one write.
 function siteCheck(s,vid,v,at){
  const x=visit(s,vid),notes=String(v.note||"").trim();
  const ticked=Array.isArray(v.checks)?v.checks:[];
  const allOk=SITE_CHECKS.every((_,i)=>ticked.includes(i));
  const result=v.hold?"Hold":"Reviewed";
  if(result==="Reviewed")req(allOk,"Tick every site check, or press Stop / not safe.");
  if(result==="Hold")req(notes,"Say briefly what is wrong.");
  const text=(result==="Reviewed"?"Site check done: "+SITE_CHECKS.filter((_,i)=>ticked.includes(i)).join("; ")+".":"Not safe / stopped.")+(notes?" "+notes:"");
  if(result==="Reviewed")req(hasBefore(s,x)||v.photo,"Take a before photo first.");
  let n=api.assess(s,vid,{result,reviewer:String(v.reviewer||"Technician"),notes:text.slice(0,1000),confirm:"yes"},at);
  if(result==="Reviewed"&&v.photo&&!hasBefore(n,visit(n,vid)))n=addPhoto(n,vid,{...v.photo,stage:"Before"},at);
  return n;
 }
 function addPhoto(s,vid,p,at){
  const stage=p.stage||"Progress";
  return api.photo(s,vid,{stage,caption:(p.caption||stage+" photo").slice(0,300),reference:(p.reference||(p.data?"Camera photo":"Photo note")).slice(0,200),data:p.data??null,visibility:p.visibility||"Internal only"},at);
 }

 // 2. Show the customer: save the quote and present it in one go.
 function quoteAndPresent(s,vid,v,on){
  const x=visit(s,vid);
  const n=api.visitQuote(s,vid,{customerId:x.customerId,description:String(v.description||"").trim()||"Service work",issued:on,lines:basketLines(s,v.basket)});
  return api.present(n,vid,on);
 }
 // 3. Customer signs. If an older draft was never presented, present it first.
 function approve(s,vid,v,at){
  let n=s;const x=visit(n,vid);
  if(quote(n,x)?.status==="Draft")n=api.present(n,vid,v.on);
  return api.accept(n,vid,{on:v.on,name:v.name,po:v.po||"",confirm:"yes",signature:v.signature||null},at);
 }
 // 4. Start: pre-start check, set aside materials and start the timer in one write.
 function shortages(s,vid){
  const x=visit(s,vid);if(x.allocation)return [];
  return api.plan(s,x).filter(r=>api.stock(s,r.itemId)-api.held(s,r.itemId)<r.quantity).map(r=>({itemId:r.itemId,name:find(s.items,r.itemId).name,needed:r.quantity,available:Math.max(0,api.stock(s,r.itemId)-api.held(s,r.itemId))}));
 }
 function begin(s,vid,v,at){
  let n=s,x=visit(n,vid);
  req(!shortages(n,vid).length,"Not enough stock for this job. Defer the job or arrange supply.");
  if(!reviewCurrent(n,x)||v.checks)n=siteCheck(n,vid,{...v,hold:false},at);
  x=visit(n,vid);
  if(!hasBefore(n,x)&&v.photo)n=addPhoto(n,vid,{...v.photo,stage:"Before"},at);
  x=visit(n,vid);
  if(!x.allocation)n=api.release(n,vid);
  return api.start(n,vid,{on:v.on,start:v.start,end:v.end},at);
 }
 // 5. Pause / resume / stop work.
 function pause(s,vid,at){return api.pauseTimer(s,vid,at);}
 function resume(s,vid,on,at){return api.resumeTimer(s,vid,on,at);}
 function stopWork(s,vid,v,at){
  return api.assess(s,vid,{result:"Hold",reviewer:String(v.reviewer||"Technician"),notes:"Work stopped: "+String(v.note||"").trim(),confirm:"yes"},at);
 }
 function recheck(s,vid,v,at){
  let n=siteCheck(s,vid,{...v,hold:false},at);const x=visit(n,vid);
  if(job(n,x)?.status==="In progress"&&!x.timer?.running&&!x.completion)n=api.resumeTimer(n,vid,v.on,at);
  return n;
 }
 // 6. Extra work: raise it inside the job. Original signed quote is untouched.
 function addExtra(s,vid,reason,at){return api.openVariation(s,vid,reason,at);}
 // 7. Materials: planned vs used, default "as planned".
 function materials(s,vid){
  const x=visit(s,vid);
  return (x.allocation||[]).map(r=>{const i=find(s.items,r.itemId);return {itemId:r.itemId,name:i.name,unit:i.unit,planned:r.quantity,used:r.used,remaining:r.quantity-r.used};});
 }
 // 8. Finish: time from timer, materials as planned (or adjusted), after photo, customer signature.
 function timeSummary(s,vid,at){
  const x=visit(s,vid),info=api.labourInfo(s,vid,at),j=job(s,x);
  return {...info,recordedMinutes:Math.round(j.timeEntries.reduce((n,t)=>n+t.hours,0)*60/100)};
 }
 function finishJob(s,vid,v,at){
  let n=s,x=visit(n,vid);
  req(job(n,x)?.status==="In progress","Start the job before finishing it.");
  if(!hasAfter(n,x)){req(v.afterPhoto,"Take an after photo first.");n=addPhoto(n,vid,{...v.afterPhoto,stage:"After",visibility:v.afterPhoto.visibility||"Completion report"},at);}
  const info=api.labourInfo(n,vid,at);
  if(info.pending){
   if(info.pendingHours>0)n=api.confirmTimer(n,vid,at);
   else{req(v.manualHours,"Under a minute was timed. Enter the hours worked.");n=api.logActual(n,vid,{on:v.on,hours:String(v.manualHours),confirm:"yes"},at);}
  }else if(!job(n,visit(n,vid)).timeEntries.length){
   req(v.manualHours,"No time was recorded. Enter the hours worked.");n=api.logActual(n,vid,{on:v.on,hours:String(v.manualHours),confirm:"yes"},at);
  }
  const rows=materials(n,vid);
  if(rows.length)req(v.materialsConfirmed===true,"Confirm actual material quantities before completion.");
  for(const r of rows){
   const target=v.used&&v.used[r.itemId]!==undefined?api.amount(v.used[r.itemId]):r.planned;
   req(target>=r.used&&target<=r.planned,"Used quantity must be between what is already recorded and what was planned. Extra materials need extra work approval.");
   const delta=target-r.used;if(delta>0)n=api.use(n,vid,r.itemId,units(delta),at);
  }
  x=visit(n,vid);
  const summary=String(v.summary||"").trim()||"Completed: "+(quote(n,x)?.description||"service work");
  return api.finish(n,vid,{on:v.on,name:v.name,summary,signature:v.signature||null,confirm:"yes",reconcile:"yes"},at);
 }
 // Jobs the technician can open today.
 function todayJobs(s,employeeId){
  const mine=s.visits.filter(v=>v.employeeId===employeeId);
  const open=mine.filter(v=>!v.completion&&!v.deferred&&!v.variationOf);
  const assigned=s.jobs.filter(j=>j.technicianId===employeeId&&j.status==="Scheduled"&&!s.visits.some(v=>v.jobId===j.id));
  return {open,assigned,deferred:mine.filter(v=>v.deferred&&!v.completion&&!v.variationDeclined),done:mine.filter(v=>v.completion&&!v.variationOf)};
 }
 // Customer-facing grouped draft; the original quote and per-job accounting records stay immutable.
 function invoiceGroups(s){
  const map=new Map();
  for(const i of s.invoices){
   const v=s.visits.find(v=>v.jobId===i.jobId),root=v?.variationOf?visit(s,v.variationOf):v;
   const key=root?.jobId||i.jobId;
   if(!map.has(key))map.set(key,{rootJobId:key,rootVisitId:root?.id||null,records:[],subtotal:0,gst:0,total:0,ready:true});
   const g=map.get(key);g.records.push(i);g.subtotal+=i.subtotal;g.gst+=i.gst;g.total+=i.total;
  }
  for(const g of map.values()){
   const root=g.rootVisitId&&visit(s,g.rootVisitId);
   if(root)g.ready=Boolean(root.completion)&&!api.variations(s,root.id).some(v=>!v.completion&&(!v.deferred||v.jobId));
   g.reference=g.records.find(i=>i.jobId===g.rootJobId)?.id||null;
   g.records.sort((a,b)=>Number(b.jobId===g.rootJobId)-Number(a.jobId===g.rootJobId));
  }
  return [...map.values()];
 }
 function customerInvoice(s,jid){
  const g=invoiceGroups(s).find(g=>g.rootJobId===jid||g.records.some(i=>i.jobId===jid));
  req(g?.ready&&g.reference,"Complete the original job and all outstanding approved variations first.");
  const payloads=g.records.map(i=>api.myobPayload(s,i.jobId)),root=payloads[0];
  return {schema:"NORDEK-CONSOLIDATED-DRAFT-1",destination:"Manual office review",transmitted:false,reference:g.reference,customer:root.customer,currency:"AUD",pricesExcludeGST:true,sourceInvoices:g.records.map(i=>i.id),workOrders:payloads.map(p=>p.workOrderId),quoteIds:payloads.map(p=>p.quoteId),customerPOs:[...new Set(payloads.map(p=>p.customerPO).filter(Boolean))],lines:payloads.flatMap(p=>p.lines.map(l=>({...l,quoteId:p.quoteId,workOrderId:p.workOrderId}))),subtotalCents:g.subtotal,gstCents:g.gst,totalCents:g.total,evidence:payloads.flatMap(p=>p.evidence)};
 }
 return {SITE_CHECKS,nextAction,tasks,extras,basketLines,basketTotal,siteCheck,addPhoto,quoteAndPresent,approve,shortages,begin,pause,resume,stopWork,recheck,addExtra,materials,timeSummary,finishJob,todayJobs,reviewCurrent,hasBefore,hasAfter,invoiceGroups,customerInvoice};
}
const NordekWorkspace=workspaceFactory(typeof module!=="undefined"&&module.exports?require("./field-flow.js"):NordekField);
if(typeof module!=="undefined")module.exports=NordekWorkspace;
