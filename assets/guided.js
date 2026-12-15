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
 function initialise(s){return {...s,photos:s.photos??[],exampleLoaded:s.exampleLoaded??false};}
 function validate(input){
  const s=initialise(base.validate(input));
  req(typeof s.exampleLoaded==="boolean"&&Array.isArray(s.photos)&&s.photos.length<=100,"Invalid example/evidence records.");
  for(const j of s.jobs)if(j.booking){req(j.technicianId&&j.scheduledDate&&j.status!=="Awaiting scheduling"&&clock(j.booking.end)>clock(j.booking.start),"Invalid reservation.");checkConflict(s,j);}
  let test={...s,photos:[]};
  for(const p of s.photos){const rebuilt=addPhoto(test,p);req(JSON.stringify(rebuilt.photos.at(-1))===JSON.stringify(p),"Invalid evidence record.");test=rebuilt;}
  return s;
 }
 function example(s,on,at){
  day(on);stamp(at);req(!s.exampleLoaded,"The guided example is already loaded.");
  // Append fictional records to the current state; no reset or overwrite.
  s=base.saveCustomer(s,{name:"DEMO – Adelaide Workshop",contact:"Demo site contact",email:"workshop@example.invalid",siteAddress:"Fictional workshop – Adelaide",notes:"Training records only."});
  const customerId=s.customers.at(-1).id;
  s=base.saveEmployee(s,{name:"DEMO – Alex Technician",role:"Technician",status:"Active",specialisation:"Service and maintenance"});
  const employeeId=s.employees.at(-1).id;
  const code=(prefix,rows,key)=>{let i=1;while(rows.some(x=>x[key]===prefix+i))i++;return prefix+i;};
  s=base.saveResource(s,{code:code("DEMO-HOUR-",s.resources,"code"),name:"Demo technician labour",type:"Labour",unit:"hour",cost:"60",sale:"120",notes:"Illustrative hourly pricing."});
  const resourceId=s.resources.at(-1).id;
  s=standardTask(s,{code:code("DEMO-PLUG-",s.packages,"code"),name:"Replace plug/socket fitting – standard task",resourceId,minutes:"15",scope:"Replace agreed fitting and record completion; licensed/authorised work only. Materials, call-out and testing allowances quoted separately."});
  const packageId=s.packages.at(-1).id;
  s=base.saveQuote(s,{customerId,description:"Demo – four fitting replacements",issued:on,siteAddress:"Fictional workshop",lines:[{packageId,measurement:"4"}]});
  const qid=s.quotes.at(-1).id;
  s=base.send(s,qid,on);s=base.approve(s,qid,on,"DEMO recorded customer go-ahead");const jid=s.jobs.at(-1).id;
  s=reserve(s,jid,{scheduledDate:on,technicianId:employeeId,startTime:"09:00",endTime:"10:00",instructions:"Training example: review scope, record before/after evidence and actual labour. No physical work authorised."});
  s=addPhoto(s,{quoteId:qid,jobId:jid,stage:"Before",caption:"Demo reference: original fitting condition",reference:"DEMO-BEFORE-01 (no image attached)",at});
  // Completed example to show invoice and evidence linkage.
  s=base.saveQuote(s,{customerId,description:"Demo – completed service inspection",issued:on,lines:[{resourceId,description:"Service inspection",quantity:"1",unitPrice:"120"}]});
  const q2=s.quotes.at(-1).id;s=base.send(s,q2,on);s=base.approve(s,q2,on,"DEMO customer authorisation");const j2=s.jobs.at(-1).id;
  s=reserve(s,j2,{scheduledDate:on,technicianId:employeeId,startTime:"07:30",endTime:"08:30",instructions:"Training example of a completed job."});
  s=base.advance(s,j2,at);s=base.time(s,j2,on,"1","Demo inspection",resourceId,"");s=base.setTask(s,j2,"1.1",true,at);
  s=addPhoto(s,{quoteId:q2,jobId:j2,stage:"Before",caption:"Demo reference: pre-service condition",reference:"DEMO-BEFORE-02 (no image attached)",at});
  s=addPhoto(s,{quoteId:q2,jobId:j2,stage:"After",caption:"Demo reference: post-service condition",reference:"DEMO-AFTER-02 (no image attached)",at});
  s=base.complete(s,j2,on,"Fictional inspection finished.");s=base.signOff(s,j2,on,"Demo contact","DEMO acknowledgement","");s=base.invoice(s,j2);
  return {...s,exampleLoaded:true};
 }
 return {...base,initial:()=>initialise(base.initial()),migrate:x=>initialise(base.migrate(x)),upgrade:x=>initialise(base.upgrade(x)),validate,reserve,suggestedMinutes,standardTask,addPhoto,photosFor,example};
}
const NordekGuided=guidedFactory(typeof module!=="undefined"&&module.exports?require("./catalogue.js"):NordekCatalogue);
if(typeof module!=="undefined")module.exports=NordekGuided;
