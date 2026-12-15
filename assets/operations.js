"use strict";
function operationsFactory(legacy){
 "use strict";
 const fields={name:160,contact:120,email:160,phone:50,billingAddress:500,siteAddress:500,abn:30,notes:1000};
 const itemFields={sku:50,name:160,category:80,unit:30,location:100,supplier:160,notes:500};
 const states=["Draft","Sent","Accepted","Declined","Superseded"];
 const jobStates=["Awaiting scheduling","Scheduled","In progress","Completed"];
 const id=(prefix,rows)=>prefix+"-"+String(rows.length+1).padStart(3,"0");
 const requireTrue=(ok,msg)=>{if(!ok)throw Error(msg);};
 const find=(rows,i)=>{const r=rows.find(x=>x.id===i);requireTrue(r,"Record not found: "+i);return r;};
 const add=(s,k,r)=>({...s,[k]:[...s[k],r]});
 const replace=(s,k,i,r)=>({...s,[k]:s[k].map(x=>x.id===i?r:x)});
 function str(v,max,required=false){
  requireTrue(typeof v==="string"&&v.trim().length<=max&&(!required||v.trim()),"Enter "+(required?"1–":"up to ")+max+" characters.");
  return v.trim();
 }
 function fieldsOf(input,defs,required=[]){return Object.fromEntries(Object.entries(defs).map(([k,n])=>[k,str(input[k]??"",n,required.includes(k))]));}
 function amount(v,max=1000000){
  const s=String(v).trim();requireTrue(/^\d+(\.\d{1,2})?$/.test(s)&&Number(s)<=max,"Enter a non-negative number, up to two decimal places.");
  const [a,b=""]=s.split(".");return Number(a)*100+Number(b.padEnd(2,"0"));
 }
 const exact=(n,max=100000000)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
 function date(v){requireTrue(typeof v==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(v),"Enter a date.");const d=new Date(v+"T00:00:00Z");requireTrue(!Number.isNaN(+d)&&d.toISOString().slice(0,10)===v,"Enter a valid date.");return v;}
 function timestamp(v){requireTrue(typeof v==="string"&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v,"Invalid event timestamp.");return v;}
 const snapshot=c=>Object.fromEntries(Object.keys(fields).map(k=>[k,c[k]??""]));
 function customerValues(v){const c=fieldsOf(v,fields,["name"]);requireTrue(!c.email||/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email),"Enter a valid email address.");return c;}
 function saveCustomer(s,input,editId=""){
  const data=customerValues(input);
  if(editId){find(s.customers,editId);return replace(s,"customers",editId,{id:editId,...data});}
  return add(s,"customers",{id:id("C",s.customers),...data});
 }
 const stock=(s,i)=>s.movements.filter(m=>m.itemId===i).reduce((n,m)=>n+m.delta,0);
 function itemValues(v){const x=fieldsOf(v,itemFields,["sku","name","unit","location"]);x.sku=x.sku.toUpperCase();return {...x,cost:v.cost===""||v.cost==null?null:amount(v.cost),sale:v.sale===""||v.sale==null?null:amount(v.sale),reorder:amount(v.reorder??0)};}
 function saveItem(s,input,editId=""){
  const x=itemValues(input);x.supplierId=input.supplierId||null;if(x.supplierId)find(s.suppliers,x.supplierId);
  requireTrue(!s.items.some(i=>i.sku===x.sku&&i.id!==editId),"SKU already exists.");
  if(editId){find(s.items,editId);return replace(s,"items",editId,{id:editId,...x});}
  return add(s,"items",{id:id("P",s.items),...x});
 }
 function movement(s,itemId,kind,qty,reference,at,jobId=null){
  const item=find(s.items,itemId);timestamp(at);
  requireTrue(["Receipt","Issue","Adjustment in","Adjustment out","Job usage"].includes(kind),"Invalid movement type.");
  const q=amount(qty);requireTrue(q>0,"Quantity must be greater than zero.");
  if(kind==="Job usage"){requireTrue(find(s.jobs,jobId).status==="In progress","Job must be in progress to record parts.");}
  else requireTrue(jobId===null,"Unexpected job link.");
  const delta=["Receipt","Adjustment in"].includes(kind)?q:-q;
  requireTrue(stock(s,itemId)+delta>=0,"Insufficient stock.");
  return add(s,"movements",{id:id("M",s.movements),itemId,kind,delta,reference:str(reference,200,true),at,jobId,unitCost:item.cost,unitSale:item.sale});
 }
 function lineValues(l,s){
  const type=str(l.type,20,true);requireTrue(["Material","Labour","Service"].includes(type),"Invalid line type.");
  const itemId=l.itemId||null;if(itemId){find(s.items,itemId);requireTrue(type==="Material","Only material lines may link to stock.");}
  const quantity=amount(l.quantity,10000);requireTrue(quantity>0,"Line quantity must be greater than zero.");
  const unitPrice=amount(l.unitPrice);const total=Math.round(quantity*unitPrice/100);
  return {type,itemId,description:str(l.description,200,true),quantity,unitPrice,total};
 }
 function sums(lines){
  const subtotal=lines.reduce((n,l)=>n+l.total,0);requireTrue(Number.isSafeInteger(subtotal)&&subtotal<=10100000000,"Quote total exceeds demo limit.");
  const gst=Math.round(subtotal/10);return {subtotal,gst,total:subtotal+gst};
 }
 function quoteValues(s,v){
  const c=find(s.customers,v.customerId);
  requireTrue(Array.isArray(v.lines)&&v.lines.length>0&&v.lines.length<=50,"Enter 1–50 quote lines.");
  const lines=v.lines.map(l=>lineValues(l,s)),issued=date(v.issued),validUntil=v.validUntil?date(v.validUntil):"";
  requireTrue(!validUntil||validUntil>=issued,"Validity date cannot precede quote date.");
  return {customerId:c.id,customerSnapshot:snapshot(c),description:str(v.description,200,true),siteAddress:str(v.siteAddress??"",500),issued,validUntil,reference:str(v.reference??"",120),terms:str(v.terms??"",1000),lines,...sums(lines)};
 }
 function saveQuote(s,v,editId=""){
  const data=quoteValues(s,v);
  if(editId){const q=find(s.quotes,editId);requireTrue(q.status==="Draft","Only draft quotations can be edited.");if(q.revisesQuoteId){const original=find(s.quotes,q.revisesQuoteId);requireTrue(data.customerId===original.customerId&&data.issued>=original.superseded.on,"A revision must retain the customer and cannot predate the revision date.");}return replace(s,"quotes",q.id,{...q,...data});}
  return add(s,"quotes",{id:id("Q",s.quotes),...data,status:"Draft",sentOn:null,approval:null,decline:null,legacy:false});
 }
 function send(s,qid,on){
  const q=find(s.quotes,qid);requireTrue(q.status==="Draft","Only a draft can be marked sent.");
  const sentOn=date(on);requireTrue(!q.issued||sentOn>=q.issued,"Sent date cannot precede quotation date.");
  return replace(s,"quotes",qid,{...q,status:"Sent",sentOn});
 }
 function approve(s,qid,on,reference){
  const q=find(s.quotes,qid);requireTrue(q.status==="Sent","Mark the quotation sent before recording customer approval.");
  requireTrue(!s.jobs.some(j=>j.quoteId===qid),"Work order already exists.");
  const approvedOn=date(on);requireTrue(approvedOn>=q.sentOn,"Approval date cannot precede sent date.");
  requireTrue(!q.validUntil||approvedOn<=q.validUntil,"Quotation validity has expired; review the quotation before approval.");
  const approval={on:approvedOn,reference:str(reference,200,true)};
  const updated=replace(s,"quotes",qid,{...q,status:"Accepted",approval});
  return add(updated,"jobs",{id:id("WO",s.jobs),quoteId:qid,status:"Awaiting scheduling",scheduledDate:"",technician:"",instructions:"",notes:[],timeEntries:[],startedAt:null,completion:null,signOff:null,legacy:false});
 }
 function decline(s,qid,on,reason){
  const q=find(s.quotes,qid);requireTrue(q.status==="Sent","Only sent quotations can be declined.");
  const d=date(on);requireTrue(d>=q.sentOn,"Decline date cannot precede sent date.");
  return replace(s,"quotes",qid,{...q,status:"Declined",decline:{on:d,reason:str(reason,200,true)}});
 }
 function revise(s,qid,on,reason){
  const q=find(s.quotes,qid);requireTrue(q.status==="Sent","Only sent quotations can be superseded by a revision.");
  const d=date(on);requireTrue(d>=q.sentOn,"Revision date cannot precede sent date.");
  const replacementId=id("Q",s.quotes),customer=find(s.customers,q.customerId);
  const updated=replace(s,"quotes",qid,{...q,status:"Superseded",superseded:{on:d,reason:str(reason,200,true),replacementId}});
  const lines=q.lines.map(l=>({...l}));
  return add(updated,"quotes",{id:replacementId,customerId:q.customerId,customerSnapshot:snapshot(customer),description:q.description,siteAddress:q.siteAddress,issued:d,validUntil:"",reference:q.reference,terms:q.terms,lines,...sums(lines),status:"Draft",sentOn:null,approval:null,decline:null,legacy:false,revisesQuoteId:qid});
 }
 const employeeFields={name:160,role:120,specialisation:160,email:160,phone:50,notes:1000};
 function employeeValues(v){
  const x=fieldsOf(v,employeeFields,["name","role"]);requireTrue(!x.email||/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x.email),"Enter a valid work email.");
  requireTrue(["Active","Inactive"].includes(v.status),"Select an employee status.");return {...x,status:v.status};
 }
 function saveEmployee(s,v,editId=""){
  const x=employeeValues(v);
  if(editId){find(s.employees,editId);return replace(s,"employees",editId,{id:editId,...x});}
  return add(s,"employees",{id:id("EMP",s.employees),...x});
 }

 const assetFields={code:50,name:160,manufacturer:120,model:120,serial:120,registration:50,location:120,notes:1000};
 function assetValues(s,v){
  const a=fieldsOf(v,assetFields,["code","name","location"]);a.code=a.code.toUpperCase();
  requireTrue(["Fleet","Equipment"].includes(v.kind),"Select an asset type.");
  requireTrue(["Active","Out of service","Retired"].includes(v.status),"Select an asset status.");
  const employeeId=v.employeeId||null;let assignedName="";
  if(employeeId){const e=find(s.employees,employeeId);requireTrue(e.status==="Active","Select an active employee.");assignedName=e.name;}
  const purchaseDate=v.purchaseDate?date(v.purchaseDate):"",nextService=v.nextService?date(v.nextService):"";
  requireTrue(!purchaseDate||!nextService||nextService>=purchaseDate,"Next service date cannot precede purchase date.");
  return {...a,kind:v.kind,status:v.status,employeeId,assignedName,purchaseDate,nextService};
 }
 function saveAsset(s,v,editId=""){
  const a=assetValues(s,v);requireTrue(!s.assetRecords.some(x=>x.code===a.code&&x.id!==editId),"Asset code already exists.");
  if(editId){const existing=find(s.assetRecords,editId);requireTrue(a.kind===existing.kind,"Asset type cannot be changed through this editor.");requireTrue(!a.purchaseDate||s.assetServices.filter(r=>r.assetId===editId).every(r=>r.on>=a.purchaseDate),"Acquisition date cannot be later than a recorded service.");return replace(s,"assetRecords",editId,{id:editId,...a});}
  return add(s,"assetRecords",{id:id("AST",s.assetRecords),...a});
 }
 function serviceAsset(s,assetId,v){
  const a=find(s.assetRecords,assetId);requireTrue(a.status!=="Retired","Retired assets cannot receive new service entries.");
  const on=date(v.on),nextService=v.nextService?date(v.nextService):"";
  requireTrue(!a.purchaseDate||on>=a.purchaseDate,"Service date cannot precede purchase date.");
  requireTrue(!nextService||nextService>=on,"Next service date cannot precede service date.");
  const record={id:id("ASV",s.assetServices),assetId,on,description:str(v.description,1000,true),provider:str(v.provider??"",160),reference:str(v.reference,200,true),cost:v.cost===""||v.cost==null?null:amount(v.cost),nextService};
  let updated=add(s,"assetServices",record);
  if(nextService&&s.assetServices.filter(r=>r.assetId===assetId).every(r=>r.on<=on))updated=replace(updated,"assetRecords",assetId,{...a,nextService});
  return updated;
 }
 function validateAssets(s){
  const codes=new Set();
  for(const a of s.assetRecords){
   fieldsOf(a,assetFields,["code","name","location"]);requireTrue(a.code===a.code.toUpperCase()&&!codes.has(a.code),"Invalid or duplicate asset code.");codes.add(a.code);
   requireTrue(["Fleet","Equipment"].includes(a.kind)&&["Active","Out of service","Retired"].includes(a.status),"Invalid asset type/status.");
   if(a.employeeId){find(s.employees,a.employeeId);str(a.assignedName,160,true);}else requireTrue(a.assignedName==="","Unexpected assigned name.");
   if(a.purchaseDate)date(a.purchaseDate);
   if(a.nextService)requireTrue(date(a.nextService)>=(a.purchaseDate||""),"Invalid service due date.");
  }
  for(const r of s.assetServices){const a=find(s.assetRecords,r.assetId);date(r.on);str(r.description,1000,true);str(r.provider,160);str(r.reference,200,true);requireTrue(r.cost===null||exact(r.cost),"Invalid service cost.");if(r.nextService)requireTrue(date(r.nextService)>=r.on,"Invalid next service date.");}
 }
 function schedule(s,jid,v){
  const j=find(s.jobs,jid);requireTrue(["Awaiting scheduling","Scheduled"].includes(j.status),"Only open unscheduled/scheduled work can be scheduled.");
  const scheduledDate=date(v.scheduledDate),q=find(s.quotes,j.quoteId);requireTrue(!q.approval||scheduledDate>=q.approval.on,"Schedule cannot precede customer approval.");const technicianId=v.technicianId||null;
  let technician;
  if(technicianId){const employee=find(s.employees,technicianId);requireTrue(employee.status==="Active","Select an active employee.");technician=employee.name;}
  else technician=str(v.technician,160,true);
  const instructions=str(v.instructions??"",1000);
  return replace(s,"jobs",jid,{...j,status:"Scheduled",scheduledDate,technician,technicianId,instructions});
 }
 function advance(s,jid,at){
  const j=find(s.jobs,jid);requireTrue(j.status==="Scheduled","Only scheduled work orders can be started.");
  return replace(s,"jobs",jid,{...j,status:"In progress",startedAt:timestamp(at)});
 }
 function complete(s,jid,on,summary){
  const j=find(s.jobs,jid),q=find(s.quotes,j.quoteId);requireTrue(j.status==="In progress","Only in-progress work orders can be completed.");
  const d=date(on);requireTrue(!q.approval||d>=q.approval.on,"Completion cannot precede customer approval.");
  return replace(s,"jobs",jid,{...j,status:"Completed",completion:{on:d,summary:str(summary,1000,true)}});
 }
 function signOff(s,jid,on,name,reference,notes){
  const j=find(s.jobs,jid),q=find(s.quotes,j.quoteId);requireTrue(j.status==="Completed","Complete the work order before recording customer acknowledgement.");
  requireTrue(!j.signOff,"Customer acknowledgement has already been recorded.");
  const d=date(on);requireTrue(d>=(j.completion?.on||q.approval?.on||""),"Acknowledgement cannot precede completion or approval.");
  return replace(s,"jobs",jid,{...j,signOff:{on:d,name:str(name,120,true),reference:str(reference,200,true),notes:str(notes??"",1000)}});
 }
 function note(s,jid,text,at){
  const j=find(s.jobs,jid);requireTrue(j.status!=="Completed","Completed jobs are read-only in this demo.");
  return replace(s,"jobs",jid,{...j,notes:[...j.notes,{text:str(text,1000,true),at:timestamp(at)}]});
 }
 function time(s,jid,on,hours,detail){
  const j=find(s.jobs,jid);requireTrue(j.status==="In progress","Start the job before logging hours.");
  const h=amount(hours,24);requireTrue(h>0,"Hours must be greater than zero.");
  const d=date(on);requireTrue(j.timeEntries.filter(t=>t.on===d).reduce((n,t)=>n+t.hours,0)+h<=2400,"Daily hours for this job cannot exceed 24.");
  return replace(s,"jobs",jid,{...j,timeEntries:[...j.timeEntries,{on:d,hours:h,detail:str(detail,300,true)}]});
 }
 function invoice(s,jid){
  const j=find(s.jobs,jid);requireTrue(j.status==="Completed","Complete the job first.");requireTrue(!s.invoices.some(i=>i.jobId===jid),"Invoice draft already exists.");
  const q=find(s.quotes,j.quoteId);return add(s,"invoices",{id:id("INV",s.invoices),jobId:jid,status:"Draft",subtotal:q.subtotal,gst:q.gst,total:q.total});
 }

 const supplierFields={name:160,contact:120,email:160,phone:50,address:500,account:100,notes:1000};
 function supplierValues(v){const x=fieldsOf(v,supplierFields,["name"]);requireTrue(!x.email||/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x.email),"Enter a valid supplier email.");return x;}
 function saveSupplier(s,v,editId=""){
  const x=supplierValues(v);
  if(editId){find(s.suppliers,editId);return replace(s,"suppliers",editId,{id:editId,...x});}
  return add(s,"suppliers",{id:id("SUP",s.suppliers),...x});
 }
 function purchaseValues(s,v){
  const sup=find(s.suppliers,v.supplierId),orderDate=date(v.orderDate),expectedDate=v.expectedDate?date(v.expectedDate):"";
  requireTrue(!expectedDate||expectedDate>=orderDate,"Expected date cannot precede order date.");
  requireTrue(Array.isArray(v.lines)&&v.lines.length>0&&v.lines.length<=50,"Enter 1–50 order lines.");
  const seen=new Set();
  const lines=v.lines.map(l=>{
   const i=find(s.items,l.itemId);requireTrue(!seen.has(i.id),"Combine duplicate items into one purchase line.");seen.add(i.id);
   const quantity=amount(l.quantity,10000),unitCost=amount(l.unitCost);requireTrue(quantity>0,"Order quantity must be greater than zero.");
   return {itemId:i.id,sku:i.sku,description:i.name,quantity,unitCost,total:Math.round(quantity*unitCost/100)};
  });
  return {supplierId:sup.id,supplierSnapshot:supplierValues(sup),orderDate,expectedDate,reference:str(v.reference??"",200),notes:str(v.notes??"",1000),lines,...sums(lines)};
 }
 function savePurchase(s,v,editId=""){
  const data=purchaseValues(s,v);
  if(editId){const p=find(s.purchaseOrders,editId);requireTrue(p.status==="Draft","Only a draft purchase order may be edited.");return replace(s,"purchaseOrders",editId,{...p,...data});}
  return add(s,"purchaseOrders",{id:id("PO",s.purchaseOrders),...data,status:"Draft",orderedOn:null,orderReference:null,cancellation:null});
 }
 function orderPurchase(s,pid,on,reference){
  const p=find(s.purchaseOrders,pid);requireTrue(p.status==="Draft","Only a draft purchase order can be marked ordered.");
  const d=date(on);requireTrue(d>=p.orderDate,"Order date cannot precede draft date.");
  return replace(s,"purchaseOrders",pid,{...p,status:"Ordered",orderedOn:d,orderReference:str(reference,200,true)});
 }
 function received(s,pid,itemId){return s.purchaseReceipts.filter(r=>r.purchaseOrderId===pid).flatMap(r=>r.lines).filter(l=>l.itemId===itemId).reduce((n,l)=>n+l.quantity,0);}
 function receivePurchase(s,pid,reference,on,quantities,at){
  const p=find(s.purchaseOrders,pid);
  requireTrue(["Ordered","Partially received"].includes(p.status),"Only ordered or partially received purchase orders can be received.");
  const ref=str(reference,200,true),d=date(on);timestamp(at);requireTrue(d>=p.orderedOn,"Receipt date cannot precede order date.");
  requireTrue(!s.purchaseReceipts.some(r=>r.purchaseOrderId===pid&&r.reference.toLowerCase()===ref.toLowerCase()),"Delivery reference already recorded for this purchase order.");
  requireTrue(Array.isArray(quantities)&&quantities.length<=p.lines.length,"Invalid receipt lines.");
  const seen=new Set(),lines=[];
  for(const entry of quantities){
   const line=p.lines.find(l=>l.itemId===entry.itemId);requireTrue(line&&!seen.has(entry.itemId),"Invalid or duplicate receipt item.");seen.add(entry.itemId);
   const q=amount(entry.quantity,10000);if(!q)continue;
   requireTrue(q<=line.quantity-received(s,pid,line.itemId),"Receipt exceeds outstanding quantity.");
   lines.push({itemId:line.itemId,quantity:q,unitCost:line.unitCost});
  }
  requireTrue(lines.length,"Enter at least one positive receipt quantity.");
  const rid=id("GR",s.purchaseReceipts);
  let next=add(s,"purchaseReceipts",{id:rid,purchaseOrderId:pid,reference:ref,on:d,at,lines});
  for(const l of lines){next=movement(next,l.itemId,"Receipt",String(l.quantity/100),ref,at);const m=next.movements.at(-1);next=replace(next,"movements",m.id,{...m,purchaseOrderId:pid,purchaseReceiptId:rid,unitCost:l.unitCost});}
  const done=p.lines.every(l=>received(next,pid,l.itemId)===l.quantity);
  return replace(next,"purchaseOrders",pid,{...p,status:done?"Received":"Partially received"});
 }
 function cancelPurchase(s,pid,on,reason){
  const p=find(s.purchaseOrders,pid);requireTrue(["Draft","Ordered"].includes(p.status)&&!s.purchaseReceipts.some(r=>r.purchaseOrderId===pid),"Cannot cancel a purchase order with receipts.");
  const d=date(on);requireTrue(d>=(p.orderedOn||p.orderDate),"Invalid cancellation date.");
  return replace(s,"purchaseOrders",pid,{...p,status:"Cancelled",cancellation:{on:d,reason:str(reason,200,true)}});
 }
 function validatePurchasing(s){
  for(const sup of s.suppliers)supplierValues(sup);
  const receiptIds=new Set();
  for(const p of s.purchaseOrders){
   find(s.suppliers,p.supplierId);supplierValues(p.supplierSnapshot);date(p.orderDate);str(p.reference,200);str(p.notes,1000);
   if(p.expectedDate)requireTrue(date(p.expectedDate)>=p.orderDate,"Invalid expected date.");
   requireTrue(["Draft","Ordered","Partially received","Received","Cancelled"].includes(p.status)&&Array.isArray(p.lines)&&p.lines.length>0&&p.lines.length<=50,"Invalid purchase order.");
   const seen=new Set();
   for(const l of p.lines){find(s.items,l.itemId);requireTrue(!seen.has(l.itemId)&&exact(l.quantity,1000000)&&l.quantity>0&&exact(l.unitCost)&&l.total===Math.round(l.quantity*l.unitCost/100),"Invalid purchase line.");seen.add(l.itemId);str(l.sku,50,true);str(l.description,160,true);}
   const total=sums(p.lines);requireTrue(Object.keys(total).every(k=>total[k]===p[k]),"Invalid purchase order total.");
   if(p.orderedOn){requireTrue(date(p.orderedOn)>=p.orderDate,"Invalid ordered date.");str(p.orderReference,200,true);}
   else requireTrue(p.orderReference===null,"Unexpected order reference.");
   if(p.status==="Draft")requireTrue(p.orderedOn===null&&p.cancellation===null,"Invalid purchase draft.");
   else if(p.status==="Cancelled"){requireTrue(p.cancellation&&date(p.cancellation.on)>=(p.orderedOn||p.orderDate),"Invalid cancellation.");str(p.cancellation.reason,200,true);}
   else requireTrue(p.orderedOn&&p.cancellation===null,"Ordered reference required.");
   const rs=s.purchaseReceipts.filter(r=>r.purchaseOrderId===p.id);
   requireTrue(!["Draft","Cancelled"].includes(p.status)||rs.length===0,"Unexpected purchase receipt.");
   const refs=new Set();
   for(const r of rs){
    receiptIds.add(r.id);const ref=str(r.reference,200,true).toLowerCase();requireTrue(!refs.has(ref),"Duplicate delivery reference.");refs.add(ref);requireTrue(date(r.on)>=p.orderedOn,"Invalid receipt date.");timestamp(r.at);
    requireTrue(Array.isArray(r.lines)&&r.lines.length>0&&r.lines.length<=p.lines.length,"Invalid receipt lines.");
    const items=new Set();
    for(const l of r.lines){const pl=p.lines.find(x=>x.itemId===l.itemId);requireTrue(pl&&!items.has(l.itemId)&&exact(l.quantity,1000000)&&l.quantity>0&&l.unitCost===pl.unitCost,"Invalid received line.");items.add(l.itemId);
     const ms=s.movements.filter(m=>m.purchaseReceiptId===r.id&&m.itemId===l.itemId);requireTrue(ms.length===1&&ms[0].purchaseOrderId===p.id&&ms[0].kind==="Receipt"&&ms[0].delta===l.quantity&&ms[0].unitCost===l.unitCost&&ms[0].at===r.at,"Receipt and stock movement mismatch.");
    }
    requireTrue(s.movements.filter(m=>m.purchaseReceiptId===r.id).length===r.lines.length,"Unexpected receipt movement.");
   }
   const qty=p.lines.map(l=>[received(s,p.id,l.itemId),l.quantity]);
   requireTrue(qty.every(([got,wanted])=>got<=wanted),"Purchase order over-received.");
   if(["Ordered","Partially received","Received"].includes(p.status)){const expected=qty.every(([g,w])=>g===w)?"Received":qty.some(([g])=>g>0)?"Partially received":"Ordered";requireTrue(p.status===expected,"Purchase order status does not match receipts.");}
  }
  requireTrue(s.purchaseReceipts.every(r=>receiptIds.has(r.id)),"Orphan goods receipt.");
  for(const m of s.movements)if(m.purchaseReceiptId||m.purchaseOrderId)requireTrue(receiptIds.has(m.purchaseReceiptId)&&s.purchaseReceipts.some(r=>r.id===m.purchaseReceiptId&&r.purchaseOrderId===m.purchaseOrderId),"Orphan purchase movement.");
 }
 function seedInventory(s){
  const items=[["CAT6-305","Cat6 cable 305m","Networking","box","ADL-WH",8],["PSU-24V","24V power supply","Electrical","each","ADL-V01",4],["DIN-TERM","DIN rail terminal","Electrical","each","ADL-WH",120]];
  for(const [sku,name,category,unit,location,qty] of items){s=saveItem(s,{sku,name,category,unit,location,reorder:0});const i=s.items.at(-1);s=add(s,"movements",{id:id("M",s.movements),itemId:i.id,kind:"Opening",delta:qty*100,reference:"Original fictional inventory fixture",at:null,jobId:null,unitCost:null,unitSale:null});}
  return s;
 }
 function migrate(old){
  legacy.validate(old);
  let s={version:2,customers:old.customers.map(c=>({id:c.id,...customerValues(c)})),quotes:[],jobs:[],invoices:[],items:[],movements:[],suppliers:[],purchaseOrders:[],purchaseReceipts:[],employees:[],assetRecords:[],assetServices:[]};
  s.quotes=old.quotes.map(q=>{
   const lines=[];if(q.materials)lines.push({type:"Material",itemId:null,description:"Legacy materials",quantity:100,unitPrice:q.materials,total:q.materials});
   if(q.hours)lines.push({type:"Labour",itemId:null,description:"Legacy labour",quantity:q.hours,unitPrice:q.rate,total:q.labour});
   if(!lines.length)lines.push({type:"Service",itemId:null,description:"Legacy zero-value quote",quantity:100,unitPrice:0,total:0});
   return {...q,customerSnapshot:snapshot(find(s.customers,q.customerId)),siteAddress:"",issued:"",validUntil:"",reference:"",terms:"",lines,status:old.jobs.some(j=>j.quoteId===q.id)?"Accepted":"Draft",sentOn:null,approval:null,decline:null,legacy:true};
  });
  s.jobs=old.jobs.map(j=>({...j,status:j.status==="Scheduled"?"Awaiting scheduling":j.status,legacyStatus:j.status,scheduledDate:"",technician:"",instructions:"",notes:[],timeEntries:[],legacy:true}));
  s.invoices=old.invoices.map(i=>{const q=find(s.quotes,find(s.jobs,i.jobId).quoteId);return {...i,subtotal:q.subtotal,gst:q.gst,total:q.total};});
  return validate(seedInventory(s));
 }
 const initial=()=>migrate(legacy.initial());
 function validate(s){
  requireTrue(s&&s.version===2,"Unsupported demo data version.");
  if(s.suppliers===undefined&&s.purchaseOrders===undefined&&s.purchaseReceipts===undefined)s={...s,suppliers:[],purchaseOrders:[],purchaseReceipts:[]};
  if(s.employees===undefined)s={...s,employees:[]};
  if(s.assetRecords===undefined&&s.assetServices===undefined)s={...s,assetRecords:[],assetServices:[]};
  for(const [k,p] of [["customers","C"],["quotes","Q"],["jobs","WO"],["invoices","INV"],["items","P"],["movements","M"],["suppliers","SUP"],["purchaseOrders","PO"],["purchaseReceipts","GR"],["employees","EMP"],["assetRecords","AST"],["assetServices","ASV"]]){
   requireTrue(Array.isArray(s[k])&&s[k].every((r,i)=>r&&r.id===id(p,{length:i})),"Invalid "+k+" records.");
  }
  for(const c of s.customers)customerValues(c);
  for(const e of s.employees)employeeValues(e);
  const skus=new Set();
  for(const i of s.items){const x=fieldsOf(i,itemFields,["sku","name","unit","location"]);requireTrue(x.sku===i.sku.toUpperCase()&&!skus.has(i.sku),"Invalid/duplicate SKU.");skus.add(i.sku);if(i.supplierId)find(s.suppliers,i.supplierId);requireTrue((i.cost===null||exact(i.cost))&&(i.sale===null||exact(i.sale))&&exact(i.reorder),"Invalid stock prices or reorder quantity.");}
  for(const q of s.quotes){
   find(s.customers,q.customerId);customerValues(q.customerSnapshot);str(q.description,200,true);str(q.siteAddress,500);str(q.reference,120);str(q.terms,1000);
   requireTrue(typeof q.legacy==="boolean"&&states.includes(q.status)&&Array.isArray(q.lines)&&q.lines.length>0&&q.lines.length<=50,"Invalid quote.");
   if(q.issued)date(q.issued);else requireTrue(q.legacy,"Quote date missing.");
   if(q.validUntil)requireTrue(date(q.validUntil)>=q.issued,"Invalid validity date.");
   if(q.sentOn)requireTrue(date(q.sentOn)>=q.issued,"Invalid sent date.");
   for(const l of q.lines){requireTrue(["Material","Labour","Service"].includes(l.type)&&exact(l.quantity,1000000)&&l.quantity>0&&exact(l.unitPrice)&&l.total===Math.round(l.quantity*l.unitPrice/100),"Invalid quote line.");str(l.description,200,true);if(l.itemId!==null){find(s.items,l.itemId);requireTrue(l.type==="Material","Invalid stock-linked line.");}}
   const t=sums(q.lines);requireTrue(Object.keys(t).every(k=>t[k]===q[k]),"Invalid quote total.");
   if(q.status==="Draft")requireTrue(q.sentOn===null&&q.approval===null&&q.decline===null,"Invalid draft.");
   if(q.status==="Sent")requireTrue(q.sentOn&&q.approval===null&&q.decline===null,"Invalid sent quote.");
   if(q.status==="Accepted"){
    requireTrue(q.decline===null,"Invalid accepted quote.");
    if(q.approval){requireTrue(q.sentOn&&date(q.approval.on)>=q.sentOn&&(!q.validUntil||q.approval.on<=q.validUntil),"Invalid approval date.");str(q.approval.reference,200,true);}
    else requireTrue(q.legacy,"Customer approval required.");
   }
   if(q.status==="Declined"){requireTrue(q.sentOn&&q.decline&&q.approval===null&&date(q.decline.on)>=q.sentOn,"Invalid decline.");str(q.decline.reason,200,true);}
   if(q.status==="Superseded"){
    requireTrue(q.sentOn&&q.superseded&&q.approval===null&&q.decline===null&&date(q.superseded.on)>=q.sentOn,"Invalid superseded quote.");
    str(q.superseded.reason,200,true);const r=find(s.quotes,q.superseded.replacementId);
    requireTrue(s.quotes.indexOf(r)>s.quotes.indexOf(q)&&r.revisesQuoteId===q.id&&r.customerId===q.customerId&&r.issued>=q.superseded.on,"Invalid quotation revision link.");
   }else requireTrue(q.superseded==null,"Unexpected revision replacement.");
   if(q.revisesQuoteId){const parent=find(s.quotes,q.revisesQuoteId);requireTrue(parent.status==="Superseded"&&parent.superseded?.replacementId===q.id,"Orphan quotation revision.");}
  }
  const accepted=new Set();
  for(const j of s.jobs){const q=find(s.quotes,j.quoteId);requireTrue(q.status==="Accepted"&&!accepted.has(q.id)&&jobStates.includes(j.status)&&typeof j.legacy==="boolean","Invalid work order.");accepted.add(q.id);
   requireTrue(Array.isArray(j.notes)&&Array.isArray(j.timeEntries),"Invalid job details.");
   if(j.scheduledDate){date(j.scheduledDate);str(j.technician,160,true);requireTrue(!q.approval||j.scheduledDate>=q.approval.on,"Schedule cannot precede approval.");}
   else requireTrue(j.status==="Awaiting scheduling"||j.legacy,"Schedule required.");
   if(j.technicianId)find(s.employees,j.technicianId);
   str(j.instructions,1000);
   if(j.startedAt!=null){timestamp(j.startedAt);requireTrue(["In progress","Completed"].includes(j.status),"Unexpected job start.");}
   if(j.completion!=null){requireTrue(j.status==="Completed"&&date(j.completion.on)>=(q.approval?.on||""),"Invalid job completion.");str(j.completion.summary,1000,true);}
   else if(Object.hasOwn(j,"completion")&&!j.legacy)requireTrue(j.status!=="Completed","Completion summary required.");
   if(j.signOff!=null){requireTrue(j.status==="Completed"&&date(j.signOff.on)>=(j.completion?.on||q.approval?.on||""),"Invalid customer acknowledgement.");str(j.signOff.name,120,true);str(j.signOff.reference,200,true);str(j.signOff.notes,1000);}
   for(const n of j.notes){str(n.text,1000,true);timestamp(n.at);}
   const daily=new Map();for(const t of j.timeEntries){date(t.on);str(t.detail,300,true);requireTrue(exact(t.hours,2400)&&t.hours>0,"Invalid hours.");daily.set(t.on,(daily.get(t.on)||0)+t.hours);requireTrue(daily.get(t.on)<=2400,"Invalid daily hours.");}
  }
  requireTrue(s.quotes.every(q=>(q.status==="Accepted")===accepted.has(q.id)),"Accepted quote/job link missing.");
  const billed=new Set();
  for(const i of s.invoices){const j=find(s.jobs,i.jobId),q=find(s.quotes,j.quoteId);requireTrue(j.status==="Completed"&&!billed.has(j.id)&&i.status==="Draft"&&i.total===q.total&&i.subtotal===q.subtotal&&i.gst===q.gst,"Invalid invoice draft.");billed.add(j.id);}
  const balance=new Map();
  for(const m of s.movements){find(s.items,m.itemId);requireTrue(["Opening","Receipt","Issue","Adjustment in","Adjustment out","Job usage"].includes(m.kind)&&Number.isSafeInteger(m.delta)&&m.delta!==0&&Math.abs(m.delta)<=100000000,"Invalid stock movement.");requireTrue((m.delta>0)===["Opening","Receipt","Adjustment in"].includes(m.kind),"Invalid stock direction.");str(m.reference,200,true);requireTrue((m.unitCost===null||exact(m.unitCost))&&(m.unitSale===null||exact(m.unitSale)),"Invalid movement price snapshot.");
   if(m.kind==="Opening")requireTrue(m.at===null&&m.jobId===null,"Invalid opening movement.");else timestamp(m.at);
   if(m.kind==="Job usage"){const j=find(s.jobs,m.jobId);requireTrue(["In progress","Completed"].includes(j.status),"Invalid job usage.");}else requireTrue(m.jobId===null,"Unexpected job link.");
   const n=(balance.get(m.itemId)||0)+m.delta;requireTrue(Number.isSafeInteger(n)&&n>=0,"Negative stock.");balance.set(m.itemId,n);
  }
  validatePurchasing(s);validateAssets(s);
  return s;
 }
 return {initial,migrate,validate,saveCustomer,saveItem,stock,movement,saveQuote,send,approve,decline,revise,saveEmployee,saveAsset,serviceAsset,schedule,advance,complete,signOff,note,time,invoice,amount,sums,saveSupplier,savePurchase,orderPurchase,receivePurchase,cancelPurchase,received};
}
const NordekOps=operationsFactory(typeof module!=="undefined"&&module.exports?require("./core.js"):NordekCore);
if(typeof module!=="undefined")module.exports=NordekOps;
