"use strict";
function fieldFactory(base){
 "use strict";
 const req=(x,m)=>{if(!x)throw Error(m);},find=(a,id)=>{const r=a.find(x=>x.id===id);req(r,"Record not found: "+id);return r;};
 const add=(s,k,x)=>({...s,[k]:[...s[k],x]}),replace=(s,k,id,x)=>({...s,[k]:s[k].map(r=>r.id===id?x:r)}),id=(p,a)=>p+"-"+String(a.length+1).padStart(3,"0");
 const text=(v,n=300)=>{req(typeof v==="string"&&v.trim()&&v.trim().length<=n,"Enter required text (max "+n+").");return v.trim();};
 const stamp=v=>{req(typeof v==="string"&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v,"Invalid event time.");return v;};
 const defaults=s=>({...s,visits:s.visits??[],shifts:s.shifts??[],fieldTraining:s.fieldTraining??null});
 const job=(s,v)=>v.jobId?find(s.jobs,v.jobId):null;
 const byJob=(s,jid)=>s.visits.find(v=>v.jobId===jid);
 const byQuote=(s,qid)=>s.visits.find(v=>v.quoteId===qid);
 const activeShift=(s,e)=>s.shifts.find(x=>x.employeeId===e&&!x.out);
 function shiftOpen(s,e,at){stamp(at);req(find(s.employees,e).status==="Active","Select an active employee.");req(!activeShift(s,e),"Already clocked in.");req(s.shifts.filter(x=>x.employeeId===e).every(x=>x.out<=at),"Clock-in precedes previous shift.");return add(s,"shifts",{id:id("SH",s.shifts),employeeId:e,in:at,out:null,breaks:[],summary:null});}
 function shiftEvent(s,sid,kind,at){stamp(at);const sh=find(s.shifts,sid);req(!sh.out,"Shift already closed.");const last=sh.breaks.at(-1);req(at>=(last?.end||last?.start||sh.in),"Time cannot go backwards.");
  if(kind==="Break") {req(!last||last.end,"Already on break.");s=pauseEmployee(s,sh.employeeId,at);return replace(s,"shifts",sid,{...sh,breaks:[...sh.breaks,{start:at,end:null}]});}
  req(kind==="Resume"&&last&&!last.end,"No open break.");return replace(s,"shifts",sid,{...sh,breaks:[...sh.breaks.slice(0,-1),{...last,end:at}]});}
 function requireShift(s,v){const sh=activeShift(s,v.employeeId);req(sh&&(!sh.breaks.length||sh.breaks.at(-1).end),"Clock in and finish any break first.");return sh;}
 function openVisit(s,v,at){stamp(at);const sh=activeShift(s,v.employeeId);req(sh&&at>=sh.in,"Clock in first.");req(!sh.breaks.length||sh.breaks.at(-1).end,"Finish the break first.");
  const j=v.jobId?find(s.jobs,v.jobId):null;req(!j||j.technicianId===v.employeeId&&j.status==="Scheduled","Select your scheduled work order.");req(!j||!byJob(s,j.id),"Visit already exists; continue it.");
  const q=j?find(s.quotes,j.quoteId):null,c=find(s.customers,q?.customerId||v.customerId);
  return add(s,"visits",{id:id("VIS",s.visits),employeeId:v.employeeId,customerId:c.id,site:text(v.site||q?.siteAddress||c.siteAddress||"Site to be confirmed",500),opened:at,quoteId:q?.id??null,jobId:j?.id??null,assessment:[],prePhotos:[],photoVisibility:{},acceptance:null,completion:null,allocation:null,deferred:null});}
 const latest=v=>v.assessment.at(-1);
 const variations=(s,vid)=>s.visits.filter(v=>v.variationOf===vid);
 const pendingVariation=(s,vid)=>variations(s,vid).find(v=>!v.completion&&!v.deferred);
 function openVariation(s,vid,reason,at){
  stamp(at);const parent=find(s.visits,vid),sh=requireShift(s,parent);req(at>=sh.in&&at>=job(s,parent)?.startedAt&&(!latest(parent)||at>=latest(parent).at),"Invalid variation time.");
  req(job(s,parent)?.status==="In progress"&&!parent.completion&&!parent.deferred,"Start the original job before raising a variation.");
  req(!parent.variationOf,"Raise additional variations from the original visit.");
  req(!pendingVariation(s,vid),"Finish or defer the existing variation first.");
  const note=text(reason,300);s=pauseTimer(s,vid,at);
  const n=replace(s,"visits",vid,{...find(s.visits,vid),assessment:[...parent.assessment,{at,result:"Hold",reviewer:"Demo workflow",notes:"Additional work discovered: "+note,stage:"Pre-start / changed conditions"}]});
  const next=openVisit(n,{employeeId:parent.employeeId,customerId:parent.customerId,site:parent.site},at),child=next.visits.at(-1);
  return replace(next,"visits",child.id,{...child,variationOf:vid,variationReason:note});
 }
 function declineVariation(s,vid,v,at){
  stamp(at);const x=find(s.visits,vid);requireShift(s,x);req(x.variationOf&&!x.jobId&&!x.deferred&&x.quoteId,"No presented variation to decline.");
  const n=base.decline(s,x.quoteId,v.on,text(v.reason,200));
  return replace(n,"visits",vid,{...x,deferred:{at,reason:"Customer declined: "+v.reason},variationDeclined:true});
 }
 const hasBefore=(s,v)=>v.prePhotos.some(p=>p.stage==="Before")||Boolean(v.quoteId&&base.photosFor(s,v.quoteId).some(p=>p.stage==="Before"));
 function assess(s,vid,v,at){stamp(at);const x=find(s.visits,vid);requireShift(s,x);req(!x.completion&&!x.deferred,"Visit closed.");req(!pendingVariation(s,vid),"Resolve the additional work quotation before reviewing the original job.");req(["Reviewed","Hold"].includes(v.result),"Select review outcome.");req(!v.result||v.result!=="Reviewed"||v.confirm==="yes","Confirm the applicable requirements were reviewed with the responsible person.");
  const sh=requireShift(s,x);req(at>=sh.in&&at>=x.opened&&(!latest(x)||at>=latest(x).at),"Review time cannot go backwards.");
  const a={at,stage:x.jobId?"Pre-start / changed conditions":"Quotation assessment",result:v.result,notes:text(v.notes,1000),reviewer:text(v.reviewer,120)};
  if(v.result==="Hold")s=pauseTimer(s,vid,at);
  return replace(s,"visits",vid,{...find(s.visits,vid),assessment:[...x.assessment,a]});}
 function reviewCurrent(s,v){const a=latest(v);return a?.result==="Reviewed"&&a.at>=(activeShift(s,v.employeeId)?.in||v.opened)&&(!v.jobId||a.stage==="Pre-start / changed conditions");}
 function reviewed(s,v){requireShift(s,v);req(!pendingVariation(s,v.id),"Complete or defer the linked variation before continuing the original job.");req(reviewCurrent(s,v),"Safety review pending, on hold or from an earlier shift. Review current conditions with the responsible person before continuing.");}
 function photo(s,vid,v,at){stamp(at);const x=find(s.visits,vid),sh=requireShift(s,x);req(at>=sh.in&&at>=x.opened,"Invalid evidence time.");req(!x.completion&&!x.deferred,"Visit closed.");req(["Before","Progress","After"].includes(v.stage),"Invalid photo stage.");req(v.stage==="Before"||job(s,x)?.status==="In progress","Start work before recording progress/after evidence.");
  const data=v.data??null;req(data===null||typeof data==="string"&&data.length<=450000&&/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(data),"Invalid photo data.");
  const visibility=v.visibility||"Internal only";req(["Internal only","Quotation","Completion report","Invoice"].includes(visibility),"Select evidence visibility.");
  req(visibility!=="Quotation"||v.stage==="Before"&&(!x.quoteId||find(s.quotes,x.quoteId).status==="Draft"),"Quotation evidence can only be selected before presentation.");
  const p={stage:v.stage,caption:text(v.caption),reference:text(v.reference,200),at,data};
  if(x.quoteId){const n=base.addPhoto(s,{...p,quoteId:x.quoteId,jobId:x.jobId});return replace(n,"visits",vid,{...x,photoVisibility:{...x.photoVisibility,[n.photos.at(-1).id]:visibility}});}

  req(x.prePhotos.length<20,"Too many pending photos.");return replace(s,"visits",vid,{...x,prePhotos:[...x.prePhotos,{...p,visibility}]});}
 function visitQuote(s,vid,v,editId=""){const x=find(s.visits,vid);requireShift(s,x);reviewed(s,x);req(!x.jobId&&!x.deferred,"Visit not editable.");req(v.customerId===x.customerId,"Use the visit customer.");req(hasBefore(s,x),"Record before evidence first.");req((x.quoteId||"")===editId,"Quote already linked.");
  let n=base.saveQuote(s,{...v,siteAddress:x.site},editId),q=editId?find(n.quotes,editId):n.quotes.at(-1);
  const photoVisibility={...x.photoVisibility};
  for(const p of x.prePhotos){n=base.addPhoto(n,{...p,quoteId:q.id,jobId:null});photoVisibility[n.photos.at(-1).id]=p.visibility||"Internal only";}
  return replace(n,"visits",vid,{...x,quoteId:q.id,prePhotos:[],photoVisibility});}
 function visiblePhotos(s,qid,channel){const v=byQuote(s,qid);return v?base.photosFor(s,qid).filter(p=>v.photoVisibility?.[p.id]===channel):[];}
 function myobPayload(s,jid){const p=base.myobPayload(s,jid),v=byJob(s,jid);if(!v)return p;const ids=new Set(visiblePhotos(s,v.quoteId,"Invoice").map(x=>x.id));return {...p,customerPO:v.acceptance?.po||"",...(v.variationOf?{originalQuoteId:find(s.visits,v.variationOf).quoteId,originalWorkOrderId:find(s.visits,v.variationOf).jobId}:{}),evidence:p.evidence.filter(x=>ids.has(x.id))};}
 function present(s,vid,on){const x=find(s.visits,vid);requireShift(s,x);reviewed(s,x);req(x.quoteId&&!x.jobId&&!x.deferred,"Prepare the quotation first.");return base.send(s,x.quoteId,on);}
 function signature(v){
  if(v==null)return null;
  req(Array.isArray(v)&&v.length>=1&&v.length<=30,"Draw a signature or use the typed demo acknowledgement.");
  let count=0,moved=false;for(const stroke of v){
   req(Array.isArray(stroke)&&stroke.length>=2&&stroke.length<=1000,"Invalid signature stroke.");
   for(const p of stroke){req(Array.isArray(p)&&p.length===2&&p.every(x=>Number.isInteger(x)&&x>=0&&x<=1000),"Invalid signature coordinate.");count++;if(p[0]!==stroke[0][0]||p[1]!==stroke[0][1])moved=true;}
  }
  req(count<=4000&&moved,"Signature is blank or too complex.");return v.map(stroke=>stroke.map(p=>p.slice()));
 }
 function accept(s,vid,v,at){stamp(at);const x=find(s.visits,vid);requireShift(s,x);reviewed(s,x);req(!x.jobId&&!x.deferred,"Already approved or deferred.");req(v.confirm==="yes","Customer must explicitly confirm acceptance.");
  const name=text(v.name,120),po=String(v.po||"").trim();req(po.length<=120,"PO reference too long.");
  let n=base.approve(s,x.quoteId,v.on,"Demo typed acceptance: "+name),j=n.jobs.at(-1);
  n={...n,photos:n.photos.map(p=>p.quoteId===x.quoteId&&!p.jobId?{...p,jobId:j.id}:p)};
  return replace(n,"visits",vid,{...x,jobId:j.id,acceptance:{name,po,at,signature:signature(v.signature),mode:v.signature?"Demo drawn acknowledgement":"Demo typed acknowledgement"}});}
 function plan(s,x){const q=find(s.quotes,x.quoteId),m=new Map();for(const r of base.quotePlan(q).requirements.filter(r=>r.type==="Stock item"))m.set(r.sourceId,(m.get(r.sourceId)||0)+r.quantity);return [...m].map(([itemId,quantity])=>({itemId,quantity}));}
 function held(s,itemId,except=""){return s.visits.filter(v=>v.id!==except&&v.allocation&&!v.completion&&!v.deferred).reduce((n,v)=>n+v.allocation.filter(r=>r.itemId===itemId).reduce((a,r)=>a+r.quantity-r.used,0),0);}
 function release(s,vid){const x=find(s.visits,vid);requireShift(s,x);reviewed(s,x);req(x.jobId&&!x.allocation&&!x.deferred&&["Scheduled","Awaiting scheduling"].includes(job(s,x).status),"Stock already reserved or visit not approved.");
  const rows=plan(s,x);for(const r of rows)req(base.stock(s,r.itemId)-held(s,r.itemId)>=r.quantity,"Insufficient available stock: "+find(s.items,r.itemId).sku+". Defer work or arrange supply.");
  return replace(s,"visits",vid,{...x,allocation:rows.map(r=>({...r,used:0}))});}
 function start(s,vid,v,at){stamp(at);const x=find(s.visits,vid);requireShift(s,x);reviewed(s,x);req(x.allocation!==null&&!x.deferred,"Confirm stock allocation first.");req(hasBefore(s,x),"Record before evidence first.");req(!s.visits.some(y=>y.id!==vid&&y.id!==x.variationOf&&y.employeeId===x.employeeId&&!y.completion&&!y.deferred&&job(s,y)?.status==="In progress"),"Another guided job is still in progress for this technician.");let n=s,j=job(s,x);
  const parent=x.variationOf?find(s.visits,x.variationOf):null,pj=parent?job(s,parent):null;
  if(pj?.status==="In progress"&&pj.scheduledDate===v.on){
   req(pendingVariation(s,parent.id)?.id===x.id,"Variation is not active.");
   n=base.schedule(n,j.id,{scheduledDate:v.on,technicianId:x.employeeId,instructions:"Additional work at "+pj.id+"; shares original site attendance."});
  }else if(j.status==="Awaiting scheduling"||j.status==="Scheduled"&&j.technicianId===x.employeeId&&(j.scheduledDate!==v.on||!j.booking))n=base.reserve(n,j.id,{scheduledDate:v.on,technicianId:x.employeeId,startTime:v.start,endTime:v.end,instructions:"Guided visit"});
  j=job(n,x);req(j.technicianId===x.employeeId&&j.scheduledDate===v.on,"Confirm the assigned technician and today's booking.");n=base.advance(n,j.id,at);return resumeTimer(n,vid,v.on,at);}
 function use(s,vid,itemId,qty,at){stamp(at);const x=find(s.visits,vid),sh=requireShift(s,x);reviewed(s,x);req(at>=sh.in&&at>=job(s,x)?.startedAt,"Invalid usage time.");req(job(s,x)?.status==="In progress","Start work first.");const r=find(x.allocation.map(r=>({...r,id:r.itemId})),itemId),n=base.amount(qty);req(n>0&&n<=r.quantity-r.used,"Usage exceeds remaining allocation.");
  let next=base.movement(s,itemId,"Job usage",qty,x.id,at,x.jobId);const m=next.movements.at(-1);next=replace(next,"movements",m.id,{...m,shiftId:sh.id,visitId:vid});
  return replace(next,"visits",vid,{...x,allocation:x.allocation.map(r=>r.itemId===itemId?{...r,used:r.used+n}:r)});}
 function pauseTimer(s,vid,at){
  stamp(at);const v=find(s.visits,vid),timer=v.timer;if(!timer?.running)return s;
  const r=timer.running;req(at>=r.start,"Timer stop precedes start.");
  return replace(s,"visits",vid,{...v,timer:{running:null,segments:[...timer.segments,{...r,end:at,recorded:false}]}});
 }
 function resumeTimer(s,vid,on,at){
  stamp(at);const v=find(s.visits,vid),sh=requireShift(s,v);reviewed(s,v);req(job(s,v)?.status==="In progress"&&!v.completion&&!v.deferred,"Job not active.");
  req(/^\d{4}-\d{2}-\d{2}$/.test(on)&&Number.isFinite(Date.parse(on))&&new Date(on).toISOString().slice(0,10)===on,"Invalid labour date.");
  req(at>=sh.in&&at>=job(s,v).startedAt,"Invalid timer start.");
  req(!s.visits.some(x=>x.employeeId===v.employeeId&&x.timer?.running),"Stop the other timer first.");
  const segments=v.timer?.segments||[];req(!segments.length||at>=segments.at(-1).end,"Timer time cannot go backwards.");
  return replace(s,"visits",vid,{...v,timer:{segments,running:{start:at,on,shiftId:sh.id}}});
 }
 function pauseEmployee(s,eid,at){for(const v of s.visits.filter(v=>v.employeeId===eid&&v.timer?.running))s=pauseTimer(s,v.id,at);return s;}
 function confirmTimer(s,vid,at){
  const x=find(s.visits,vid);reviewed(s,x);req(job(s,x)?.status==="In progress","Job not active.");
  let n=pauseTimer(s,vid,at),v=find(n.visits,vid),segments=v.timer?.segments||[],pending=segments.filter(r=>!r.recorded),days=new Map();
  for(const r of pending)days.set(r.on,(days.get(r.on)||0)+Date.parse(r.end)-Date.parse(r.start));
  let count=0;for(const [on,ms] of days){const h=Math.round(ms/3600000*100);if(h>0){n=base.time(n,v.jobId,on,String(h/100),"Recorded job timer",employeeRate(n,v.employeeId));count++;}}
  req(count>0,"No measurable timer time yet. Confirm actual labour manually if needed.");
  return replace(n,"visits",vid,{...v,timer:{running:null,segments:segments.map(r=>({...r,recorded:true}))}});
 }
 function reviewMaterials(s,vid,at){
  stamp(at);const v=find(s.visits,vid),sh=requireShift(s,v);reviewed(s,v);req(job(s,v)?.status==="In progress"&&at>=sh.in,"Job not active.");
  return replace(s,"visits",vid,{...v,materialsReviewedAt:at});
 }
 function employeeRate(s,eid){const e=find(s.employees,eid);return e.labourResourceId||"";}
 function saveEmployee(s,v,eid=""){
  const r=v.labourResourceId||"";if(r){const x=find(s.resources,r);req(x.active&&x.type==="Labour"&&x.unit.toLowerCase()==="hour","Choose an active hourly labour resource.");}
  const n=base.saveEmployee(s,v,eid),e=eid?find(n.employees,eid):n.employees.at(-1);
  return replace(n,"employees",e.id,{...e,labourResourceId:r});
 }
 function labourInfo(s,vid,at){
  const v=find(s.visits,vid),j=job(s,v),sh=activeShift(s,v.employeeId);
  const estimated=base.suggestedMinutes(find(s.quotes,v.quoteId));
  const reserved=j.booking?(Number(j.booking.end.slice(0,2))*60+Number(j.booking.end.slice(3)))-(Number(j.booking.start.slice(0,2))*60+Number(j.booking.start.slice(3))):null;
  const elapsed=(v.timer?.segments||[]).filter(r=>!r.recorded).reduce((n,r)=>n+Date.parse(r.end)-Date.parse(r.start),0)+(v.timer?.running?Math.max(0,Date.parse(at)-Date.parse(v.timer.running.start)):0);
  const recorded=j.timeEntries.reduce((n,t)=>n+t.hours,0);
  return {estimated,reserved,recorded,elapsedMinutes:Math.floor(elapsed/60000),pendingHours:Math.round(elapsed/3600000*100)/100,running:Boolean(v.timer?.running),pending:Boolean(v.timer?.running||(v.timer?.segments||[]).some(r=>!r.recorded)),resourceId:employeeRate(s,v.employeeId)};
 }
 function logActual(s,vid,v,at){
  stamp(at);const x=find(s.visits,vid);reviewed(s,x);req(job(s,x)?.status==="In progress","Start work first.");
  req(v.confirm==="yes","Confirm actual time; estimated and reserved time are not actual hours.");
  let n=pauseTimer(s,vid,at),visit=find(n.visits,vid);
  const pending=(visit.timer?.segments||[]).filter(r=>!r.recorded);
  req(pending.every(r=>r.on===v.on),"Confirm timed intervals on their recorded dates before manual corrections.");
  n=base.time(n,x.jobId,v.on,v.hours,text(v.detail||"Work performed: "+find(s.quotes,x.quoteId).description,300),employeeRate(n,x.employeeId));
  if(visit.timer)n=replace(n,"visits",vid,{...visit,timer:{running:null,segments:visit.timer.segments.map(r=>({...r,recorded:true}))}});
  return n;
 }
 function finish(s,vid,v,at){stamp(at);const x=find(s.visits,vid),sh=requireShift(s,x);reviewed(s,x);req(at>=sh.in&&at>=job(s,x)?.startedAt,"Invalid completion time.");req(!x.completion&&job(s,x)?.status==="In progress","Job is not active.");req(v.confirm==="yes"&&v.reconcile==="yes","Record customer acknowledgement and confirm actual stock usage / unused allocation.");
  req(base.photosFor(s,x.quoteId).some(p=>p.stage==="After"),"Record after evidence first (test photo or reference).");req(job(s,x).timeEntries.length>0,"Record actual labour before completion.");req(!x.timer?.running&&!(x.timer?.segments||[]).some(r=>!r.recorded),"Confirm outstanding timer time before completion.");req(!(x.timer?.segments||[]).some(r=>r.end>at),"Completion precedes recorded work time.");
  const name=text(v.name,120),summary=text(v.summary,1000);
  let n=base.complete(s,x.jobId,v.on,summary);n=base.signOff(n,x.jobId,v.on,name,"Demo typed completion acknowledgement","");n=base.prepareMyob(n,x.jobId,at);
  return replace(n,"visits",vid,{...x,completion:{at,name,summary,signature:signature(v.signature),mode:v.signature?"Demo drawn acknowledgement":"Demo typed acknowledgement"}});}
 function defer(s,vid,reason,at){stamp(at);const x=find(s.visits,vid);requireShift(s,x);req(!x.completion&&!x.deferred&&job(s,x)?.status!=="In progress","Only pre-start visits may be deferred.");return replace(s,"visits",vid,{...x,allocation:null,deferred:{at,reason:text(reason)}});}
 function resumeVisit(s,vid,at){stamp(at);const v=find(s.visits,vid);requireShift(s,v);req(v.deferred&&!v.completion&&!v.variationDeclined,"Only deferred visits may resume.");if(v.variationOf)req(!pendingVariation(s,v.variationOf),"Another variation is active.");return replace(s,"visits",vid,{...v,deferred:null,assessment:[...v.assessment,{at,result:"Hold",reviewer:"Demo workflow",notes:"Resumed visit: review current conditions again."}]});}
 function closeShift(s,sid,at){stamp(at);const sh=find(s.shifts,sid);req(!sh.out&&at>=sh.in&&(!sh.breaks.length||sh.breaks.at(-1).end&&at>=sh.breaks.at(-1).end),"Close break before clocking out.");// Never force a technician to finish unsafe or unfinished work to close attendance.
  req(s.movements.filter(m=>m.shiftId===sid).every(m=>m.at>=sh.in&&m.at<=at),"Clock-out precedes recorded stock usage.");
  req(s.visits.filter(v=>v.employeeId===sh.employeeId&&v.completion&&v.completion.at>=sh.in).every(v=>v.completion.at<=at),"Clock-out precedes recorded completion.");
  s=pauseEmployee(s,sh.employeeId,at);
  const movements=s.movements.filter(m=>m.shiftId===sid),items=[...new Set(movements.map(m=>m.itemId))].map(itemId=>{const i=find(s.items,itemId),available=base.stock(s,itemId)-held(s,itemId);const incoming=s.purchaseOrders.filter(p=>["Ordered","Partially received"].includes(p.status)).reduce((n,p)=>n+p.lines.filter(l=>l.itemId===itemId).reduce((a,l)=>a+l.quantity-base.received(s,p.id,itemId),0),0);const purchaseOrderIds=s.purchaseOrders.filter(p=>["Ordered","Partially received"].includes(p.status)&&p.lines.some(l=>l.itemId===itemId&&l.quantity>base.received(s,p.id,itemId))).map(p=>p.id);return {itemId,sku:i.sku,purchaseOrderIds,used:-movements.filter(m=>m.itemId===itemId).reduce((n,m)=>n+m.delta,0),available,incoming,reorder:i.reorder,suggested:Math.max(0,i.reorder-available-incoming)};});
  const visits=s.visits.filter(v=>v.employeeId===sh.employeeId&&v.completion&&v.completion.at>=sh.in&&v.completion.at<=at).map(v=>({visitId:v.id,quoteId:v.quoteId,customerPO:v.acceptance?.po||"",jobId:v.jobId,invoiceId:s.invoices.find(i=>i.jobId===v.jobId)?.id||""}));
  const openVisits=s.visits.filter(v=>v.employeeId===sh.employeeId&&!v.completion&&!v.deferred).map(v=>({visitId:v.id,quoteId:v.quoteId,jobId:v.jobId,status:phase(s,v)}));
  const minutes=Math.round((Date.parse(at)-Date.parse(sh.in)-sh.breaks.reduce((n,b)=>n+Date.parse(b.end)-Date.parse(b.start),0))/60000);
  return replace(s,"shifts",sid,{...sh,out:at,summary:{status:"Prepared locally – not emailed",minutes,visits,openVisits,items,movementIds:movements.map(m=>m.id),movements:movements.map(m=>{const v=find(s.visits,m.visitId);return {id:m.id,itemId:m.itemId,jobId:m.jobId,visitId:m.visitId,quoteId:v.quoteId,customerPO:v.acceptance?.po||"",invoiceId:s.invoices.find(i=>i.jobId===m.jobId)?.id||"",used:-m.delta};})}});}
 function beginSimple(s,vid,v,at){
  const x=find(s.visits,vid);reviewed(s,x);
  let n=x.allocation===null?release(s,vid):s;return start(n,vid,v,at);
 }
 function finishSimple(s,vid,v,at){
  const x=find(s.visits,vid);reviewed(s,x);req(v.reconcile==="yes","Confirm actual quantities.");
  let n=s;
  req(Object.keys(v.quantities||{}).length===x.allocation.length,"Review every reserved item.");
  for(const r of x.allocation){
   const value=v.quantities[r.itemId];req(value!==undefined&&String(value).trim()!=="","Enter actual quantity.");
   const q=base.amount(value);req(q>=r.used&&q<=r.quantity,"Actual quantity must be between already recorded and reserved quantities.");
   if(q>r.used)n=use(n,vid,r.itemId,String((q-r.used)/100),at);
  }
  const info=labourInfo(n,vid,at);
  if(info.pending)n=confirmTimer(n,vid,at);
  return finish(n,vid,v,at);
 }
 function phase(s,x){if(x.completion)return "Completed";if(x.deferred)return "Deferred";if(!reviewCurrent(s,x))return "Safety review";if(!hasBefore(s,x))return "Before evidence";if(!x.quoteId)return "Quotation";if(!x.jobId)return find(s.quotes,x.quoteId).status==="Draft"?"Present quotation":"Customer acceptance";if(!x.allocation)return "Reserve materials";if(job(s,x).status==="Scheduled"||job(s,x).status==="Awaiting scheduling")return "Start work";return "Work and completion";}
 function validate(input){const s=defaults(base.validate(input));req(Array.isArray(s.visits)&&Array.isArray(s.shifts),"Invalid field records.");const jobs=new Set(),quotes=new Set(),open=new Set();
  for(const [i,h] of s.shifts.entries()){req(h.id===id("SH",{length:i}),"Invalid shift ID.");find(s.employees,h.employeeId);stamp(h.in);if(h.out){stamp(h.out);req(h.out>=h.in&&h.summary?.status==="Prepared locally – not emailed","Invalid closed shift.");}else{req(!open.has(h.employeeId)&&h.summary===null,"Duplicate open shift.");open.add(h.employeeId);}let prev=h.in;for(const b of h.breaks){stamp(b.start);req(b.start>=prev,"Invalid break.");if(b.end){stamp(b.end);req(b.end>=b.start&&(!h.out||b.end<=h.out),"Invalid break end.");prev=b.end;}else req(!h.out&&b===h.breaks.at(-1),"Invalid open break.");}}
  for(const [i,v] of s.visits.entries()){req(v.id===id("VIS",{length:i}),"Invalid visit ID.");find(s.employees,v.employeeId);find(s.customers,v.customerId);stamp(v.opened);text(v.site,500);req(Array.isArray(v.assessment)&&Array.isArray(v.prePhotos),"Invalid visit evidence.");for(const a of v.assessment){stamp(a.at);req(["Reviewed","Hold"].includes(a.result),"Invalid assessment.");text(a.notes,1000);text(a.reviewer,120);}
   if(v.quoteId){const q=find(s.quotes,v.quoteId);req(q.customerId===v.customerId&&!quotes.has(q.id),"Invalid visit quote.");quotes.add(q.id);}
   if(v.jobId){const j=job(s,v);req(j.quoteId===v.quoteId&&!jobs.has(j.id),"Invalid visit job.");jobs.add(j.id);}
   if(v.allocation){const expected=plan(s,v);req(JSON.stringify(v.allocation.map(({itemId,quantity})=>({itemId,quantity})))===JSON.stringify(expected),"Invalid stock allocation.");for(const r of v.allocation){const used=-s.movements.filter(m=>m.visitId===v.id&&m.itemId===r.itemId).reduce((n,m)=>n+m.delta,0);req(r.used===used&&used>=0&&used<=r.quantity,"Invalid allocation usage.");}}
   for(const [pid,visibility] of Object.entries(v.photoVisibility||{})){req(s.photos.some(p=>p.id===pid&&p.quoteId===v.quoteId)&&["Internal only","Quotation","Completion report","Invoice"].includes(visibility),"Invalid evidence visibility.");}
   if(v.acceptance){stamp(v.acceptance.at);text(v.acceptance.name,120);signature(v.acceptance.signature);req(v.jobId&&["Demo drawn acknowledgement","Demo typed acknowledgement"].includes(v.acceptance.mode),"Invalid acceptance.");}
   if(v.completion){stamp(v.completion.at);text(v.completion.name,120);text(v.completion.summary,1000);signature(v.completion.signature);}
   if(v.materialsReviewedAt)stamp(v.materialsReviewedAt);
   if(v.timer){req(Array.isArray(v.timer.segments),"Invalid timer segments.");let last=null;for(const r of [...v.timer.segments,...(v.timer.running?[v.timer.running]:[])]){const sh=find(s.shifts,r.shiftId);req(sh.employeeId===v.employeeId&&stamp(r.start)>=sh.in&&(!last||r.start>=last)&&/^\d{4}-\d{2}-\d{2}$/.test(r.on),"Invalid timer interval.");if(r.end){req(stamp(r.end)>=r.start&&(!sh.out||r.end<=sh.out)&&typeof r.recorded==="boolean","Invalid timer stop.");last=r.end;}else req(!sh.out&&job(s,v)?.status==="In progress"&&!v.completion,"Invalid running timer.");}}
   if(v.variationOf){const parent=find(s.visits,v.variationOf);req(parent!==v&&!parent.variationOf&&parent.jobId&&parent.customerId===v.customerId&&parent.employeeId===v.employeeId&&parent.opened<=v.opened,"Invalid variation link.");text(v.variationReason,300);if(v.variationDeclined)req(v.deferred&&!v.jobId&&find(s.quotes,v.quoteId).status==="Declined","Invalid declined variation.");}
   if(v.completion)req(job(s,v)?.status==="Completed"&&job(s,v).signOff&&s.invoices.some(i=>i.jobId===v.jobId),"Incomplete visit completion.");
  }
  for(const i of s.items)req(held(s,i.id)<=base.stock(s,i.id),"Stock is reserved for another visit.");
  for(const m of s.movements.filter(m=>m.visitId||m.shiftId)){const v=find(s.visits,m.visitId),sh=find(s.shifts,m.shiftId);req(m.kind==="Job usage"&&v.jobId===m.jobId&&v.employeeId===sh.employeeId&&m.at>=sh.in&&(!sh.out||m.at<=sh.out),"Invalid guided movement linkage.");}
  for(const e of s.employees)if(e.labourResourceId){const r=find(s.resources,e.labourResourceId);req(r.type==="Labour"&&r.unit.toLowerCase()==="hour","Invalid employee labour resource.");}
  if(s.fieldTraining){for(const [key,k] of [["customerId","customers"],["employeeId","employees"],["itemId","items"],["resourceId","resources"],["packageId","packages"]])find(s[k],s.fieldTraining[key]);}
  return s;}
 function training(s,at){
  stamp(at);req(!s.fieldTraining,"Field training already loaded.");
  s=base.saveCustomer(s,{name:"DEMO – Workshop visit",siteAddress:"Fictional Adelaide workshop"});
  const customerId=s.customers.at(-1).id;
  s=base.saveEmployee(s,{name:"DEMO – Jordan Technician",role:"Technician",status:"Active"});const employeeId=s.employees.at(-1).id;
  const code=(prefix,rows,key)=>{let n=1;while(rows.some(x=>x[key]===prefix+n))n++;return prefix+n;};
  s=base.saveItem(s,{sku:code("DEMO-TERM-",s.items,"sku"),name:"Demo terminal",unit:"each",location:"DEMO-STOREROOM",cost:"2",sale:"5",reorder:"18"});
  const itemId=s.items.at(-1).id;s=base.movement(s,itemId,"Receipt","20","Fictional training opening receipt",at);
  s=base.saveResource(s,{code:code("DEMO-FIELD-LAB-",s.resources,"code"),name:"Demo visit labour",type:"Labour",unit:"hour",cost:"60",sale:"120"});
  const resourceId=s.resources.at(-1).id;
  s=replace(s,"employees",employeeId,{...find(s.employees,employeeId),labourResourceId:resourceId});
  s=base.savePackage(s,{code:code("DEMO-FIELD-PACK-",s.packages,"code"),name:"Demo workshop service – five terminals + labour",kind:"Service package",unit:"job",baseMeasure:"1",mode:"Fixed",rate:"145",scope:["Fictional maintenance service","Record completed work"],components:[{sourceId:itemId,quantity:"5",basis:"Proportional"},{sourceId:resourceId,quantity:"1",basis:"Proportional"}]});
  return {...s,fieldTraining:{customerId,employeeId,itemId,resourceId,packageId:s.packages.at(-1).id}};
 }
 // Guard old module shortcuts for guided records; use the guided transition instead.
 function guardJob(fn){return (s,jid,...args)=>{req(!byJob(s,jid),"Continue this job in Guided FIELD.");return fn(s,jid,...args);};}
 function guardQuote(fn){return (s,qid,...args)=>{req(!byQuote(s,qid),"Continue this quote in Guided FIELD.");return fn(s,qid,...args);};}
 return {...base,initial:()=>defaults(base.initial()),migrate:x=>defaults(base.migrate(x)),upgrade:x=>defaults(base.upgrade(x)),validate,beginSimple,finishSimple,training,saveEmployee,labourInfo,logActual,reviewMaterials,pauseTimer,resumeTimer,confirmTimer,openVariation,declineVariation,variations,pendingVariation,shiftOpen,shiftEvent,activeShift,openVisit,assess,photo,visiblePhotos,myobPayload,addPhoto:(s,v)=>{req(!byQuote(s,v.quoteId),"Add evidence through Guided FIELD.");return base.addPhoto(s,v);},visitQuote,present,accept,plan,held,release,start,use,finish,defer,resumeVisit,closeShift,phase,time:guardJob(base.time),recordJobResource:(s,jid,...args)=>{const v=byJob(s,jid);if(v){requireShift(s,v);reviewed(s,v);}return base.recordJobResource(s,jid,...args);},reserve:(s,jid,v)=>{const x=byJob(s,jid);req(!x||x.employeeId===v.technicianId,"Guided visit is assigned to another employee.");return base.reserve(s,jid,v);},advance:guardJob(base.advance),complete:guardJob(base.complete),invoice:guardJob(base.invoice),prepareMyob:(s,jid,at)=>{req(!byJob(s,jid)||byJob(s,jid).completion,"Complete the guided visit first.");return base.prepareMyob(s,jid,at);},send:guardQuote(base.send),approve:guardQuote(base.approve),revise:guardQuote(base.revise),decline:guardQuote(base.decline),saveQuote:(s,v,e="")=>{req(!e||!byQuote(s,e),"Edit this quote in Guided FIELD.");return base.saveQuote(s,v,e);},movement:(s,i,k,q,r,a,j=null)=>{req(!j||!byJob(s,j),"Record stock usage in Guided FIELD.");if(["Issue","Adjustment out","Job usage"].includes(k))req(base.stock(s,i)-held(s,i)>=base.amount(q),"Stock is reserved for guided work.");return base.movement(s,i,k,q,r,a,j);}};
}
const NordekField=fieldFactory(typeof module!=="undefined"&&module.exports?require("./guided.js"):NordekGuided);
if(typeof module!=="undefined")module.exports=NordekField;
