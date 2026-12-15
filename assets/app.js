"use strict";
(() => {
 const api=NordekCore,key="nordek.demo.v1",get=id=>document.getElementById(id);
 const money=v=>new Intl.NumberFormat("en-AU",{style:"currency",currency:"AUD"}).format(v/100);
 const node=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
 const read=()=>{const raw=localStorage.getItem(key);return api.validate(raw===null?api.initial():JSON.parse(raw));};
 function msg(text,error=false){get("demo-message").textContent=text;get("demo-message").classList.toggle("error",error);}
 function change(fn,text){try{const s=api.validate(fn(read()));localStorage.setItem(key,JSON.stringify(s));render(s);msg(text);return true;}catch(e){msg("Not saved: "+e.message,true);return false;}}
 function button(label,fn,asset){const b=node("button");b.type="button";if(asset){const img=node("img");img.className="action-icon";img.src="assets/icons/actions/"+asset+".svg";img.alt="";img.width=24;img.height=24;b.append(img);}b.append(node("span",label));b.addEventListener("click",fn);return b;}
 function table(id,headers,rows){
  const root=get(id);root.replaceChildren();
  if(!rows.length){root.append(node("p","No demo records yet."));return;}
  const wrap=node("div"),t=node("table"),head=node("thead"),hr=node("tr"),body=node("tbody");wrap.className="scroll";
  headers.forEach(h=>{const th=node("th",h);th.scope="col";hr.append(th);});head.append(hr);
  for(const row of rows){const tr=node("tr");for(const v of row){const td=node("td");if(v instanceof Node)td.append(v);else td.textContent=v;tr.append(td);}body.append(tr);}
  t.append(head,body);wrap.append(t);root.append(wrap);
 }
 function render(s){
  const name=id=>s.customers.find(c=>c.id===id).name;
  const quote=id=>s.quotes.find(q=>q.id===id);
  for(const f of document.querySelectorAll(".quote-form")){
   const select=f.elements.customer,previous=select.value;
   select.replaceChildren(new Option("Select fictional customer",""));
   s.customers.forEach(c=>select.add(new Option(c.name,c.id)));
   if(s.customers.some(c=>c.id===previous))select.value=previous;
  }
  table("customers-data",["ID","Customer"],s.customers.map(c=>[c.id,c.name]));
  for(const p of ["hub","field"]){
   table(p+"-quotes",["Quote","Customer","Description","Total incl. GST","Action"],s.quotes.map(q=>[q.id,name(q.customerId),q.description,money(q.total),s.jobs.some(j=>j.quoteId===q.id)?"Accepted":button("Accept & create job",()=>change(x=>api.accept(x,q.id),"Demo work order created."),"check")]));
   table(p+"-jobs",["Job","Quote","Customer","Description","Status","Action"],s.jobs.map(j=>{
    const q=quote(j.quoteId),hasInvoice=s.invoices.some(i=>i.jobId===j.id);
    const a=j.status==="Completed"?(hasInvoice?"Draft created":button("Create invoice draft",()=>change(x=>api.invoice(x,j.id),"Invoice draft created."),"add")):button(j.status==="Scheduled"?"Start job":"Complete job",()=>change(x=>api.advance(x,j.id),"Job status updated."),j.status==="Scheduled"?"start":"check");
    return [j.id,q.id,name(q.customerId),q.description,j.status,a];
   }));
   table(p+"-invoices",["Draft","Work order","Customer","Total incl. GST","Status"],s.invoices.map(i=>{const q=quote(s.jobs.find(j=>j.id===i.jobId).quoteId);return [i.id,i.jobId,name(q.customerId),money(q.total),"Draft only"];}));
  }
  const counts={customers:s.customers.length,quotes:s.quotes.length,jobs:s.jobs.filter(j=>j.status!=="Completed").length,invoices:s.invoices.length};
  for(const [key,value] of Object.entries(counts))get("summary-"+key).textContent=String(value);
  get("workflow-stats").textContent=counts.customers+" demo customers | "+counts.quotes+" quotations | "+counts.jobs+" open jobs | "+counts.invoices+" invoice drafts";
 }
 function sync(){try{render(read());}catch(e){for(const key of ["customers","quotes","jobs","invoices"])get("summary-"+key).textContent="—";get("workflow-stats").textContent="Demo counts unavailable";msg("Storage unavailable or invalid: "+e.message+". No records overwritten.",true);}}
 get("customer-form").addEventListener("submit",e=>{e.preventDefault();const f=e.currentTarget;if(change(s=>api.customer(s,f.elements.customerName.value),"Fictional customer saved."))f.reset();});
 for(const f of document.querySelectorAll(".quote-form")){
  const update=()=>{try{const q=api.price(f.elements.materials.value,f.elements.hours.value,f.elements.rate.value);f.querySelector("output").textContent="Subtotal "+money(q.subtotal)+" | GST "+money(q.gst)+" | Total "+money(q.total);}catch(e){f.querySelector("output").textContent=e.message;}};
  f.addEventListener("input",update);
  f.addEventListener("submit",e=>{e.preventDefault();const v=f.elements;if(change(s=>api.quote(s,v.customer.value,v.description.value,v.materials.value,v.hours.value,v.rate.value),"Demo quotation saved.")){f.reset();update();}});
  update();
 }
 window.addEventListener("storage",e=>{if(e.key===key||e.key===null)sync();});
 sync();
})();