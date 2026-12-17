"use strict";
function catalogueFactory(base){
 "use strict";
 const types=["Non-stock item","Labour","Service","Consumable","Equipment usage","Subcontract"];
 const modes=["Fixed","Measured","Markup","Margin"],presentations=["Grouped","Lump sum"];
 const req=(ok,msg)=>{if(!ok)throw Error(msg);};
 const find=(a,id)=>{const v=a.find(x=>x.id===id);req(v,"Record not found: "+id);return v;};
 const str=(v,max,required=false)=>{req(typeof v==="string"&&v.trim().length<=max&&(!required||v.trim()),"Enter "+(required?"1–":"up to ")+max+" characters.");return v.trim();};
 const id=(prefix,rows)=>prefix+"-"+String(rows.length+1).padStart(3,"0");
 const add=(s,k,x)=>({...s,[k]:[...s[k],x]});
 const replace=(s,k,i,x)=>({...s,[k]:s[k].map(v=>v.id===i?x:v)});
 const validNum=(n,max=100000000)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
 const money=v=>v==null||v===""?null:base.amount(v);
 const qty=(v,max=10000)=>{const n=base.amount(v,max);req(n>0,"Quantity must be greater than zero.");return n;};
 const clone=v=>JSON.parse(JSON.stringify(v));
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const textList=v=>{req(Array.isArray(v)&&v.length>=1&&v.length<=30,"Enter 1–30 scope tasks.");return v.map(x=>str(x,300,true));};
 function resourceValues(v){
  req(types.includes(v.type),"Select a catalogue resource type.");
  return {code:str(v.code,50,true).toUpperCase(),name:str(v.name,160,true),type:v.type,unit:str(v.unit,30,true),cost:money(v.cost),sale:money(v.sale),notes:str(v.notes??"",500),active:v.active!==false};
 }
 function referenced(s,sourceId){
  return s.packages.some(p=>p.components.some(c=>c.sourceId===sourceId))||
   s.quotes.some(q=>q.lines.some(l=>l.itemId===sourceId||l.resourceSnapshot?.sourceId===sourceId||l.packageSnapshot?.components.some(c=>c.sourceId===sourceId)))||
   s.jobs.some(j=>j.timeEntries.some(t=>t.costResource?.sourceId===sourceId)||(j.resourceUsage??[]).some(r=>r.resourceSnapshot.sourceId===sourceId));
 }
 function saveItem(s,v,editId=""){
  if(editId){const old=find(s.items,editId);
   if(old.unit!==String(v.unit??"").trim())req(!s.movements.some(m=>m.itemId===editId)&&!referenced(s,editId),"Stock unit is locked once used in a movement, quote or package. Create a new SKU for a different unit.");
  }
  return base.saveItem(s,v,editId);
 }
 function saveResource(s,v,editId=""){
  const x=resourceValues(v);
  req(!s.resources.some(r=>r.code===x.code&&r.id!==editId),"Resource code already exists.");
  if(editId){const old=find(s.resources,editId);req(!referenced(s,editId)||(old.unit===x.unit&&old.type===x.type),"Resource type and unit are locked once referenced. Create a new resource for a different type or unit.");return replace(s,"resources",editId,{id:editId,...x});}
  return add(s,"resources",{id:id("R",s.resources),...x});
 }
 function source(s,sourceId,active=true){
  if(sourceId.startsWith("P-")){const i=find(s.items,sourceId);return {sourceId,name:i.name,code:i.sku,type:"Stock item",unit:i.unit,cost:i.cost,sale:i.sale};}
  const r=find(s.resources,sourceId);req(!active||r.active,"Resource is inactive: "+r.code);
  return {sourceId,name:r.name,code:r.code,type:r.type,unit:r.unit,cost:r.cost,sale:r.sale};
 }
 function packageValues(s,v){
  req(["BOM","Service package"].includes(v.kind),"Select BOM or service package.");
  req(modes.includes(v.mode),"Select a pricing method.");
  const baseMeasure=qty(v.baseMeasure),rate=base.amount(v.rate,v.mode==="Markup"?1000:v.mode==="Margin"?99.99:1000000);
  req(v.mode!=="Margin"||rate<10000,"Margin must be below 100%.");
  req(Array.isArray(v.components)&&v.components.length>0&&v.components.length<=50,"Enter 1–50 resource components.");
  const components=v.components.map(c=>{
   source(s,c.sourceId);req(["Fixed","Proportional"].includes(c.basis),"Select resource scaling.");
   return {sourceId:c.sourceId,quantity:qty(c.quantity),basis:c.basis};
  });
  return {code:str(v.code,50,true).toUpperCase(),name:str(v.name,160,true),kind:v.kind,unit:str(v.unit,30,true),baseMeasure,mode:v.mode,rate,scope:textList(v.scope),components};
 }
 function latest(s,p){return !s.packages.some(x=>x.code===p.code&&x.revision>p.revision);}
 function savePackage(s,v,previousId=""){
  const x=packageValues(s,v);let revision=1;
  if(previousId){
   const p=find(s.packages,previousId);req(latest(s,p),"Revise the latest package version.");req(p.code===x.code&&p.kind===x.kind,"A revision retains its code and kind.");
   revision=p.revision+1;
  }else req(!s.packages.some(p=>p.code===x.code),"Package code already exists.");
  return add(s,"packages",{id:id("PKG",s.packages),revision,...x});
 }
 function calcPackage(def,measurement,resources){
  const components=def.components.map((c,i)=>{
   const r=resources[i];req(r&&r.sourceId===c.sourceId,"Invalid resource snapshot.");
   const quantity=c.basis==="Fixed"?c.quantity:Math.round(c.quantity*measurement/def.baseMeasure);
   req(validNum(quantity,1000000)&&quantity>0,"Scaled resource quantity is outside the 0.01–10,000 range.");
   const cost=r.cost===null?null:Math.round(quantity*r.cost/100);
   return {...r,basis:c.basis,baseQuantity:c.quantity,quantity,extendedCost:cost};
  });
  const knownCost=components.reduce((n,c)=>n+(c.extendedCost??0),0);
  req(validNum(knownCost,10100000000),"Package cost exceeds demo limit.");
  const estimatedCost=components.some(c=>c.extendedCost===null)?null:knownCost;
  let sale;
  if(def.mode==="Fixed")sale=def.rate;
  if(def.mode==="Measured")sale=Math.round(def.rate*measurement/100);
  if(def.mode==="Markup"||def.mode==="Margin"){
   req(estimatedCost!==null,"Enter all component costs before using cost-based pricing.");
   sale=def.mode==="Markup"?Math.round(estimatedCost*(10000+def.rate)/10000):Math.round(estimatedCost*10000/(10000-def.rate));
  }
  req(validNum(sale),"Package selling price exceeds the $1,000,000 line limit.");
  return {definition:clone(def),measurement,components,knownCost,estimatedCost,sale};
 }
 function previewPackage(s,packageId,measurement,previous=null){
  const def=find(s.packages,packageId);
  const m=qty(measurement);
  const resources=previous&&previous.definition.id===def.id
   ?previous.components.map(({sourceId,name,code,type,unit,cost,sale})=>({sourceId,name,code,type,unit,cost,sale}))
   :def.components.map(c=>source(s,c.sourceId));
  return calcPackage(def,m,resources);
 }
 function singleSnapshot(s,sourceId,previous){
  return previous?.sourceId===sourceId?clone(previous):source(s,sourceId);
 }
 function saveQuote(s,v,editId=""){
  const existing=editId?find(s.quotes,editId):null;
  req(Array.isArray(v.lines),"Enter quote lines.");
  const details=v.lines.map(l=>{
   const old=existing&&Number.isInteger(l.snapshotIndex)?existing.lines[l.snapshotIndex]:null;
   if(l.packageId){
    const pack=previewPackage(s,l.packageId,l.measurement,old?.packageSnapshot);
    const packageOverride=l.sellingOverride==null||l.sellingOverride===""?null:{amount:base.amount(l.sellingOverride),reason:str(l.overrideReason??"",200,true)};
    return {input:{type:"Service",itemId:"",description:pack.definition.name,quantity:"1",unitPrice:String((packageOverride?.amount??pack.sale)/100)},meta:{packageSnapshot:pack,packageOverride}};
   }
   if(l.resourceId){
    const r=singleSnapshot(s,l.resourceId,old?.resourceSnapshot);
    req(r.type!=="Stock item","Use a stock item line for inventory.");
    return {input:{type:r.type==="Labour"?"Labour":"Service",itemId:"",description:l.description,quantity:l.quantity,unitPrice:l.unitPrice},meta:{resourceSnapshot:r}};
   }
   const meta=l.itemId?{resourceSnapshot:singleSnapshot(s,l.itemId,old?.resourceSnapshot)}:{};
   return {input:l,meta};
  });
  const presentation=v.presentation??existing?.presentation??"Grouped";req(presentations.includes(presentation),"Select quotation presentation.");
  const next=base.saveQuote(s,{...v,lines:details.map(d=>d.input)},editId);
  const q=editId?find(next.quotes,editId):next.quotes.at(-1);
  return replace(next,"quotes",q.id,{...q,presentation,lines:q.lines.map((l,i)=>({...l,...details[i].meta}))});
 }
 function revise(s,qid,on,reason){
  const next=base.revise(s,qid,on,reason),q=next.quotes.at(-1),old=find(s.quotes,qid);
  return replace(next,"quotes",q.id,{...q,presentation:old.presentation??"Grouped"});
 }
 function quotePlan(q){
  const tasks=[],requirements=[];
  for(const [index,l] of q.lines.entries()){
   if(l.packageSnapshot){
    const p=l.packageSnapshot;for(const [i,task] of p.definition.scope.entries())tasks.push({id:(index+1)+"."+(i+1),line:index+1,task});
    for(const c of p.components)requirements.push({line:index+1,sourceId:c.sourceId,code:c.code,name:c.name,type:c.type,unit:c.unit,quantity:c.quantity,unitCost:c.cost,extendedCost:c.extendedCost});
   }else{
    tasks.push({id:(index+1)+".1",line:index+1,task:l.description});
    const r=l.resourceSnapshot;
    requirements.push({line:index+1,sourceId:r?.sourceId??null,code:r?.code??"",name:l.description,type:r?.type??l.type,unit:r?.unit??(l.type==="Labour"?"hour":"unit"),quantity:l.quantity,unitCost:r?.cost??null,extendedCost:r?.cost==null?null:Math.round(l.quantity*r.cost/100)});
   }
  }
  const knownCost=requirements.reduce((n,r)=>n+(r.extendedCost??0),0),estimatedCost=requirements.some(r=>r.extendedCost===null)?null:knownCost;
  return {tasks,requirements,knownCost,estimatedCost,estimatedProfit:estimatedCost===null?null:q.subtotal-estimatedCost,estimatedMargin:estimatedCost===null||q.subtotal===0?null:(q.subtotal-estimatedCost)/q.subtotal*100};
 }
 function customerView(q){
  const lines=q.lines.map(l=>l.packageSnapshot?{description:l.packageSnapshot.definition.name,measurement:String(l.packageSnapshot.measurement/100)+" "+l.packageSnapshot.definition.unit,scope:[...l.packageSnapshot.definition.scope],amount:l.total}:{description:l.description,measurement:String(l.quantity/100)+" "+(l.resourceSnapshot?.unit??(l.type==="Labour"?"hour":"unit")),scope:[],unitPrice:l.unitPrice,amount:l.total});
  return {id:q.id,customer:q.customerSnapshot.name,contact:q.customerSnapshot.contact,billingAddress:q.customerSnapshot.billingAddress,description:q.description,site:q.siteAddress,issued:q.issued,validUntil:q.validUntil,reference:q.reference,terms:q.terms,presentation:q.presentation??"Grouped",lines:lines.map(l=>q.presentation==="Lump sum"?{description:l.description,measurement:l.measurement,scope:l.scope}:l),subtotal:q.subtotal,gst:q.gst,total:q.total};
 }
 function approve(s,qid,on,reference){
  const next=base.approve(s,qid,on,reference),j=next.jobs.at(-1);
  return replace(next,"jobs",j.id,{...j,taskProgress:[]});
 }
 function setTask(s,jid,taskId,done,at){
  const j=find(s.jobs,jid);req(j.status==="In progress","Start the work order before updating tasks.");
  req(typeof done==="boolean"&&typeof at==="string"&&Number.isFinite(Date.parse(at))&&new Date(at).toISOString()===at,"Invalid task event.");
  req(quotePlan(find(s.quotes,j.quoteId)).tasks.some(t=>t.id===taskId),"Task does not belong to this job.");
  const progress=(j.taskProgress??[]).filter(t=>t.id!==taskId);
  return replace(s,"jobs",jid,{...j,taskProgress:[...progress,{id:taskId,done,at}]});
 }

 function workDate(v){
  req(typeof v==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(v),"Enter a valid work date.");
  const d=new Date(v+"T00:00:00Z");req(Number.isFinite(+d)&&d.toISOString().slice(0,10)===v,"Enter a valid work date.");return v;
 }
 function time(s,jid,on,hours,detail,resourceId="",override=""){
  const r=resourceId?source(s,resourceId):null;req(!r||(r.type==="Labour"&&r.unit.toLowerCase()==="hour"),"Select a labour resource measured in hours.");
  const costRate=override===""||override==null?r?.cost??null:base.amount(override);
  const next=base.time(s,jid,on,hours,detail),j=find(next.jobs,jid),entries=j.timeEntries.slice();
  entries[entries.length-1]={...entries.at(-1),costRate,costResource:r};
  return replace(next,"jobs",jid,{...j,timeEntries:entries});
 }
 function recordJobResource(s,jid,v){
  const j=find(s.jobs,jid);req(j.status==="In progress","Start the work order before recording other resources.");
  const r=source(s,v.resourceId);req(!["Labour","Stock item"].includes(r.type),"Use the labour or stock movement workflow instead.");
  const rows=j.resourceUsage??[],unitCost=v.override===""||v.override==null?r.cost:base.amount(v.override);
  return replace(s,"jobs",jid,{...j,resourceUsage:[...rows,{id:id("JR",rows),on:workDate(v.on),resourceSnapshot:r,quantity:qty(v.quantity),unitCost,detail:str(v.detail,300,true)}]});
 }
 function jobCosting(s,jid){
  const j=find(s.jobs,jid),q=find(s.quotes,j.quoteId),plan=quotePlan(q);
  const entries=[
   ...s.movements.filter(m=>m.jobId===jid&&m.kind==="Job usage").map(m=>({category:"Stock",cost:m.unitCost==null?null:Math.round(-m.delta*m.unitCost/100)})),
   ...j.timeEntries.map(t=>({category:"Labour",cost:t.costRate==null?null:Math.round(t.hours*t.costRate/100)})),
   ...(j.resourceUsage??[]).map(r=>({category:"Other resources",cost:r.unitCost===null?null:Math.round(r.quantity*r.unitCost/100)}))
  ];
  const categories=["Stock","Labour","Other resources"].map(category=>{
   const rows=entries.filter(x=>x.category===category);
   return {category,entries:rows.length,unknown:rows.filter(x=>x.cost===null).length,knownCost:rows.reduce((n,x)=>n+(x.cost??0),0)};
  });
  const knownCost=categories.reduce((n,x)=>n+x.knownCost,0),unknown=categories.reduce((n,x)=>n+x.unknown,0),recordedCost=unknown?null:knownCost;
  return {categories,knownCost,unknown,recordedCost,estimatedCost:plan.estimatedCost,variance:plan.estimatedCost===null||recordedCost===null?null:plan.estimatedCost-recordedCost};
 }
 function seed(s){
  const samples=[
   ["LAWN-LAB","Grounds labour","Labour","hour","45",""],
   ["MOWER","Mower / equipment usage","Equipment usage","hour","15",""],
   ["FUEL","Fuel and consumables allowance","Consumable","allowance","12",""],
   ["WASTE","Green waste disposal","Service","service","35",""],
   ["TRAVEL","Travel allowance","Service","allowance","25",""]
  ];
  for(const [code,name,type,unit,cost,sale] of samples)s=saveResource(s,{code,name,type,unit,cost,sale,notes:"Fictional catalogue example"});
  return savePackage(s,{code:"LAWN-COMPLETE",name:"Complete Lawn Maintenance",kind:"Service package",unit:"m²",baseMeasure:"500",mode:"Measured",rate:"0.65",scope:["Mowing of designated lawn areas","Edging along paths and garden boundaries","Collect and remove lawn clippings","Green waste disposal","Final site clean-up"],components:[{sourceId:"R-001",quantity:"2.5",basis:"Proportional"},{sourceId:"R-002",quantity:"2",basis:"Proportional"},{sourceId:"R-003",quantity:"1",basis:"Fixed"},{sourceId:"R-004",quantity:"1",basis:"Fixed"},{sourceId:"R-005",quantity:"1",basis:"Fixed"}]});
 }
 function upgrade(old){
  req(old&&old.version===2,"Expected v2 demonstration data.");
  const validated=base.validate(old);
  // Old stock-linked quotes have no historical cost snapshot. Preserve the existing
  // stock link and quantity; identify historical cost as unknown, never today's cost.
  const quotes=validated.quotes.map(q=>({...q,lines:q.lines.map(l=>l.itemId&&!l.resourceSnapshot?{...l,resourceSnapshot:{...source(validated,l.itemId),name:l.description.slice(0,160),cost:null,sale:null}}:l)}));
  return validate(seed({...validated,quotes,version:3,resources:[],packages:[]}));
 }
 const migrate=old=>upgrade(base.migrate(old)),initial=()=>upgrade(base.initial());
 function validateSource(r){
  req(r&&typeof r.sourceId==="string"&&["Stock item",...types].includes(r.type),"Invalid resource snapshot.");
  str(r.name,160,true);str(r.code,50,true);str(r.unit,30,true);
  req((r.cost===null||validNum(r.cost))&&(r.sale===null||validNum(r.sale)),"Invalid resource prices.");
 }
 function validate(s){
  req(s&&s.version===3,"Unsupported catalogue data version.");
  const v=base.validate({...s,version:2});s={...v,version:3};
  for(const [key,prefix] of [["resources","R"],["packages","PKG"]])req(Array.isArray(s[key])&&s[key].every((x,i)=>x&&x.id===id(prefix,{length:i})),"Invalid "+key+" records.");
  const codes=new Set(),versions=new Map();
  for(const r of s.resources){const x=resourceValues({...r,cost:r.cost===null?"":String(r.cost/100),sale:r.sale===null?"":String(r.sale/100)});req(same(x,{code:r.code,name:r.name,type:r.type,unit:r.unit,cost:r.cost,sale:r.sale,notes:r.notes,active:r.active})&&!codes.has(r.code),"Invalid resource.");codes.add(r.code);}
  for(const p of s.packages){
   const prev=versions.get(p.code);
   req(p.revision===(prev?prev.revision+1:1)&&(!prev||prev.kind===p.kind),"Invalid package version sequence.");
   const components=p.components.map(c=>({...c,quantity:String(c.quantity/100)}));
   // Inactive resources remain valid in historical definitions.
   const historical={...s,resources:s.resources.map(r=>({...r,active:true}))};
   const x=packageValues(historical,{...p,baseMeasure:String(p.baseMeasure/100),rate:String(p.rate/100),components});
   req(same(x,{code:p.code,name:p.name,kind:p.kind,unit:p.unit,baseMeasure:p.baseMeasure,mode:p.mode,rate:p.rate,scope:p.scope,components:p.components}),"Invalid package definition.");versions.set(p.code,p);
  }
  for(const q of s.quotes){
   req(q.presentation===undefined||presentations.includes(q.presentation),"Invalid quote presentation.");
   for(const l of q.lines){
    if(l.packageSnapshot){const p=l.packageSnapshot,def=find(s.packages,p.definition.id);
     req(same(def,p.definition)&&validNum(p.measurement,1000000)&&p.measurement>0,"Invalid package snapshot definition.");
     p.components.forEach(validateSource);
     const rebuilt=calcPackage(def,p.measurement,p.components.map(({sourceId,name,code,type,unit,cost,sale})=>({sourceId,name,code,type,unit,cost,sale})));
     if(l.packageOverride!=null){req(validNum(l.packageOverride.amount),"Invalid package price override.");str(l.packageOverride.reason,200,true);}
     const selling=l.packageOverride?.amount??p.sale;
     req(same(rebuilt,p)&&l.type==="Service"&&l.itemId===null&&l.quantity===100&&l.description===def.name&&l.unitPrice===selling&&l.total===selling&&!l.resourceSnapshot,"Invalid package quote line.");
    }
    if(l.packageOverride!=null)req(Boolean(l.packageSnapshot),"Package price override requires a package line.");
    if(l.resourceSnapshot){const r=l.resourceSnapshot;validateSource(r);const current=source(s,r.sourceId,false);req((current.type==="Stock item")===(r.type==="Stock item"),"Invalid quote resource category.");req(r.type==="Stock item"?l.itemId===r.sourceId:l.itemId===null,"Invalid quote resource link.");}
   }
  }
  for(const j of s.jobs){
   const tasks=quotePlan(find(s.quotes,j.quoteId)).tasks,seen=new Set();
   for(const t of j.timeEntries){
    if(t.costRate!==undefined)req(t.costRate===null||validNum(t.costRate),"Invalid actual labour rate.");
    if(t.costResource){validateSource(t.costResource);req(t.costResource.type==="Labour"&&t.costResource.unit.toLowerCase()==="hour"&&!t.costResource.sourceId.startsWith("P-"),"Invalid labour resource.");source(s,t.costResource.sourceId,false);}
   }
   if(j.resourceUsage!==undefined){
    req(Array.isArray(j.resourceUsage),"Invalid job resource usage.");
    for(const [i,r] of j.resourceUsage.entries()){
     req(["In progress","Completed"].includes(j.status)&&r.id===id("JR",{length:i}),"Invalid job resource record.");
     workDate(r.on);validateSource(r.resourceSnapshot);req(!["Labour","Stock item"].includes(r.resourceSnapshot.type)&&!r.resourceSnapshot.sourceId.startsWith("P-"),"Invalid job resource category.");source(s,r.resourceSnapshot.sourceId,false);
     req(validNum(r.quantity,1000000)&&r.quantity>0&&(r.unitCost===null||validNum(r.unitCost)),"Invalid actual resource quantity or cost.");str(r.detail,300,true);
    }
   }
   if(j.taskProgress!==undefined){req(Array.isArray(j.taskProgress),"Invalid task progress.");for(const t of j.taskProgress){req(!seen.has(t.id)&&tasks.some(x=>x.id===t.id)&&typeof t.done==="boolean"&&typeof t.at==="string"&&Number.isFinite(Date.parse(t.at))&&new Date(t.at).toISOString()===t.at&&["In progress","Completed"].includes(j.status),"Invalid task progress.");seen.add(t.id);}}
  }
  return s;
 }
 return {...base,initial,migrate,upgrade,validate,saveItem,saveResource,savePackage,latest,source,previewPackage,saveQuote,revise,approve,quotePlan,customerView,setTask,time,recordJobResource,jobCosting,types,modes,presentations};
}
const NordekCatalogue=catalogueFactory(typeof module!=="undefined"&&module.exports?require("./operations.js"):NordekOps);
if(typeof module!=="undefined")module.exports=NordekCatalogue;
