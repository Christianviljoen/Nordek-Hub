"use strict";
function operationsFactory(legacy){
 "use strict";
 const fields={name:160,contact:120,email:160,phone:50,billingAddress:500,siteAddress:500,abn:30,notes:1000};
 const itemFields={sku:50,name:160,category:80,unit:30,location:100,supplier:160,notes:500};
 const states=["Draft","Sent","Accepted","Declined"];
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
  const x=itemValues(input);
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
  if(editId){const q=find(s.quotes,editId);requireTrue(q.status==="Draft","Only draft quotations can be edited.");return replace(s,"quotes",q.id,{...q,...data});}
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
  return add(updated,"jobs",{id:id("WO",s.jobs),quoteId:qid,status:"Awaiting scheduling",scheduledDate:"",technician:"",instructions:"",notes:[],timeEntries:[],legacy:false});
 }
 function decline(s,qid,on,reason){
  const q=find(s.quotes,qid);requireTrue(q.status==="Sent","Only sent quotations can be declined.");
  const d=date(on);requireTrue(d>=q.sentOn,"Decline date cannot precede sent date.");
  return replace(s,"quotes",qid,{...q,status:"Declined",decline:{on:d,reason:str(reason,200,true)}});
 }
 function schedule(s,jid,v){
  const j=find(s.jobs,jid);requireTrue(["Awaiting scheduling","Scheduled"].includes(j.status),"Only open unscheduled/scheduled work can be scheduled.");
  const scheduledDate=date(v.scheduledDate),q=find(s.quotes,j.quoteId);requireTrue(!q.approval||scheduledDate>=q.approval.on,"Schedule cannot precede customer approval.");const technician=str(v.technician,120,true),instructions=str(v.instructions??"",1000);
  return replace(s,"jobs",jid,{...j,status:"Scheduled",scheduledDate,technician,instructions});
 }
 function advance(s,jid){
  const j=find(s.jobs,jid);const next={"Scheduled":"In progress","In progress":"Completed"}[j.status];
  requireTrue(next,"Schedule the job before starting; completed jobs cannot be advanced.");
  return replace(s,"jobs",jid,{...j,status:next});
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
 function seedInventory(s){
  const items=[["CAT6-305","Cat6 cable 305m","Networking","box","ADL-WH",8],["PSU-24V","24V power supply","Electrical","each","ADL-V01",4],["DIN-TERM","DIN rail terminal","Electrical","each","ADL-WH",120]];
  for(const [sku,name,category,unit,location,qty] of items){s=saveItem(s,{sku,name,category,unit,location,reorder:0});const i=s.items.at(-1);s=add(s,"movements",{id:id("M",s.movements),itemId:i.id,kind:"Opening",delta:qty*100,reference:"Original fictional inventory fixture",at:null,jobId:null,unitCost:null,unitSale:null});}
  return s;
 }
 function migrate(old){
  legacy.validate(old);
  let s={version:2,customers:old.customers.map(c=>({id:c.id,...customerValues(c)})),quotes:[],jobs:[],invoices:[],items:[],movements:[]};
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
  for(const [k,p] of [["customers","C"],["quotes","Q"],["jobs","WO"],["invoices","INV"],["items","P"],["movements","M"]]){
   requireTrue(Array.isArray(s[k])&&s[k].every((r,i)=>r&&r.id===id(p,{length:i})),"Invalid "+k+" records.");
  }
  for(const c of s.customers)customerValues(c);
  const skus=new Set();
  for(const i of s.items){const x=fieldsOf(i,itemFields,["sku","name","unit","location"]);requireTrue(x.sku===i.sku.toUpperCase()&&!skus.has(i.sku),"Invalid/duplicate SKU.");skus.add(i.sku);requireTrue((i.cost===null||exact(i.cost))&&(i.sale===null||exact(i.sale))&&exact(i.reorder),"Invalid stock prices or reorder quantity.");}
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
  }
  const accepted=new Set();
  for(const j of s.jobs){const q=find(s.quotes,j.quoteId);requireTrue(q.status==="Accepted"&&!accepted.has(q.id)&&jobStates.includes(j.status)&&typeof j.legacy==="boolean","Invalid work order.");accepted.add(q.id);
   requireTrue(Array.isArray(j.notes)&&Array.isArray(j.timeEntries),"Invalid job details.");
   if(j.scheduledDate){date(j.scheduledDate);str(j.technician,120,true);}
   else requireTrue(j.status==="Awaiting scheduling"||j.legacy,"Schedule required.");
   str(j.instructions,1000);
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
  return s;
 }
 return {initial,migrate,validate,saveCustomer,saveItem,stock,movement,saveQuote,send,approve,decline,schedule,advance,note,time,invoice,amount,sums};
}
const NordekOps=operationsFactory(typeof module!=="undefined"&&module.exports?require("./core.js"):NordekCore);
if(typeof module!=="undefined")module.exports=NordekOps;
