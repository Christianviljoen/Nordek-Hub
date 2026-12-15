"use strict";
const api=require("../assets/core.js");
function test(api){
  let count=0;
  function eq(a,b){if(a!==b)throw Error("Expected "+b+", got "+a);count++;}
  function reject(fn){let failed=false;try{fn();}catch{failed=true;}eq(failed,true);}
  eq(api.price("450","4","120").total,102300);
  eq(api.price("0.05","0","0").gst,1);
  eq(api.price("0","0.01","0.50").labour,1);
  eq(api.price("0","0","0").total,0);
  for(const x of ["","-1","1.001","1e3","Infinity","1000001"])reject(()=>api.price(x,0,0));
  let s=api.initial();
  reject(()=>api.customer(s," "));
  s=api.customer(s,"Fictional Test");eq(s.customers[1].id,"C-002");
  reject(()=>api.quote(s,"bad","Network",450,4,120));
  s=api.quote(s,"C-002","Network",450,4,120);eq(s.quotes[0].total,102300);
  s=api.accept(s,"Q-001");eq(s.jobs[0].status,"Scheduled");
  reject(()=>api.accept(s,"Q-001"));reject(()=>api.invoice(s,"WO-001"));
  s=api.advance(s,"WO-001");eq(s.jobs[0].status,"In progress");
  s=api.advance(s,"WO-001");eq(s.jobs[0].status,"Completed");reject(()=>api.advance(s,"WO-001"));
  s=api.invoice(s,"WO-001");eq(s.invoices[0].status,"Draft");reject(()=>api.invoice(s,"WO-001"));
  eq(api.validate(JSON.parse(JSON.stringify(s))).invoices.length,1);
  reject(()=>api.validate({...s,version:2}));
  reject(()=>api.validate({...s,quotes:[{...s.quotes[0],total:0}]}));
  reject(()=>api.validate({...s,jobs:[{...s.jobs[0],quoteId:"bad"}]}));
  return count;
}
console.log(test(api)+" assertions passed");
