"use strict";
function coreFactory(){
  function num(v,max){
    const s=String(v).trim();
    if(!/^\d+(\.\d{1,2})?$/.test(s)||Number(s)>max)throw Error("Enter a non-negative number with up to two decimals, maximum "+max+".");
    const [a,b=""]=s.split(".");
    return Number(a)*100+Number(b.padEnd(2,"0"));
  }
  function clean(v,max){if(typeof v!=="string"||!v.trim()||v.trim().length>max)throw Error("Enter text between 1 and "+max+" characters.");return v.trim();}
  function price(m,h,r){
    const materials=num(m,1000000),hours=num(h,10000),rate=num(r,10000),labour=Math.round(hours*rate/100),subtotal=materials+labour,gst=Math.round(subtotal/10);
    return {materials,hours,rate,labour,subtotal,gst,total:subtotal+gst};
  }
  const initial=()=>({version:1,customers:[{id:"C-001",name:"Harbour Workshop (fictional)"}],quotes:[],jobs:[],invoices:[]});
  const id=(p,a)=>p+"-"+String(a.length+1).padStart(3,"0");
  const find=(a,i)=>{const v=a.find(x=>x.id===i);if(!v)throw Error("Record not found.");return v;};
  const append=(s,k,v)=>({...s,[k]:[...s[k],v]});
  function customer(s,name){return append(s,"customers",{id:id("C",s.customers),name:clean(name,100)});}
  function quote(s,c,desc,m,h,r){find(s.customers,c);return append(s,"quotes",{id:id("Q",s.quotes),customerId:c,description:clean(desc,200),...price(m,h,r)});}
  function accept(s,q){find(s.quotes,q);if(s.jobs.some(j=>j.quoteId===q))throw Error("Quote already accepted.");return append(s,"jobs",{id:id("WO",s.jobs),quoteId:q,status:"Scheduled"});}
  function advance(s,j){const job=find(s.jobs,j),next={"Scheduled":"In progress","In progress":"Completed"}[job.status];if(!next)throw Error("Job is already completed.");return {...s,jobs:s.jobs.map(x=>x.id===j?{...x,status:next}:x)};}
  function invoice(s,j){const job=find(s.jobs,j);if(job.status!=="Completed")throw Error("Complete the job first.");if(s.invoices.some(i=>i.jobId===j))throw Error("Invoice draft already exists.");return append(s,"invoices",{id:id("INV",s.invoices),jobId:j,status:"Draft"});}
  function validate(s){
    if(!s||s.version!==1)throw Error("Unsupported demo data version.");
    for(const [k,p] of [["customers","C"],["quotes","Q"],["jobs","WO"],["invoices","INV"]]){
      if(!Array.isArray(s[k])||!s[k].every((r,i)=>r&&r.id===id(p,{length:i})))throw Error("Invalid "+k+" records.");
    }
    for(const c of s.customers)clean(c.name,100);
    for(const q of s.quotes){find(s.customers,q.customerId);clean(q.description,200);const v=price(q.materials/100,q.hours/100,q.rate/100);if(!Object.keys(v).every(k=>v[k]===q[k]))throw Error("Invalid quotation amount.");}
    const quotes=new Set(),jobs=new Set();
    for(const j of s.jobs){find(s.quotes,j.quoteId);if(quotes.has(j.quoteId)||!["Scheduled","In progress","Completed"].includes(j.status))throw Error("Invalid work order.");quotes.add(j.quoteId);}
    for(const i of s.invoices){if(find(s.jobs,i.jobId).status!=="Completed"||jobs.has(i.jobId)||i.status!=="Draft")throw Error("Invalid invoice draft.");jobs.add(i.jobId);}
    return s;
  }
  return {initial,price,customer,quote,accept,advance,invoice,validate};
}
const NordekCore=coreFactory();
if(typeof module!=="undefined")module.exports=NordekCore;
