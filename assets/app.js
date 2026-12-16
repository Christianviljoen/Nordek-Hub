"use strict";
(() => {
 const api=NordekField, key="nordek.uat.v010.1", priorKey="nordek.uat.unused.v2", oldKey="nordek.uat.unused.v1";
 const get=id=>document.getElementById(id), money=v=>v==null?"Not set":new Intl.NumberFormat("en-AU",{style:"currency",currency:"AUD"}).format(v/100);
 const units=v=>String(v/100), fieldMoney=v=>v==null?"":(v/100).toFixed(2);
 const today=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");};
 const now=()=>new Date().toISOString();
 let state=null, inventoryTab='stock', fieldEmployee='', focusedJob='', flowEmployee='', flowVisit='', flowFocus=null, flowMaterialReviewed="", simpleMode="day", simpleTool="", simpleLegacy=typeof window.NORDEK_LEGACY_TEST!=="undefined"&&window.NORDEK_LEGACY_TEST===true;
 const activeEditors=new Map();
 const node=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined&&text!==null)e.textContent=String(text);if(cls)e.className=cls;return e;};
 const append=(root,...items)=>{root.append(...items.filter(x=>x!==null&&x!==undefined));return root;};
 function icon(name){const i=node("img",null,"action-icon");i.src="assets/icons/actions/"+name+".svg";i.alt="";i.width=24;i.height=24;return i;}
 function button(label,fn,asset="check",cls=""){const b=node("button",null,cls);b.type="button";append(b,icon(asset),node("span",label));b.addEventListener("click",fn);return b;}
 function link(label,route,asset="forward"){const a=node("a",null,"button-link");a.href="#"+route;return append(a,icon(asset),node("span",label));}
 function panel(title,...items){const p=node("div",null,"panel");if(title)p.append(node("h2",title));return append(p,...items);}
 function msg(text,error=false){get("demo-message").textContent=text;get("demo-message").classList.toggle("error",error);}
function testSeed(api,on,at){
 let s=api.training(api.example(api.initial(),on,at),at);
 const customers=[["Demo - Banksia Medical Centre","Demo reception"],["Demo - Wattle Engineering","Demo maintenance manager"],["Demo - Bluegum Property Services","Demo facilities coordinator"]];
 for(const [name,contact] of customers)s=api.saveCustomer(s,{name,contact,email:"contact@example.invalid",siteAddress:"Fictional Adelaide service site",notes:"Training only"});
 const ids=s.customers.slice(-3).map(c=>c.id);
 const products=[["TEST-FILTER","Replacement filter","each","22","45","6","24"],["TEST-CONNECT","Connector kit","each","8","18","10","40"],["TEST-CABLE","Service cable","metre","4","10","15","80"],["TEST-FUSE","Replacement fuse","each","2","6","10","50"],["TEST-SEAL","Seal kit","each","12","28","5","20"]];
 for(const [sku,name,unit,cost,sale,reorder,qty] of products){s=api.saveItem(s,{sku,name,unit,cost,sale,reorder,location:"DEMO STORE"});s=api.movement(s,s.items.at(-1).id,"Receipt",qty,"Fictional opening stock",at);}
 s=api.saveResource(s,{code:"TEST-CAL",name:"Equipment inspection service",type:"Service",unit:"each",cost:"45",sale:"95"});
 const service=s.resources.at(-1).id, labour=s.fieldTraining.resourceId, filter=s.items.find(i=>i.sku==="TEST-FILTER").id;
 s=api.savePackage(s,{code:"TEST-FILTER-SVC",name:"Filter replacement service",kind:"Service package",unit:"each",baseMeasure:"1",mode:"Measured",rate:"105",scope:["Replace filter and document service (simulation only)"],components:[{sourceId:filter,quantity:"1",basis:"Proportional"},{sourceId:labour,quantity:"0.5",basis:"Proportional"}]});
 const packageId=s.packages.at(-1).id;
 s=api.saveQuote(s,{customerId:ids[0],description:"Filter replacement and service",issued:on,lines:[{packageId,measurement:"2"}]});
 s=api.saveQuote(s,{customerId:ids[1],description:"Equipment inspection",issued:on,lines:[{resourceId:service,description:"Equipment inspection service",quantity:"2",unitPrice:"95"}]});
 let q=s.quotes.at(-1).id;s=api.send(s,q,on);s=api.approve(s,q,on,"Fictional test approval");
 s=api.reserve(s,s.jobs.at(-1).id,{scheduledDate:on,technicianId:s.fieldTraining.employeeId,startTime:"13:00",endTime:"14:00",instructions:"Simulation only."});
 s=api.saveQuote(s,{customerId:ids[2],description:"Workshop maintenance quotation",issued:on,lines:[{packageId:s.fieldTraining.packageId,measurement:"1"}]});q=s.quotes.at(-1).id;s=api.send(s,q,on);
 return api.validate(s);
}
 function read(){const raw=localStorage.getItem(key);if(raw!==null)return api.validate(JSON.parse(raw));const prior=localStorage.getItem(priorKey);if(prior!==null)return api.upgrade(JSON.parse(prior));const old=localStorage.getItem(oldKey);if(old!==null)return api.migrate(JSON.parse(old));const demo=testSeed(api,today(),now());localStorage.setItem(key,JSON.stringify(demo));return demo;}
 function write(fn,success){
  let next;
  try{next=api.validate(fn(read()));localStorage.setItem(key,JSON.stringify(next));}
  catch(e){msg("Not saved: "+e.message,true);return false;}
  state=next;
  try{render();msg(success);}
  catch(e){msg("Saved, but the display could not refresh: "+e.message+". Reload this page.",true);}
  return true;
 }
 function form(title,fields,onSubmit,opts={}){
  const f=node("form",null,"record-form"),grid=node("div",null,"form-grid"),controls={};
  const actions=node("div",null,"action-row"),feedback=node("p",null,"error");feedback.setAttribute("role","alert");
  for(const d of fields){
   const label=node("label",null,d.wide?"field-wide":""),caption=node("span",d.label+(d.required?" *":""));
   let input;
   if(d.type==="select"){input=node("select");for(const [value,text] of d.options||[])input.add(new Option(text,value));}
   else if(d.type==="textarea"){input=node("textarea");input.rows=3;}
   else{input=node("input");input.type=d.type||"text";}
   input.name=d.name;input.value=d.value??"";input.required=Boolean(d.required);if(d.type==="file"){input.accept=d.accept||"image/jpeg,image/png,image/webp";if(d.capture)input.setAttribute("capture",d.capture);}
   if(d.maxLength)input.maxLength=d.maxLength;
   if(d.type==="number"){input.min=d.min??"0";input.max=d.max??"1000000";input.step=d.step??"0.01";}
   if(d.readOnly)input.readOnly=true;
   if(d.disabled)input.disabled=true;
   if(d.onChange)input.addEventListener("change",()=>d.onChange(controls));
   controls[d.name]=input;append(label,caption,input);grid.append(label);
  }
  if(title)f.append(node("h3",title));
  f.append(grid);
  const extra=opts.extra?opts.extra(controls):null;if(extra)f.append(extra);
  const submit=button(opts.submit||"Save",()=>{},opts.asset||"save","button-primary");submit.type="submit";
  actions.append(submit);if(opts.cancel)actions.append(button("Cancel",opts.cancel,"close"));
  f.append(actions,feedback);
  f.addEventListener("submit",e=>{e.preventDefault();feedback.textContent="";try{const values=Object.fromEntries(Object.entries(controls).map(([k,v])=>[k,v.type==="file"?v.files?.[0]:v.value]));onSubmit(values);const status=get("demo-message").textContent;if(status.startsWith("Not saved:"))feedback.textContent=status;}catch(err){const text="Not saved: "+err.message;msg(text,true);feedback.textContent=text;}});
  return {element:f,controls};
 }
 function section(id){const r=get("ops-"+id);r.replaceChildren();activeEditors.delete(r);return r;}
 function editor(root,title,make){
  const existing=activeEditors.get(root);
  if(existing){existing.scrollIntoView({block:"nearest"});msg("Finish or close the open editor first.",true);return;}
  const p=panel(title);root.prepend(p);activeEditors.set(root,p);
  const close=()=>{p.remove();activeEditors.delete(root);};
  p.append(make(close));p.scrollIntoView({block:"nearest"});
 }
 function actionGroup(...items){return append(node("div",null,"row-actions"),...items);}
 function table(title,headers,rows,options={}){
  // Rows carry display values and search text; cap visible records, not stored records.
  const p=panel(title),bar=node("div",null,"table-toolbar"),search=node("input"),count=node("span",null,"result-count"),prev=button("Previous",()=>{page--;draw();},"back"),next=button("Next",()=>{page++;draw();},"forward"),content=node("div",null,"scroll");
  search.type="search";search.placeholder="Search records";search.setAttribute("aria-label","Search "+title);let page=0;const size=15;
  append(bar,search,count,prev,next);p.append(bar,content);
  function draw(){
   const term=search.value.trim().toLowerCase(),list=rows.filter(r=>r.search.toLowerCase().includes(term));
   const pages=Math.max(1,Math.ceil(list.length/size));page=Math.max(0,Math.min(page,pages-1));
   count.textContent=list.length+" records · "+(page+1)+"/"+pages;prev.disabled=page===0;next.disabled=page>=pages-1;
   content.replaceChildren();
   if(!list.length){content.append(node("p","No matching records."));return;}
   const t=node("table"),h=node("thead"),hr=node("tr"),body=node("tbody");
   for(const v of headers){const th=node("th",v);th.scope="col";hr.append(th);}h.append(hr);
   for(const row of list.slice(page*size,(page+1)*size)){const tr=node("tr");for(const v of row.cells){const td=node("td");if(v instanceof Node)td.append(v);else td.textContent=v??"";tr.append(td);}body.append(tr);}
   append(t,h,body);content.append(t);
  }
  search.addEventListener("input",()=>{page=0;draw();});draw();return p;
 }
 const row=(cells,search)=>({cells,search:search??cells.filter(v=>!(v instanceof Node)).join(" ")});
 const newest=a=>[...a].reverse();
 const customerFields=[["name","Customer / company name",160,true],["contact","Contact person",120],["email","Email",160],["phone","Phone",50],["abn","ABN (optional)",30],["billingAddress","Billing address",500],["siteAddress","Default service site",500],["notes","Customer notes",1000]];
 function customerForm(c,close){return form(c?"Edit "+c.id:"New customer",customerFields.map(([name,label,maxLength,required])=>({name,label,maxLength,required,value:c?.[name]??"",type:["billingAddress","siteAddress","notes"].includes(name)?"textarea":name==="email"?"email":name==="phone"?"tel":"text",wide:["billingAddress","siteAddress","notes"].includes(name)})),v=>write(s=>api.saveCustomer(s,v,c?.id||""),c?"Customer updated.":"Customer created."),{cancel:close}).element;}
 function customers(){
  const root=section("hub0");
  root.append(panel("Customer register",button("New customer",()=>editor(root,"Customer details",close=>customerForm(null,close)),"add","button-primary")));
  root.append(table("Customers",["ID","Customer","Contact","Phone / email","Service site","Actions"],newest(state.customers).map(c=>row([c.id,c.name,c.contact||"Not set",[c.phone,c.email].filter(Boolean).join(" / ")||"Not set",c.siteAddress||"Not set",button("View / edit",()=>editor(root,"Customer details",close=>customerForm(c,close)),"edit")],Object.values(c).join(" ")))));
 }
 const itemFields=[["sku","SKU",50,true],["name","Item description",160,true],["category","Category",80],["unit","Unit",30,true],["location","Stock location",100,true],["supplier","Supplier reference",160],["notes","Item notes",500]];
 function itemForm(i,close){const defs=itemFields.map(([name,label,maxLength,required])=>({name,label,maxLength,required,value:i?.[name]??"",wide:name==="notes",type:name==="notes"?"textarea":"text"}));
  defs.push({name:"supplierId",label:"Preferred supplier",type:"select",options:[["","Not assigned"],...state.suppliers.map(s=>[s.id,s.name])],value:i?.supplierId||""});
  defs.push({name:"cost",label:"Unit cost ex GST ($)",type:"number",value:fieldMoney(i?.cost)},{name:"sale",label:"Unit selling price ex GST ($)",type:"number",value:fieldMoney(i?.sale)},{name:"reorder",label:"Reorder level",type:"number",value:i?units(i.reorder):"0",required:true});
  return form(i?"Edit "+i.id:"New inventory item",defs,v=>write(s=>api.saveItem(s,v,i?.id||""),i?"Inventory item updated.":"Item created. Record a receipt to add stock."),{cancel:close}).element;
 }
 const itemOptions=()=>[["","Select item"],...state.items.map(i=>[i.id,i.sku+" · "+i.name+" ("+units(api.stock(state,i.id))+" "+i.unit+")"])];
 const jobOptions=(predicate)=>[["","Select work order"],...state.jobs.filter(predicate).map(j=>[j.id,j.id+" · "+quoteFor(j).description])];
 function stockForm(i,close,jobMode=false,receiptOnly=false){
  const defs=[{name:"itemId",label:"SKU / stock item",type:"select",required:true,options:itemOptions(),value:i?.id||""}];
  if(jobMode)defs.push({name:"jobId",label:"In-progress work order",type:"select",required:true,options:jobOptions(j=>j.status==="In progress"),value:focusedJob});
  if(!jobMode&&!receiptOnly)defs.push({name:"kind",label:"Movement",type:"select",required:true,options:["Receipt","Issue","Adjustment in","Adjustment out"].map(x=>[x,x])});
  defs.push({name:"quantity",label:"Quantity",type:"number",required:true,min:"0.01",value:"1"},{name:"reference",label:"Delivery, reason or job reference",required:true,maxLength:200,wide:true});
  return form(jobMode?"Record parts used":receiptOnly?"Record goods receipt":"Record stock movement",defs,v=>write(s=>api.movement(s,v.itemId,jobMode?"Job usage":receiptOnly?"Receipt":v.kind,v.quantity,v.reference,now(),jobMode?v.jobId:null),"Stock movement recorded."),{cancel:close,asset:"check"}).element;
 }
 function stockTable(root,edit=false,lowOnly=false){
  const list=state.items.filter(i=>!lowOnly||api.stock(state,i.id)<=i.reorder);
  return table(lowOnly?"At or below reorder level":"Inventory",["SKU","Description","Location","On hand","Reorder","Cost ex GST","Sell ex GST","Supplier",...(edit?["Actions"]:[])],list.map(i=>row([i.sku,i.name,i.location,units(api.stock(state,i.id))+" "+i.unit,units(i.reorder),money(i.cost),money(i.sale),[state.suppliers.find(s=>s.id===i.supplierId)?.name,i.supplier].filter(Boolean).join(" · ")||"Not set",...(edit?[actionGroup(button("Edit",()=>editor(root,"Item details",close=>itemForm(i,close)),"edit"),button("Movement",()=>editor(root,"Stock movement",close=>stockForm(i,close)),"add"))]:[])],Object.values(i).join(" "))));
 }
 function movementTable(items=state.movements){return table("Stock movement history",["ID","Date","SKU","Movement","Quantity","Job / PO","Reference","Cost at movement"],newest(items).map(m=>row([m.id,m.at?m.at.slice(0,10):"Opening",state.items.find(i=>i.id===m.itemId).sku,m.kind,(m.delta>0?"+":"")+units(m.delta),m.jobId||m.purchaseOrderId||"—",m.reference,money(m.unitCost)])));}
 function inventoryTabs(){
  const choices=[["stock","Stock items","ops-hub4"],["movements","Stock movements","ops-movements"],["catalogue","Labour & services","ops-catalogue"],["packages","BOMs & standard tasks","ops-packages"]];
  const root=get("inventory-tabs");root.replaceChildren();
  for(const [id,label,target] of choices){
   const b=button(label,()=>selectInventory(id),"forward");b.setAttribute("aria-pressed",String(inventoryTab===id));root.append(b);get(target).hidden=inventoryTab!==id;
  }
 }
 function selectInventory(id){inventoryTab=id;inventoryTabs();}
 function inventory(){
  const r=section("hub4"),m=section("movements");
  r.append(panel("Stock items",node("p","Products physically held in stock. Edit item details and prices here; quantities change only through movements."),button("New item",()=>editor(r,"Item details",close=>itemForm(null,close)),"add","button-primary")),stockTable(r,true));
  m.append(panel("Stock movements",node("p","Receipts, issues, adjustments and actual job consumption. This is the stock quantity history."),button("Stock movement",()=>editor(m,"Stock movement",close=>stockForm(null,close)),"add")),movementTable());
  const check=section("field3");check.append(stockTable(check));
  const usage=section("field2");usage.append(panel("Record parts against a job",node("p","Select the work order and the actual quantity used. Stock is deducted only when saved."),stockForm(null,null,true)),movementTable(state.movements.filter(m=>m.kind==="Job usage")));
  purchasing();returnJob(usage);
 }

 const supplierFields=[["name","Supplier name",160,true],["contact","Contact person",120],["email","Email",160],["phone","Phone",50],["account","Account reference",100],["address","Address",500],["notes","Notes",1000]];
 function supplierForm(sup,close){return form(sup?"Edit "+sup.id:"New supplier",supplierFields.map(([name,label,maxLength,required])=>({name,label,maxLength,required,value:sup?.[name]||"",wide:["address","notes"].includes(name),type:["address","notes"].includes(name)?"textarea":name==="email"?"email":name==="phone"?"tel":"text"})),v=>write(s=>api.saveSupplier(s,v,sup?.id||""),"Supplier saved."),{cancel:close}).element;}
 function purchaseForm(p,close){
  const root=node("div",null,"quote-lines"),total=node("output",null,"quote-total"),lines=[];
  function update(){try{const t=api.sums(lines.map(l=>({total:Math.round(api.amount(l.quantity.value,10000)*api.amount(l.unitCost.value)/100)})));total.textContent="Subtotal "+money(t.subtotal)+" · GST "+money(t.gst)+" · Total "+money(t.total);}catch{total.textContent="Enter valid quantities and costs.";}}
  function addLine(l={}){
   const entry=node("div",null,"purchase-line"),controls={};
   const defs=[{name:"itemId",label:"Stock item",options:itemOptions(),value:l.itemId||""},{name:"quantity",label:"Order quantity",value:l.quantity==null?"1":units(l.quantity),max:"10000"},{name:"unitCost",label:"Unit cost ex GST ($)",value:fieldMoney(l.unitCost),max:"1000000"}];
   for(const d of defs){const label=node("label"),input=node(d.options?"select":"input");input.name=d.name;if(d.options){for(const [v,t] of d.options)input.add(new Option(t,v));}else{input.type="number";input.step="0.01";input.min=d.name==="quantity"?"0.01":"0";input.max=d.max;}input.required=true;input.value=d.value;controls[d.name]=input;append(label,node("span",d.label),input);entry.append(label);input.addEventListener("input",update);}
   controls.itemId.addEventListener("change",()=>{const i=state.items.find(i=>i.id===controls.itemId.value);if(i)controls.unitCost.value=fieldMoney(i.cost);update();});
   entry.append(button("Remove line",()=>{if(lines.length===1){msg("A purchase order needs at least one line.",true);return;}lines.splice(lines.indexOf(controls),1);entry.remove();update();},"delete"));lines.push(controls);root.append(entry);update();
  }
  const f=form(p?"Edit "+p.id:"Prepare purchase order",[{name:"supplierId",label:"Supplier",type:"select",required:true,options:[["","Select supplier"],...state.suppliers.map(s=>[s.id,s.name])],value:p?.supplierId||""},{name:"orderDate",label:"Order date",type:"date",required:true,value:p?.orderDate||today()},{name:"expectedDate",label:"Expected delivery date",type:"date",value:p?.expectedDate||""},{name:"reference",label:"Internal reference",maxLength:200,value:p?.reference||""},{name:"notes",label:"Notes",type:"textarea",wide:true,maxLength:1000,value:p?.notes||""}],v=>{v.lines=lines.map(l=>Object.fromEntries(Object.entries(l).map(([k,x])=>[k,x.value])));write(s=>api.savePurchase(s,v,p?.id||""),"Purchase order draft saved.");},{cancel:close,submit:"Save purchase order",extra:()=>append(node("div",null,"quote-line-editor"),node("h3","Order lines"),root,button("Add line",()=>{if(lines.length<50)addLine();else msg("Maximum 50 lines.",true);},"add"),total)});
  (p?.lines||[{}]).forEach(addLine);return f.element;
 }
 function purchaseDetail(p){const r=node("div");append(r,node("h3",p.id+" · "+p.supplierSnapshot.name),node("p",p.status+" · Date "+p.orderDate+" · Expected "+(p.expectedDate||"Not set")),node("p","Supplier contact: "+(p.supplierSnapshot.contact||"Not set")+" · "+(p.supplierSnapshot.email||"No email")),node("p","Reference: "+(p.reference||"Not set")+" · "+p.notes),table("Purchase order lines",["SKU","Item","Ordered","Received","Outstanding","Unit cost ex GST"],p.lines.map(l=>{const got=api.received(state,p.id,l.itemId);return row([l.sku,l.description,units(l.quantity),units(got),units(l.quantity-got),money(l.unitCost)]);})),node("p","Total inc GST: "+money(p.total),"quote-total"));
  if(p.orderedOn)r.append(node("p","Marked ordered: "+p.orderedOn+" · "+p.orderReference));
  if(p.cancellation)r.append(node("p","Cancelled: "+p.cancellation.on+" · "+p.cancellation.reason));
  r.append(table("Goods receipts",["Receipt","Date","Delivery reference","Lines"],state.purchaseReceipts.filter(g=>g.purchaseOrderId===p.id).map(g=>row([g.id,g.on,g.reference,g.lines.length]))));return r;
 }
 function purchaseAction(root,p,mode){
  if(mode==="view")return editor(root,"Purchase order details",close=>append(node("div"),purchaseDetail(p),button("Close",close,"close")));
  if(mode==="edit")return editor(root,"Purchase order editor",close=>purchaseForm(p,close));
  if(mode==="receive")return editor(root,"Receive "+p.id,close=>{
   const remaining=p.lines.map(l=>({...l,remaining:l.quantity-api.received(state,p.id,l.itemId)})).filter(l=>l.remaining>0);
   const defs=[{name:"reference",label:"Delivery docket / reference",required:true,maxLength:200},{name:"on",label:"Receipt date",type:"date",required:true,value:today()},...remaining.map(l=>({name:"qty-"+l.itemId,label:l.sku+" · "+l.description+" (outstanding "+units(l.remaining)+")",type:"number",required:true,max:units(l.remaining),value:"0"}))];
   return append(node("div"),node("p","Record quantities physically received. Saving adds stock and updates the order; costs on the receipt are retained separately from item master prices."),form("",defs,v=>write(s=>api.receivePurchase(s,p.id,v.reference,v.on,remaining.map(l=>({itemId:l.itemId,quantity:v["qty-"+l.itemId]})),now()),"Goods receipt recorded and stock updated."),{cancel:close,submit:"Record goods receipt",asset:"check"}).element);
  });
  const ordered=mode==="order";
  editor(root,ordered?"Mark purchase order placed":"Cancel purchase order",close=>append(node("div"),node("p",p.id+" · "+p.supplierSnapshot.name+". "+(ordered?"Record an order already placed outside NORDEK. No email is sent.":"Cancellation is only allowed before any receipts.")),form("",[{name:"on",label:"Date",type:"date",value:today(),required:true},{name:"reference",label:ordered?"External order confirmation / reference":"Cancellation reason",required:true,maxLength:200,wide:true}],v=>write(s=>ordered?api.orderPurchase(s,p.id,v.on,v.reference):api.cancelPurchase(s,p.id,v.on,v.reference),ordered?"Purchase order marked ordered.":"Purchase order cancelled."),{cancel:close,submit:ordered?"Mark ordered":"Confirm cancellation"}).element));
 }
 function purchasing(){
  const r=section("hub5");
  r.append(panel("Procurement",actionGroup(button("New supplier",()=>editor(r,"Supplier details",close=>supplierForm(null,close)),"add"),button("New purchase order",()=>{if(!state.suppliers.length){msg("Create a supplier first.",true);return;}editor(r,"Purchase order editor",close=>purchaseForm(null,close));},"add","button-primary"))),
   table("Purchase orders",["PO","Supplier","Date","Expected","Status","Total inc GST","Actions"],newest(state.purchaseOrders).map(p=>row([p.id,p.supplierSnapshot.name,p.orderDate,p.expectedDate||"Not set",p.status,money(p.total),actionGroup(button("View",()=>purchaseAction(r,p,"view"),"info"),p.status==="Draft"?button("Edit",()=>purchaseAction(r,p,"edit"),"edit"):null,p.status==="Draft"?button("Mark ordered",()=>purchaseAction(r,p,"order"),"check"):null,["Ordered","Partially received"].includes(p.status)?button("Receive",()=>purchaseAction(r,p,"receive"),"add"):null,["Draft","Ordered"].includes(p.status)?button("Cancel order",()=>purchaseAction(r,p,"cancel"),"close"):null)]))),
   table("Supplier register",["ID","Supplier","Contact","Phone / email","Account","Actions"],newest(state.suppliers).map(s=>row([s.id,s.name,s.contact||"Not set",[s.phone,s.email].filter(Boolean).join(" / ")||"Not set",s.account||"Not set",button("Edit",()=>editor(r,"Supplier details",close=>supplierForm(s,close)),"edit")],Object.values(s).join(" ")))),
   stockTable(r,false,true),table("Goods receipt register",["ID","Purchase order","Date","Delivery reference","Lines"],newest(state.purchaseReceipts).map(g=>row([g.id,g.purchaseOrderId,g.on,g.reference,g.lines.length]))),
   panel("Standalone receipt",node("p","Use only for stock not received against a purchase order. Do not enter the same delivery twice."),stockForm(null,null,false,true)),movementTable(state.movements.filter(m=>m.kind==="Receipt")));
 }

 function catalogueSources(include=""){
  return [["","Select resource"],...state.items.map(i=>[i.id,i.sku+" · "+i.name+" ("+i.unit+")"]),...state.resources.filter(r=>r.active||r.id===include).map(r=>[r.id,r.code+" · "+r.name+" ("+r.unit+")"+(r.active?"":" (inactive)")])];
 }
 function resourceForm(r,close){
  return form(r?"Edit "+r.id:"New non-stock catalogue item",[{name:"code",label:"Catalogue code",required:true,maxLength:50,value:r?.code||""},{name:"name",label:"Resource / service name",required:true,maxLength:160,value:r?.name||""},{name:"type",label:"Resource type",type:"select",required:true,options:api.types.map(x=>[x,x]),value:r?.type||"Labour"},{name:"unit",label:"Unit (hour, each, allowance, m²)",required:true,maxLength:30,value:r?.unit||""},{name:"cost",label:"Internal unit cost ex GST ($)",type:"number",value:fieldMoney(r?.cost)},{name:"sale",label:"Default selling price ex GST ($)",type:"number",value:fieldMoney(r?.sale)},{name:"active",label:"Status",type:"select",options:[["true","Active"],["false","Inactive"]],value:r?.active===false?"false":"true"},{name:"notes",label:"Internal notes",type:"textarea",wide:true,maxLength:500,value:r?.notes||""}],v=>write(s=>api.saveResource(s,{...v,active:v.active==="true"},r?.id||""),"Catalogue item saved."),{cancel:close}).element;
 }
 function lineControl(entry,d){
  const label=node("label"),input=node(d.options?"select":"input");
  if(d.options){for(const [v,t] of d.options)input.add(new Option(t,v));}
  else{input.type=d.type||"text";if(d.type==="number"){input.step="0.01";input.min=d.min??"0";input.max=d.max??"1000000";}if(d.maxLength)input.maxLength=d.maxLength;}
  input.name=d.name;input.value=d.value??"";input.required=Boolean(d.required);
  append(label,node("span",d.label),input);entry.append(label);return input;
 }
 function packageForm(p,close){
  const linesRoot=node("div",null,"quote-lines"),rows=[];
  function addComponent(c={}){
   const entry=node("div",null,"package-component"),controls={};
   for(const d of [{name:"sourceId",label:"Stock / catalogue resource",required:true,options:catalogueSources(c.sourceId),value:c.sourceId||""},{name:"quantity",label:"Quantity at base measure",type:"number",required:true,min:"0.01",max:"10000",value:c.quantity==null?"1":units(c.quantity)},{name:"basis",label:"Scaling",options:[["Proportional","Scale with measurement"],["Fixed","Fixed per package"]],value:c.basis||"Proportional"}])controls[d.name]=lineControl(entry,d);
   const cost=node("p",null,"component-cost");
   function refresh(){try{const r=api.source(state,controls.sourceId.value,false);cost.textContent="Unit cost: "+money(r.cost)+" / "+r.unit;}catch{cost.textContent="Select a resource."}}
   controls.sourceId.addEventListener("change",refresh);refresh();
   entry.append(cost,button("Remove component",()=>{if(rows.length===1){msg("A package needs at least one component.",true);return;}rows.splice(rows.indexOf(controls),1);entry.remove();},"delete"));
   rows.push(controls);linesRoot.append(entry);
  }
  const f=form(p?"Create revision "+(p.revision+1)+" of "+p.code:"New BOM / service package",[{name:"code",label:"Package code",required:true,maxLength:50,value:p?.code||"",readOnly:Boolean(p)},{name:"name",label:"Customer-facing package name",required:true,maxLength:160,value:p?.name||""},{name:"kind",label:"Type",type:"select",options:[["Service package","Service package"],["BOM","BOM / assembly"]],value:p?.kind||"Service package",disabled:Boolean(p)},{name:"unit",label:"Measurement unit (m², metre, each, job)",required:true,maxLength:30,value:p?.unit||"job"},{name:"baseMeasure",label:"Base measurement for resource quantities",type:"number",required:true,min:"0.01",max:"10000",value:p?units(p.baseMeasure):"1"},{name:"mode",label:"Selling price method",type:"select",required:true,options:api.modes.map(x=>[x,x]),value:p?.mode||"Fixed"},{name:"rate",label:"Fixed $ / $ per measure / markup % / margin %",type:"number",required:true,value:p?fieldMoney(p.rate):""},{name:"scope",label:"Customer scope (one task per line)",type:"textarea",required:true,wide:true,value:p?.scope.join("\n")||""}],v=>{
   v.scope=v.scope.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);v.components=rows.map(c=>Object.fromEntries(Object.entries(c).map(([k,x])=>[k,x.value])));
   write(s=>api.savePackage(s,v,p?.id||""),"Package version saved. Existing quotations remain unchanged.");
  },{cancel:close,submit:"Save new version",extra:()=>append(node("div",null,"quote-line-editor"),node("p","Fixed resources are charged once; proportional resources scale from the base measurement. Markup and margin are percentages of estimated cost and sales respectively. Unknown cost is never treated as zero."),node("h3","Internal resource recipe"),linesRoot,button("Add component",()=>{if(rows.length<50)addComponent();else msg("Maximum 50 components.",true);},"add"))});
  (p?.components||[{}]).forEach(addComponent);return f.element;
 }
 function packageEstimate(p,close){
  const box=node("div"),entry=node("div",null,"form-grid"),measurement=lineControl(entry,{name:"measurement",label:"Measurement ("+p.unit+")",type:"number",required:true,min:"0.01",max:"10000",value:units(p.baseMeasure)}),result=node("div");
  function update(){
   result.replaceChildren();
   try{const v=api.previewPackage(state,p.id,measurement.value);
    result.append(node("p","Selling price ex GST "+money(v.sale)+" · Estimated cost "+(v.estimatedCost===null?"Incomplete (known "+money(v.knownCost)+")":money(v.estimatedCost))+" · Estimated gross profit "+(v.estimatedCost===null?"Unknown":money(v.sale-v.estimatedCost)),"quote-total"),table("Internal resource calculation",["Code","Resource","Scaling","Quantity","Unit cost","Extended cost"],v.components.map(c=>row([c.code,c.name,c.basis,units(c.quantity)+" "+c.unit,money(c.cost),money(c.extendedCost)]))));
   }catch(e){result.append(node("p",e.message,"error"));}
  }
  measurement.addEventListener("input",update);append(box,node("h3",p.name+" · revision "+p.revision),node("p","Customer-visible scope:"),append(node("ul"),...p.scope.map(t=>node("li",t))),entry,result,button("Close",close,"close"));update();return box;
 }
 function catalogue(){
  const r=section("catalogue"),p=section("packages");
  r.append(panel("Labour, services & non-stock items",node("p","Set reusable descriptions, internal costs and selling rates once. Labour is measured in hours; it is not stock."),button("New catalogue item",()=>editor(r,"Catalogue item",close=>resourceForm(null,close)),"add","button-primary")),
   table("Non-stock catalogue",["Code","Name","Type","Unit","Internal cost","Selling price","Status","Actions"],newest(state.resources).map(x=>row([x.code,x.name,x.type,x.unit,money(x.cost),money(x.sale),x.active?"Active":"Inactive",button("Edit resource",()=>editor(r,"Catalogue item",close=>resourceForm(x,close)),"edit")]))));
  p.append(panel("BOMs, packages & standard tasks",node("p","A standard task sets the same labour allowance and selling price every time. A package combines resources and a customer-visible scope. Actual job time is recorded separately."),actionGroup(button("New standard task",()=>editor(p,"Standard task",close=>form("",[{name:"code",label:"Task code",required:true,maxLength:50},{name:"name",label:"Task description",required:true,maxLength:160},{name:"resourceId",label:"Hourly labour rate",type:"select",required:true,options:[["","Select hourly rate"],...state.resources.filter(r=>r.active&&r.type==="Labour"&&r.unit.toLowerCase()==="hour"&&r.sale!==null).map(r=>[r.id,r.name+" · "+money(r.sale)+"/hour"])]},{name:"minutes",label:"Standard minutes per task",type:"number",required:true,min:"3",max:"600",step:"3",value:"15"},{name:"scope",label:"Customer-visible scope",type:"textarea",wide:true,required:true,maxLength:300}],v=>write(s=>api.standardTask(s,v),"Standard task saved as a reusable package."),{cancel:close,submit:"Save standard task"}).element),"add","button-primary"),button("New BOM / package",()=>editor(p,"Package builder",close=>packageForm(null,close)),"add"))),
   table("BOM and service package versions",["Code","Package","Type","Revision","Base measurement","Pricing","Standard labour at base","Actions"],newest(state.packages).map(x=>{const hours=x.components.filter(c=>state.resources.some(r=>r.id===c.sourceId&&r.type==="Labour"&&r.unit.toLowerCase()==="hour")).reduce((n,c)=>n+c.quantity,0);return row([x.code,x.name,x.kind,x.revision,units(x.baseMeasure)+" "+x.unit,x.mode+" · "+(["Markup","Margin"].includes(x.mode)?units(x.rate)+"%":money(x.rate)),hours?String(hours*60/100)+" min":"—",actionGroup(button("Estimate / view",()=>editor(p,"Package estimate (internal)",close=>packageEstimate(x,close)),"calculate"),api.latest(state,x)?button("New revision",()=>editor(p,"Package builder",close=>packageForm(x,close)),"edit"):null)]);})));
  inventoryTabs();
 }

 function quoteForm(q,close,startKind="normal",visit=null){
  const linesRoot=node("div",null,"quote-lines"),total=node("output",null,"quote-total"),lines=[];
  function update(){
   try{
    let known=0,unknown=false;
    const subtotals=lines.map(rec=>{
     const l=rec.read(),old=q?.lines[l.snapshotIndex];
     if(l.packageId){const p=api.previewPackage(state,l.packageId,l.measurement,old?.packageSnapshot);known+=p.knownCost;if(p.estimatedCost===null)unknown=true;const selling=l.sellingOverride===""?p.sale:api.amount(l.sellingOverride);
      rec.feedback.textContent=p.definition.name+" · "+units(p.measurement)+" "+p.definition.unit+" · Catalogue price "+money(p.sale)+" · Quoted price "+money(selling)+" · Estimated cost "+(p.estimatedCost===null?"Incomplete":money(p.estimatedCost));return {total:selling};}
     const qty=api.amount(l.quantity,10000),price=api.amount(l.unitPrice),sourceId=l.resourceId||l.itemId;
     const r=sourceId?(old?.resourceSnapshot?.sourceId===sourceId?old.resourceSnapshot:api.source(state,sourceId)):null;
     if(r?.cost==null)unknown=true;else known+=Math.round(qty*r.cost/100);
     if(rec.feedback)rec.feedback.textContent="Internal cost: "+(r?.cost==null?"Unknown":money(Math.round(qty*r.cost/100)));
     return {total:Math.round(qty*price/100)};
    });
    const t=api.sums(subtotals);total.textContent="Subtotal "+money(t.subtotal)+" | GST "+money(t.gst)+" | Total "+money(t.total)+" · Internal estimated cost "+(unknown?"Incomplete (known "+money(known)+")":money(known));
   }catch(e){total.textContent="Complete all line quantities, prices and selections. "+e.message;}
  }
  function removeControl(entry,rec,label="Remove line"){
   entry.append(button(label,()=>{if(lines.length===1){msg("A quote needs at least one line.",true);return;}lines.splice(lines.indexOf(rec),1);entry.remove();update();},"delete"));
  }
  function record(entry,controls,extra,feedback,transform=x=>x){
   const rec={read:()=>transform({...Object.fromEntries(Object.entries(controls).map(([k,input])=>[k,input.value])),...extra}),feedback};
   for(const input of Object.values(controls))input.addEventListener("input",update);
   lines.push(rec);removeControl(entry,rec);linesRoot.append(entry);update();return rec;
  }
  function addLine(l={},index){
   const entry=node("div",null,"quote-line"),controls={};
   const defs=[{name:"type",label:"What are you charging for?",options:["Material","Labour","Service"].map(x=>[x,x]),value:l.type||"Material"},{name:"itemId",label:"Choose saved item / rate (or manual)",options:[["","Manual description and price"]],value:""},{name:"description",label:"Customer description",required:true,maxLength:200,value:l.description||""},{name:"quantity",label:"Quantity / hours (15 min = 0.25 h)",type:"number",required:true,min:"0.01",max:"10000",value:l.quantity==null?"1":units(l.quantity)},{name:"unitPrice",label:"Unit selling price ex GST ($)",type:"number",required:true,value:fieldMoney(l.unitPrice)}];
   for(const d of defs)controls[d.name]=lineControl(entry,d);
   const savedId=l.itemId||"";
   function configure(selected=""){
    const type=controls.type.value,select=controls.itemId;select.replaceChildren();select.add(new Option("Manual description and price",""));
    const choices=type==="Material"?state.items.map(i=>[i.id,i.sku+" · "+i.name]):state.resources.filter(r=>r.active&&(type==="Labour"?r.type==="Labour"&&r.unit.toLowerCase()==="hour":r.type!=="Labour")).map(r=>[r.id,r.code+" · "+r.name+" ("+r.unit+")"]);
    for(const [id,label] of choices)select.add(new Option(label,id));
    select.value=choices.some(c=>c[0]===selected)?selected:"";
   }
   controls.itemId.addEventListener("change",()=>{const id=controls.itemId.value;if(id){const r=api.source(state,id);controls.description.value=r.name;controls.unitPrice.value=fieldMoney(r.sale);}else{controls.description.value="";controls.unitPrice.value="";}update();});
   controls.type.addEventListener("change",()=>{configure();controls.description.value="";controls.unitPrice.value="";update();});configure(savedId);
   record(entry,controls,{snapshotIndex:index},null,v=>v.itemId.startsWith("R-")?{...v,resourceId:v.itemId,itemId:""}:v);
  }
  function addPackage(l={},index){
   const entry=node("div",null,"package-line"),old=l.packageSnapshot,versions=state.packages.filter(p=>api.latest(state,p)||p.id===old?.definition.id);
   const first=state.packages.find(p=>p.id===old?.definition.id)||versions.find(p=>p.id===l.preferredPackage)||versions[0];
   const controls={packageId:lineControl(entry,{name:"packageId",label:"BOM / service package",required:true,options:[["","Select package"],...versions.map(p=>[p.id,p.name+" · rev "+p.revision+" ("+p.unit+")"])],value:first?.id||""}),measurement:lineControl(entry,{name:"measurement",label:"Measured quantity (see package unit)",type:"number",required:true,min:"0.01",max:"10000",value:old?units(old.measurement):first?units(first.baseMeasure):"1"}),sellingOverride:lineControl(entry,{name:"sellingOverride",label:"Override package price ex GST ($), optional",type:"number",value:fieldMoney(l.packageOverride?.amount)}),overrideReason:lineControl(entry,{name:"overrideReason",label:"Internal reason for price override",maxLength:200,value:l.packageOverride?.reason||""})};
   const feedback=node("p",null,"component-cost");entry.append(feedback);
   controls.packageId.addEventListener("change",()=>{const p=state.packages.find(x=>x.id===controls.packageId.value);if(p)controls.measurement.value=units(p.baseMeasure);controls.sellingOverride.value="";controls.overrideReason.value="";update();});
   record(entry,controls,{snapshotIndex:index},feedback);
  }
  function addResource(l={},index){
   const entry=node("div",null,"resource-line"),old=l.resourceSnapshot,options=state.resources.filter(r=>r.active||r.id===old?.sourceId),controls={};
   for(const d of [{name:"resourceId",label:"Catalogue item",required:true,options:[["","Select catalogue item"],...options.map(r=>[r.id,r.code+" · "+r.name+" ("+r.unit+")"])],value:old?.sourceId||""},{name:"description",label:"Customer description",required:true,maxLength:200,value:l.description||""},{name:"quantity",label:"Quantity",type:"number",required:true,min:"0.01",max:"10000",value:l.quantity==null?"1":units(l.quantity)},{name:"unitPrice",label:"Unit selling price ex GST ($)",type:"number",required:true,value:fieldMoney(l.unitPrice)}])controls[d.name]=lineControl(entry,d);
   const feedback=node("p",null,"component-cost");entry.append(feedback);
   controls.resourceId.addEventListener("change",()=>{const r=state.resources.find(x=>x.id===controls.resourceId.value);if(r){controls.description.value=r.name;controls.unitPrice.value=fieldMoney(r.sale);update();}});
   record(entry,controls,{snapshotIndex:index},feedback);
  }
  const defs=[{name:"customerId",label:"Customer",type:"select",required:true,options:[["","Select customer"],...state.customers.map(c=>[c.id,c.name])],value:visit?.customerId||q?.customerId||"",disabled:Boolean(visit||q?.revisesQuoteId),onChange:controls=>{const c=state.customers.find(c=>c.id===controls.customerId.value);if(c&&!controls.siteAddress.value)controls.siteAddress.value=c.siteAddress;refreshQuoteProjects(controls);}},{name:"description",label:"Job title / scope",required:true,maxLength:200,value:q?.description||(visit&&!visit.variationOf&&state.fieldTraining?.customerId===visit.customerId?"Demo workshop service": "")},{name:"projectId",label:"Project (optional; matching customer only)",type:"select",options:projectOptions(visit?.customerId||q?.customerId||""),value:q?.projectId||""},{name:"issued",label:"Quotation date",type:"date",required:true,value:q?.issued||today()},{name:"validUntil",label:"Valid until",type:"date",value:q?.validUntil||""},{name:"reference",label:"Customer RFQ / reference",maxLength:120,value:q?.reference||""},{name:"presentation",label:"Customer price presentation",type:"select",options:[["Grouped","Grouped packages + individual items"],["Lump sum","One total; all scope listed"]],value:q?.presentation||"Grouped"},{name:"siteAddress",label:"Service site address",type:"textarea",maxLength:500,wide:true,value:visit?.site||q?.siteAddress||"",readOnly:Boolean(visit)},{name:"terms",label:"Scope details / terms / exclusions (customer-visible)",type:"textarea",maxLength:1000,wide:true,value:q?.terms||""}];
  const add=fn=>{if(lines.length<50)fn();else msg("Maximum 50 quote lines.",true);};
  const f=form(q?"Edit draft "+q.id:"Prepare quotation",defs,v=>{v.lines=lines.map(l=>l.read());(visit?flowWrite:write)(s=>visit?api.visitQuote(s,visit.id,v,q?.id||""):api.saveQuote(s,v,q?.id||""),visit?"Quote saved. Next: present quotation.":"Quotation draft saved. Record sending before customer approval.");},{cancel:visit?null:close,submit:visit?"Save quote & continue":"Save quotation draft",extra:()=>append(node("div",null,"quote-line-editor"),node("h3","What are we quoting?"),node("p","Choose Material, Labour or Service, then pick a matching saved item or rate. Description and price fill automatically; enter quantity or hours. Use Add BOM / package for standard tasks and complete jobs. 15 minutes = 0.25 hours; standard tasks calculate this automatically."),linesRoot,actionGroup(button("Add line",()=>add(()=>addLine()),"add"),button("Add catalogue item",()=>add(()=>addResource()),"add"),button("Add BOM / package",()=>add(()=>addPackage()),"add")),total,node("p","Internal estimates are not part of the customer preview. Previously saved recipe and resource costs are retained when editing the same draft line."))});
  refreshQuoteProjects(f.controls);
  if(q)q.lines.forEach((l,i)=>l.packageSnapshot?addPackage(l,i):l.resourceSnapshot&&l.resourceSnapshot.type!=="Stock item"?addResource(l,i):addLine(l,i));
  else if(visit&&!visit.variationOf&&state.fieldTraining?.customerId===visit.customerId)addPackage({preferredPackage:state.fieldTraining.packageId});
  else if(startKind==="package")addPackage();
  else addLine({type:"Material"});
  return f.element;
 }
 const quoteFor=j=>state.quotes.find(q=>q.id===j.quoteId);

 function customerDocument(q,printing=false){
  const v=api.customerView(q),box=node("div",null,"customer-preview"),brand=node("img",null,"quote-doc-brand"),lump=v.presentation==="Lump sum";
  const path=printing?"assets/branding/nordek-logo-pdf.svg":"assets/branding/nordek-logo-letterhead.svg";
  brand.src=printing?new URL(path,document.baseURI).href:path;brand.alt="NORDEK INDUSTRIES";brand.width=200;
  const dateText=d=>d?d.split("-").reverse().join("/"):"Not specified";
  const head=append(node("div",null,"quote-doc-head"),brand,append(node("div"),node("p","QUOTATION","quote-doc-kind"),node("h2",v.id,"quote-doc-number")));
  const customer=append(node("div"),node("p","Prepared for","quote-doc-label"),node("strong",v.customer),v.contact?node("p",v.contact):null,v.billingAddress?node("p",v.billingAddress):null,v.site?append(node("div"),node("p","Service site","quote-doc-label"),node("p",v.site)):null);
  const facts=node("dl",null,"quote-doc-facts");
  for(const [label,value] of [["Issued",dateText(v.issued)],["Valid until",dateText(v.validUntil)],["Currency","AUD"],...(v.reference?[["Reference",v.reference]]:[])])append(facts,node("dt",label),node("dd",value));
  append(box,head,append(node("div",null,"quote-doc-meta"),customer,append(node("div"),node("p","Quotation details","quote-doc-label"),facts)),node("h3","Scope of work","quote-doc-section"),node("h2",v.description,"quote-doc-title"));
  const grid=node("table",null,"quote-doc-table"),thead=node("thead"),body=node("tbody"),tr=node("tr");
  const cols=lump?[["Description","quote-doc-desc-lump"],["Qty / unit","quote-doc-qty"]]:[["Description","quote-doc-desc"],["Qty / unit","quote-doc-qty"],["Rate ex GST","quote-doc-rate quote-doc-money"],["Amount ex GST","quote-doc-amount quote-doc-money"]];
  for(const [label,cls] of cols){const th=node("th",label,cls);th.setAttribute("scope","col");tr.append(th);}
  thead.append(tr);grid.append(thead,body);
  for(const l of v.lines){
   const r=node("tr"),desc=append(node("td"),node("strong",l.description));
   if(l.scope.length)desc.append(append(node("ul"),...l.scope.map(task=>node("li",task))));
   r.append(desc,node("td",l.measurement));
   if(!lump)r.append(node("td",Object.hasOwn(l,"unitPrice")?money(l.unitPrice):"Package","quote-doc-money"),node("td",money(l.amount),"quote-doc-money"));
   body.append(r);
  }
  box.append(grid);
  const totals=node("div",null,"quote-doc-summary");
  for(const [label,value] of [["Subtotal (ex GST)",v.subtotal],["GST",v.gst],["Total (incl GST)",v.total]])totals.append(append(node("div",null,"quote-doc-total-row"+(label.startsWith("Total")?" quote-doc-grand":"")),node("span",label),node("strong",money(value))));
  box.append(totals);
  if(v.terms)box.append(append(node("div",null,"quote-doc-terms"),node("p","Terms & exclusions","quote-doc-label"),node("p",v.terms)));
  const photos=api.visiblePhotos(state,q.id,"Quotation");
  if(photos.length){
   const evidence=node("div",null,"quote-doc-evidence"),gallery=node("div",null,"quote-doc-photos");
   evidence.append(node("h3","Site photographs / supporting evidence","quote-doc-section"),gallery);
   photos.forEach((p,i)=>{const figure=node("figure",null,"quote-doc-figure");if(p.data){const img=node("img");img.src=p.data;img.alt=p.caption;figure.append(img);}
    figure.append(append(node("figcaption"),node("strong","Photo "+(i+1)+" · "+p.caption),node("span",(p.data?"Reference: ":"Reference only: ")+p.reference,"quote-doc-ref")));gallery.append(figure);});
   box.append(evidence);
  }
  box.append(node("p","Fictional demonstration quotation · Not an issued business document","preview-disclaimer"));
  return box;
 }
 function openCustomerPrint(q){
  // Separate document built only from the whitelisted customer view; no internal
  // costing DOM, no hidden employee tables, no external transmission.
  const w=window.open("","_blank");
  if(!w){msg("Print window blocked. Allow pop-ups for this local review site.",true);return;}
  try{
   w.opener=null;w.document.title="NORDEK "+q.id+" quotation preview";w.document.documentElement.lang="en-AU";
   const style=w.document.createElement("style");
   style.textContent="*{box-sizing:border-box}body{margin:0;background:white;color:#152638;font:14px system-ui,sans-serif}.print-controls{padding:12px;text-align:center;background:#E5EDF5}.print-controls button{font:inherit;padding:10px 16px}@page{size:A4;margin:15mm}@media print{.print-controls{display:none}}\n.customer-preview{color-scheme:light;background:#fff;color:#152638;max-width:900px;margin:16px auto;padding:clamp(16px,4vw,40px);border-radius:6px;font:14px/1.45 system-ui,-apple-system,\"Segoe UI\",sans-serif;overflow-wrap:anywhere}\n.customer-preview *{box-sizing:border-box}\n.customer-preview p,.customer-preview li{color:#152638;white-space:pre-wrap;margin:4px 0}\n.customer-preview h2,.customer-preview h3{color:#152638;margin:0}\n.customer-preview .quote-doc-head{display:flex;align-items:flex-start;justify-content:space-between;gap:20px;flex-wrap:wrap;padding-bottom:18px;border-bottom:3px solid #007BA8}\n.customer-preview .quote-doc-brand{width:200px;max-width:100%;height:auto;display:block}\n.customer-preview .quote-doc-kind{font-size:12px;font-weight:700;letter-spacing:2px;color:#007BA8;text-transform:uppercase;margin:0}\n.customer-preview .quote-doc-number{font-size:24px;line-height:1.2;font-weight:700;letter-spacing:-.5px}\n.customer-preview .quote-doc-meta{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(0,1fr);gap:20px;padding:20px 0;border-bottom:1px solid #d7e0e7}\n.customer-preview .quote-doc-label{font-size:10px;letter-spacing:1px;text-transform:uppercase;font-weight:700;color:#475569;margin:0 0 5px}\n.customer-preview .quote-doc-facts{margin:0;display:grid;grid-template-columns:auto minmax(0,1fr);gap:5px 12px;font-size:12px}\n.customer-preview .quote-doc-facts dt{color:#475569}.customer-preview .quote-doc-facts dd{margin:0;text-align:right;font-weight:600}\n.customer-preview .quote-doc-section{margin:24px 0 10px;font-size:11px;letter-spacing:1px;text-transform:uppercase;color:#007BA8;font-weight:700}\n.customer-preview .quote-doc-title{font-size:20px;line-height:1.3;margin:5px 0 16px}\n.customer-preview .quote-doc-table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:12px;line-height:1.45}\n.customer-preview .quote-doc-table th{background:#E5EDF5;color:#152638;font-size:10px;text-transform:uppercase;letter-spacing:.35px;font-weight:700}\n.customer-preview .quote-doc-table th,.customer-preview .quote-doc-table td{padding:10px 7px;vertical-align:top;text-align:left;border-bottom:1px solid #d7e0e7}\n.customer-preview .quote-doc-table .quote-doc-money{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}\n.customer-preview .quote-doc-table .quote-doc-desc{width:49%}\n.customer-preview .quote-doc-table .quote-doc-qty{width:15%}\n.customer-preview .quote-doc-table .quote-doc-rate,.customer-preview .quote-doc-table .quote-doc-amount{width:18%}\n.customer-preview .quote-doc-table .quote-doc-desc-lump{width:75%}\n.customer-preview .quote-doc-table ul{font-size:11px;margin:6px 0 0;padding-left:16px}\n.customer-preview .quote-doc-table li{margin:2px 0}\n.customer-preview .quote-doc-summary{margin:18px 0 24px auto;width:min(100%,310px);break-inside:avoid}\n.customer-preview .quote-doc-total-row{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:6px 10px;font-variant-numeric:tabular-nums;font-size:12px}\n.customer-preview .quote-doc-grand{background:#152638;color:white;border-top:3px solid #00B4F5;padding:11px 10px;font-size:16px;font-weight:700}\n.customer-preview .quote-doc-grand strong{font-size:19px;white-space:nowrap}\n.customer-preview .quote-doc-terms{border-top:1px solid #d7e0e7;padding-top:10px;font-size:12px;break-inside:avoid}\n.customer-preview .quote-doc-evidence{margin-top:18px;border-top:1px solid #d7e0e7;padding-top:8px}\n.customer-preview .quote-doc-photos{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}\n.customer-preview .quote-doc-figure{margin:0;border:1px solid #d7e0e7;border-radius:4px;padding:9px;min-width:0;break-inside:avoid}\n.customer-preview .quote-doc-figure img{display:block;width:100%;height:145px;object-fit:contain;background:#f4f7fa;border-radius:2px}\n.customer-preview .quote-doc-figure figcaption{font-size:11px;margin-top:8px;overflow-wrap:anywhere;color:#152638}\n.customer-preview .quote-doc-ref{display:block;color:#475569;font-size:10px;margin-top:4px}\n.customer-preview .preview-disclaimer{font-size:10px;color:#475569;border-top:1px solid #d7e0e7;margin-top:24px;padding-top:8px}\n.customer-preview .quote-doc-total-row span,.customer-preview .quote-doc-total-row strong{color:inherit}\n@media screen and (max-width:520px){.customer-preview .quote-doc-meta{grid-template-columns:1fr;gap:12px}.customer-preview .quote-doc-facts dd{text-align:left}.customer-preview .quote-doc-table{font-size:11px}.customer-preview .quote-doc-table th,.customer-preview .quote-doc-table td{padding:7px 3px}.customer-preview .quote-doc-table .quote-doc-money{white-space:normal;overflow-wrap:normal}.customer-preview .quote-doc-photos{grid-template-columns:1fr}.customer-preview .quote-doc-figure img{height:120px}}\n@media print{.customer-preview{max-width:none;margin:0;padding:0;border-radius:0;font-size:11pt;print-color-adjust:exact;-webkit-print-color-adjust:exact}.customer-preview .quote-doc-table thead{display:table-header-group}.customer-preview .quote-doc-table tr{break-inside:avoid}.customer-preview .quote-doc-figure img{height:36mm}.customer-preview .quote-doc-head,.customer-preview .quote-doc-meta{break-inside:avoid}.customer-preview .quote-doc-section{break-after:avoid}.customer-preview .quote-doc-grand{background:#E5EDF5;color:#152638}}\n";
   w.document.head.append(style);
   const bar=w.document.createElement("div");bar.className="print-controls";
   const print=w.document.createElement("button");print.type="button";print.textContent="Print / Save as PDF";print.addEventListener("click",()=>w.print());bar.append(print);
   w.document.body.replaceChildren(bar,customerDocument(q,true));
  }catch(e){w.close();msg("Unable to open customer print view: "+e.message,true);}
 }
 function customerPreview(q,close){
  return append(node("div"),node("p","Customer-facing preview only. No internal resource recipe or costs are included in this view. Print view opens a separate customer-only document."),customerDocument(q),actionGroup(button("Open print / PDF view",()=>openCustomerPrint(q),"print"),button("Close",close,"close")));
 }
 function internalEstimate(q){
  const plan=api.quotePlan(q);
  return panel("Internal estimated cost (not customer-facing)",...q.lines.filter(l=>l.packageOverride).map(l=>node("p","Package price override: "+l.description+" · Catalogue "+money(l.packageSnapshot.sale)+" → Quoted "+money(l.total)+" · "+l.packageOverride.reason)),node("p","Estimated cost "+(plan.estimatedCost===null?"Incomplete; known "+money(plan.knownCost):money(plan.estimatedCost))+" · Gross profit estimate "+(plan.estimatedProfit===null?"Unknown":money(plan.estimatedProfit))+" · Margin "+(plan.estimatedMargin===null?"Unknown":plan.estimatedMargin.toFixed(1)+"%")),table("Resource requirement estimate",["Line","Resource","Type","Quantity","Unit cost","Estimated cost"],plan.requirements.map(r=>row([r.line,r.name,r.type,units(r.quantity)+" "+r.unit,money(r.unitCost),money(r.extendedCost)]))));
 }
 function quoteDetail(q){
  const box=node("div"),c=q.customerSnapshot;
  append(box,node("h3",q.id+" · "+q.description),node("p",q.status+(q.legacy?" · Legacy record (approval evidence may be unavailable)":"")),node("p","Customer: "+c.name+" | Contact: "+(c.contact||"Not set")+" | "+(c.email||"No email")),node("p","Billing: "+(c.billingAddress||"Not set")),node("p","Site: "+(q.siteAddress||"Not set")),node("p","Issued: "+(q.issued||"Unknown")+" · Valid until: "+(q.validUntil||"Not set")+" · RFQ: "+(q.reference||"Not set")),node("p",q.terms||"No terms recorded."));
  box.append(table("Quotation lines",["Type","Description","Quantity","Rate ex GST","Line total"],q.lines.map(l=>row([l.type,l.description,units(l.quantity),money(l.unitPrice),money(l.total)]))));
  box.append(node("p","Subtotal "+money(q.subtotal)+" · GST "+money(q.gst)+" · Total "+money(q.total),"quote-total"));
  if(q.sentOn)box.append(node("p","Marked sent: "+q.sentOn));
  if(q.approval)box.append(node("p","Customer approval: "+q.approval.on+" · "+q.approval.reference));
  if(q.decline)box.append(node("p","Declined: "+q.decline.on+" · "+q.decline.reason));
  if(q.superseded)box.append(node("p","Superseded: "+q.superseded.on+" · "+q.superseded.reason+" · Replacement "+q.superseded.replacementId));
  if(q.revisesQuoteId)box.append(node("p","Revision of "+q.revisesQuoteId));
  box.append(internalEstimate(q),photoPanel(q.id,"Linked before / after evidence"),documentList(api.documentsFor(state,q.id),"Linked document references"));
  const j=state.jobs.find(j=>j.quoteId===q.id);if(j)box.append(link("Work order "+j.id,"hub2"));
  return box;
 }
 function quoteAction(root,q,mode){
  if(mode==="view")return editor(root,"Quotation detail",close=>append(node("div"),quoteDetail(q),button("Close",close,"close")));
  if(mode==="edit")return editor(root,"Quotation editor",close=>quoteForm(q,close));
  const labels={send:"Record external sending",approve:"Record customer go-ahead",decline:"Record customer decline",revise:"Create quotation revision"};
  editor(root,labels[mode],close=>{
   const box=node("div");
   box.append(node("p",q.id+" · "+q.customerSnapshot.name+" · "+money(q.total)));
   const defs=[{name:"on",label:mode==="send"?"Date sent":"Customer decision date",type:"date",value:today(),required:true}];
   if(mode!=="send")defs.push({name:"reference",label:mode==="approve"?"Approval evidence / PO / email reference":mode==="revise"?"Reason for revision":"Reason for decline",type:"textarea",required:true,maxLength:200,wide:true});
   const note=mode==="approve"?"Confirm the customer has actually authorised this work. Saving creates exactly one work order awaiting scheduling.":mode==="send"?"This records sending only; NORDEK does not send an email.":mode==="revise"?"The sent quotation will be superseded and a new editable draft created. Neither creates a work order until the revised quote is sent and approved.":"Declining does not create a work order.";
   box.append(node("p",note),form("",defs,v=>write(s=>mode==="send"?api.send(s,q.id,v.on):mode==="approve"?api.approve(s,q.id,v.on,v.reference):mode==="revise"?api.revise(s,q.id,v.on,v.reference):api.decline(s,q.id,v.on,v.reference),mode==="approve"?"Customer approval recorded. Work order created, awaiting scheduling.":mode==="send"?"Quotation marked sent.":mode==="revise"?"Revision draft created; original quote superseded.":"Quotation declined."),{cancel:close,submit:labels[mode],asset:"check"}).element);return box;
  });
 }
 function quotes(){
  for(const id of ["hub1","field1"]){const r=section(id);r.append(panel("Quotations",actionGroup(button("New quotation",()=>editor(r,"Quotation editor",close=>quoteForm(null,close)),"add","button-primary"),button("New package quotation",()=>editor(r,"Quotation editor",close=>quoteForm(null,close,"package")),"add"),button("Manage catalogue / BOMs",()=>{selectInventory("packages");location.hash="#hub4";},"forward"))));
   r.append(table("Quotation register",["Quote","Customer","Scope","Date","Status","Total inc GST","Actions"],newest(state.quotes).map(q=>row([q.id,q.customerSnapshot.name,q.description,q.issued||"Unknown",q.status,money(q.total),actionGroup(button("View",()=>quoteAction(r,q,"view"),"info"),button("Customer preview",()=>editor(r,"Customer quotation preview",close=>customerPreview(q,close)),"info"),q.status==="Draft"?button("Edit",()=>quoteAction(r,q,"edit"),"edit"):null,q.status==="Draft"?button("Mark sent",()=>quoteAction(r,q,"send"),"check"):null,q.status==="Sent"?button("Customer approval",()=>quoteAction(r,q,"approve"),"check"):null,q.status==="Sent"?button("Decline",()=>quoteAction(r,q,"decline"),"close"):null,q.status==="Sent"?button("Revise",()=>quoteAction(r,q,"revise"),"edit"):null)]))));}
 }

 function jobCostPanel(j,root){
  const c=api.jobCosting(state,j.id),rows=j.resourceUsage??[];
  const box=panel("Recorded job costs (internal)",node("p","Estimated cost "+(c.estimatedCost===null?"Incomplete":money(c.estimatedCost))+" · Recorded costs "+(c.recordedCost===null?"Incomplete; known "+money(c.knownCost):money(c.recordedCost))+" · Entries without cost "+c.unknown),node("p","Estimate less recorded cost: "+(c.variance===null?"Unknown":money(c.variance))+". This is a comparison of recorded costs only, not realised profit. Unrecorded costs are not included."),
   table("Actual cost categories",["Category","Entries","Uncosted","Known amount"],c.categories.map(r=>row([r.category,r.entries,r.unknown,money(r.knownCost)]))),
   table("Other resource usage",["Date","Resource","Quantity","Unit cost","Recorded cost","Detail"],rows.map(r=>row([r.on,r.resourceSnapshot.name,units(r.quantity)+" "+r.resourceSnapshot.unit,money(r.unitCost),money(r.unitCost===null?null:Math.round(r.quantity*r.unitCost/100)),r.detail]))));
  if(j.status==="In progress")box.append(form("Record non-stock usage / expense",[{name:"resourceId",label:"Equipment, service, consumable or subcontract resource",type:"select",required:true,options:[["","Select catalogue item"],...state.resources.filter(r=>r.active&&r.type!=="Labour").map(r=>[r.id,r.name+" ("+r.unit+") · "+money(r.cost)])]},{name:"on",label:"Date",type:"date",required:true,value:today()},{name:"quantity",label:"Quantity",type:"number",required:true,min:"0.01",max:"10000",value:"1"},{name:"override",label:"Actual unit cost ex GST ($); blank uses catalogue cost",type:"number"},{name:"detail",label:"Usage / expense reference",type:"textarea",required:true,wide:true,maxLength:300}],v=>{if(write(s=>api.recordJobResource(s,j.id,v),"Job resource usage recorded."))openJob(root,j.id);},{submit:"Save resource usage"}).element);
  return box;
 }
 function openJob(root,jid){const j=state.jobs.find(x=>x.id===jid);editor(root,"Work order detail",close=>append(node("div"),jobDetail(j,root),button("Close",close,"close")));}
 function jobDetail(j,root){
  const q=quoteFor(j),box=node("div");append(box,node("h3",j.id+" · "+q.description),node("p",j.status+" · Quote "+q.id),node("p","Customer: "+q.customerSnapshot.name+" · "+(q.customerSnapshot.contact||"Contact not set")+" · "+(q.customerSnapshot.phone||"No phone")),node("p","Site: "+(q.siteAddress||q.customerSnapshot.siteAddress||"Not set")),node("p","Approval: "+(q.approval?q.approval.on+" · "+q.approval.reference:"Legacy record; evidence unavailable")),node("p","Scheduled: "+(j.scheduledDate||"Not scheduled")+(j.booking?" · "+j.booking.start+"–"+j.booking.end:"")+" · Technician: "+(j.technician||"Unassigned")),node("p","Instructions: "+(j.instructions||"Not set")));
  if(j.status==="Scheduled")box.append(button("Start this job",()=>{if(write(s=>api.advance(s,j.id,now()),"Job started."))openJob(root,j.id);},"start","button-primary"));
  if(j.status==="In progress")box.append(panel("Do the job",node("p","Record evidence and actual time against this job; no need to remember its number."),actionGroup(jobShortcut("Site photos","field4",j.id),jobShortcut("Log hours","field5",j.id),jobShortcut("Use parts","field2",j.id),jobShortcut("Job notes","field7",j.id)),form("Finish this job",[{name:"on",label:"Completion date",type:"date",value:today(),required:true},{name:"summary",label:"Completed work / outstanding items",type:"textarea",required:true,maxLength:1000,wide:true}],v=>{if(write(s=>api.complete(s,j.id,v.on,v.summary),"Work order completed."))openJob(root,j.id);},{submit:"Confirm job completion",asset:"check"}).element));
  if(j.status==="Completed")box.append(panel("Finish the paperwork",node("p","Record customer acknowledgement and prepare the invoice draft. Actual accounting integration is not connected."),actionGroup(jobShortcut("Customer sign-off","field8",j.id),state.invoices.some(i=>i.jobId===j.id)?link("Invoice drafts","field9"):button("Prepare invoice draft",()=>{if(write(s=>api.invoice(s,j.id),"Invoice draft prepared."))openJob(root,j.id);},"add"))));
  box.append(photoPanel(q.id,"Before / progress / after evidence"),documentList(api.documentsFor(state,q.id),"Job documents"),actionGroup(jobShortcut("Site safety references","field6",j.id),jobShortcut("Manual references","field10",j.id)));
  if(j.startedAt)box.append(node("p","Started: "+j.startedAt));
  if(j.completion)box.append(node("p","Completed "+j.completion.on+" · "+j.completion.summary));
  if(j.signOff)box.append(node("p","External acknowledgement "+j.signOff.on+" · "+j.signOff.name+" · "+j.signOff.reference+" · "+j.signOff.notes));
  else if(j.status==="Completed")box.append(node("p","External customer acknowledgement not recorded."));
  box.append(table("Approved quote scope",["Type","Description","Quantity"],q.lines.map(l=>row([l.type,l.description,units(l.quantity)]))));

  const plan=api.quotePlan(q),progress=j.taskProgress||[];
  box.append(table("Scope checklist",["Task","Status","Action"],plan.tasks.map(t=>{
   const done=Boolean(progress.find(p=>p.id===t.id)?.done);
   return row([t.task,done?"Done":"Open",j.status==="In progress"?button(done?"Reopen task":"Mark done",()=>{if(write(s=>api.setTask(s,j.id,t.id,!done,now()),"Task status saved."))openJob(root,j.id);},"check"):"Read only"]);
  })));
  const demand=new Map();
  for(const r of plan.requirements.filter(x=>x.type==="Stock item"))demand.set(r.sourceId,(demand.get(r.sourceId)||0)+r.quantity);
  box.append(table("Planned stock requirements (not reserved)",["SKU","Planned","Consumed","Remaining","On hand now","Shortage"],Array.from(demand,([itemId,planned])=>{
   const i=state.items.find(x=>x.id===itemId),used=-state.movements.filter(m=>m.jobId===j.id&&m.itemId===itemId&&m.kind==="Job usage").reduce((n,m)=>n+m.delta,0),remaining=Math.max(0,planned-used),stock=api.stock(state,itemId);
   return row([i.sku,units(planned)+" "+i.unit,units(used),units(remaining),units(stock),units(Math.max(0,remaining-stock))]);
  })),internalEstimate(q),node("p","Approval does not reserve or deduct stock. Actual issue and consumption remain recorded through FIELD. Checklist is advisory; record outstanding work in the completion summary."));
  box.append(table("Job notes",["Date","Note"],newest(j.notes).map(n=>row([n.at,n.text]))),table("Labour entries",["Date","Hours","Cost rate","Recorded cost","Work performed"],newest(j.timeEntries).map(t=>row([t.on,units(t.hours),money(t.costRate),money(t.costRate==null?null:Math.round(t.hours*t.costRate/100)),t.detail]))),movementTable(state.movements.filter(m=>m.jobId===j.id)),jobCostPanel(j,root));
  return box;
 }
 function scheduleForm(j,close){
  const minutes=api.suggestedMinutes(quoteFor(j)),length=Math.min(480,Math.max(15,minutes||60)),finish=480+length;
  const fmt=n=>String(Math.floor(n/60)).padStart(2,"0")+":"+String(n%60).padStart(2,"0");
  return append(node("div"),node("p",minutes?"Quote labour estimate: "+minutes+" minutes. Adjust the reservation to include travel/preparation if needed.":"No standard labour duration is available; enter the required reservation."),form("Reserve technician for "+j.id,[{name:"scheduledDate",label:"Scheduled date",type:"date",value:j.scheduledDate||today(),required:true},{name:"technicianId",label:"Employee to reserve",type:"select",required:true,options:[["","Select active employee"],...state.employees.filter(e=>e.status==="Active").map(e=>[e.id,e.name+" · "+e.role])],value:j.technicianId||""},{name:"startTime",label:"Start time (local)",type:"time",required:true,value:j.booking?.start||"08:00"},{name:"endTime",label:"Finish time (local)",type:"time",required:true,value:j.booking?.end||fmt(finish)},{name:"instructions",label:"Site instructions / travel notes",type:"textarea",value:j.instructions,maxLength:1000,wide:true}],v=>write(s=>api.reserve(s,j.id,v),"Technician time reserved. Overlaps checked."),{cancel:close,submit:"Reserve time"}).element);
 }
 function jobTable(root,title,list,mode){
  return table(title,["Work order","Quote","Customer","Scope","Date / reserved time","Technician","Status","Actions"],list.map(j=>{const q=quoteFor(j),billed=state.invoices.some(i=>i.jobId===j.id),actions=[button("Open",()=>openJob(root,j.id),"info")];
   if(["Awaiting scheduling","Scheduled"].includes(j.status)&&mode!=="field")actions.push(button(j.status==="Scheduled"?"Reschedule":"Schedule",()=>editor(root,"Scheduling",close=>scheduleForm(j,close)),"edit"));
   if(j.status==="Scheduled")actions.push(button("Start",()=>write(s=>api.advance(s,j.id,now()),"Job started."),"start"));
   if(j.status==="In progress")actions.push(link("Log hours","field5"),link("Use parts","field2"),link("Notes","field7"),button("Complete",()=>editor(root,"Complete job",close=>append(node("div"),node("p","Confirm all fictional work, time and parts have been recorded for "+j.id+". Completion makes job entries read-only."),form("",[{name:"on",label:"Completion date",type:"date",value:today(),required:true},{name:"summary",label:"Work completed / outstanding items",type:"textarea",required:true,maxLength:1000,wide:true}],v=>write(s=>api.complete(s,j.id,v.on,v.summary),"Work order completed."),{cancel:close,submit:"Confirm completion",asset:"check"}).element)),"check"));
   if(j.status==="Completed"&&!j.signOff)actions.push(link("Customer acknowledgement","field8"));
   if(j.status==="Completed"&&!billed)actions.push(button("Create invoice draft",()=>write(s=>api.invoice(s,j.id),"Invoice draft created at approved quote value."),"add"));
   if(j.status==="Completed"&&mode!=="field")actions.push(button("Send to MYOB (demo)",()=>requestMyob(root,j.id),"forward"));
   return row([j.id,q.id,q.customerSnapshot.name,q.description,j.scheduledDate?j.scheduledDate+" · "+(j.booking?j.booking.start+"–"+j.booking.end:"Time not reserved"):"Not scheduled",j.technician||"Unassigned",j.status,actionGroup(...actions)]);}));
 }

 function loadExample(){write(s=>api.example(s,today(),now()),"Example loaded. Open FIELD → My jobs, or HUB → Scheduling and Quotations.");}
 function demoPanel(){const r=section("demo");r.append(panel("Try a complete fictional workflow",node("p","Load a training customer, technician, standard 15-minute task, approved scheduled work order, and a completed job with invoice draft. No existing records are replaced."),state.exampleLoaded?node("p","Example loaded. Open FIELD → My jobs."):button("Load guided example",loadExample,"add","button-primary"),actionGroup(link("My jobs","field0"),link("Scheduling","hub3"),link("Quotations","hub1"))));}
 function fieldJobPanel(root,list){
  const selector=node("select");selector.setAttribute("aria-label","Fictional technician");
  selector.add(new Option("All jobs (demo overview)",""));for(const e of state.employees)selector.add(new Option(e.name,e.id));selector.value=fieldEmployee;
  selector.addEventListener("change",()=>{fieldEmployee=selector.value;jobs();});
  root.append(panel("Start here: your tablet job list",node("p","Choose the demo technician, then open the assigned job. Check the site, scope, parts and instructions; start the job; record evidence and actual time; complete and request acknowledgement. This filter is a demo, not login security."),selector,state.exampleLoaded?null:button("Load guided example",loadExample,"add","button-primary")));
  const cards=node("div",null,"field-job-grid");
  const filtered=list.filter(j=>(!fieldEmployee||j.technicianId===fieldEmployee)&&j.status!=="Completed");
  for(const j of filtered){const q=quoteFor(j);cards.append(panel(j.id+" · "+q.description,node("p",q.customerSnapshot.name+" · "+(q.siteAddress||q.customerSnapshot.siteAddress||"Site not set")),node("p",j.status+" | "+(j.scheduledDate||"Not scheduled")+" "+(j.booking?j.booking.start+"–"+j.booking.end:"")+" | "+(j.technician||"Unassigned")),button("Open job card",()=>openJob(root,j.id),"info","button-primary")));}
  if(!filtered.length)cards.append(node("p","No active jobs for this selection. Load the example or approve a quotation and reserve a technician."));
  root.append(cards);
 }
 function jobShortcut(label,route,jid){return button(label,()=>{focusedJob=jid;jobs();inventory();photos();registers();location.hash="#"+route;},"forward");}
 function returnJob(root){
  const j=state.jobs.find(j=>j.id===focusedJob);if(!j)return;
  root.prepend(panel("Working on "+j.id,button("Return to job card",()=>{jobs();location.hash="#field0";openJob(get("ops-field0"),j.id);},"back")));
 }
 function photoPanel(qid,title="Site evidence"){
  const items=api.photosFor(state,qid),r=panel(title);
  if(!items.length)r.append(node("p","No before/after evidence linked yet."));
  for(const p of items){const card=node("div",null,"evidence-card");
   if(p.data){const img=node("img");img.src=p.data;img.alt=p.caption;img.loading="lazy";card.append(img);}
   append(card,node("strong",p.stage+" · "+p.caption),node("p",p.reference+" | "+p.at.slice(0,10)+(p.data?"":" | Reference only (no image)")));r.append(card);}
  return r;
 }
 // Native camera capture: explicit user action, never a background camera stream.
 function readEvidenceImage(file,done,fail){
  if(!["image/jpeg","image/png","image/webp","image/heic","image/heif",""].includes(file.type)||file.size>25000000){fail("Choose a supported photo under 25 MB.");return;}
  const reader=new FileReader();
  reader.onerror=()=>fail("Unable to read photo.");
  reader.onload=()=>{
   const data=reader.result;
   if(typeof data==="string"&&data.length<=450000&&/^data:image\/(?:jpeg|png|webp);base64,/.test(data)){done(data);return;}
   // Large native camera photos need resizing for the local demo storage limit.
   const img=new Image();
   img.onerror=()=>fail("This photo format could not be decoded. Try JPEG or choose another image.");
   img.onload=()=>{
    try{
     const canvas=document.createElement("canvas"),ctx=canvas.getContext("2d");
     const max=Math.max(img.naturalWidth,img.naturalHeight);
     if(!max||!ctx)throw Error("Photo cannot be resized.");
     for(const edge of [1600,1200,900,640]){
      const ratio=Math.min(1,edge/max);
      canvas.width=Math.max(1,Math.round(img.naturalWidth*ratio));canvas.height=Math.max(1,Math.round(img.naturalHeight*ratio));
      ctx.fillStyle="#ffffff";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
      for(const quality of [.85,.7,.55]){
       const out=canvas.toDataURL("image/jpeg",quality);
       if(out.startsWith("data:image/jpeg;base64,")&&out.length<=450000){done(out);return;}
      }
     }
     fail("Photo remains too large for demo storage. Choose a smaller photo.");
    }catch(e){fail(e.message);}
   };
   img.src=data;
  };
  reader.readAsDataURL(file);
 }
 function photos(){
  const root=section("field4"),selected=state.jobs.find(j=>j.id===focusedJob),quoteOptions=[["","Select quote"],...state.quotes.map(q=>[q.id,q.id+" · "+q.description])];
  let busy=false,selection=0,prepared=null,preparedFile=null;
  const preview=node("div",null,"camera-preview"),notice=node("p","No photo selected."),error=node("p",null,"error");error.setAttribute("role","alert");
  function choose(controls,key){
   const other=key==="camera"?"file":"camera",file=controls[key].files?.[0];if(!file)return;
   controls[other].value="";const token=++selection;prepared=null;preparedFile=null;preview.replaceChildren();error.textContent="";notice.textContent="Preparing "+file.name+"…";
   readEvidenceImage(file,data=>{
    if(token!==selection)return;prepared=data;preparedFile=file;
    const image=node("img");image.src=data;image.alt="Selected evidence preview";preview.replaceChildren(image);notice.textContent="Photo ready. Check it, then save linked evidence.";
   },message=>{if(token!==selection)return;notice.textContent="Photo not ready.";error.textContent=message;});
  }
  const f=form("",[{name:"quoteId",label:"Quotation",type:"select",required:true,options:quoteOptions,value:selected?.quoteId||""},{name:"stage",label:"Photo stage",type:"select",options:["Before","Progress","After"].map(x=>[x,x]),required:true,value:"Before"},{name:"caption",label:"What does this show?",required:true,maxLength:300,wide:true},{name:"reference",label:"Reference or filename (optional if image selected)",maxLength:200},{name:"camera",label:"Take photo (tablet rear camera)",type:"file",accept:"image/*",capture:"environment",wide:true,onChange:c=>choose(c,"camera")},{name:"file",label:"Choose existing photo",type:"file",accept:"image/*",wide:true,onChange:c=>choose(c,"file")}],v=>{
   if(busy)return;
   if(v.camera&&v.file){msg("Not saved: Choose one camera photo or existing photo.",true);return;}
   const file=v.camera||v.file,j=state.jobs.find(j=>j.quoteId===v.quoteId);
   const submit=data=>{busy=false;write(s=>api.addPhoto(s,{quoteId:v.quoteId,jobId:j?.id??null,stage:v.stage,caption:v.caption,reference:v.reference||file?.name||"",at:now(),data}),"Site evidence linked to quotation and any associated work order.");};
   if(!file){submit(null);return;}
   if(prepared&&preparedFile===file){submit(prepared);return;}
   busy=true;const token=++selection;notice.textContent="Preparing photo for save…";
   readEvidenceImage(file,data=>{if(token!==selection){busy=false;return;}submit(data);},message=>{busy=false;error.textContent=message;msg("Not saved: "+message,true);});
  },{submit:"Save linked evidence",extra:controls=>append(node("div",null,"photo-capture-tools"),actionGroup(button("Open tablet camera",()=>controls.camera.click(),"camera","button-primary"),button("Choose from device",()=>controls.file.click(),"upload")),notice,preview,error)});
  root.append(panel("Before / progress / after evidence",node("p","Take a photo using the tablet camera or choose an existing image. Review the preview, add a caption and save. The same evidence is linked to the quote, job and invoice draft. Only fictional/test images: large photos are resized for this browser-local demo, not retained as full-resolution originals."),f.element));
  for(const q of state.quotes.filter(q=>api.photosFor(state,q.id).length))root.append(photoPanel(q.id,q.id+" · "+q.description));returnJob(root);
 }

 function jobs(){
  for(const [id,mode,title] of [["hub2","hub","Work order register"],["field0","field","My jobs"],["hub3","hub","Scheduling queue"],["field11","field","Scheduled work"]]){
   const r=section(id);let list=newest(state.jobs);
   if(id==="hub3")list=list.filter(j=>["Awaiting scheduling","Scheduled"].includes(j.status));
   if(id==="field11")list=list.filter(j=>j.scheduledDate&&j.status!=="Completed").sort((a,b)=>a.scheduledDate.localeCompare(b.scheduledDate));
   if(id==="field0"){fieldJobPanel(r,list);if(fieldEmployee)list=list.filter(j=>j.technicianId===fieldEmployee);}
   if(id==="hub3")r.append(panel("Reservations",node("p","Reserve one active employee on a local date and time range. Overlaps are rejected. Adjacent bookings are allowed; completed jobs release their active reservation. Multi-person, leave and multi-day calendar not implemented.")));
   if(id==="field11")r.append(panel("Your booked work",node("p","This list shows scheduled date/time reservations. Select the technician in My jobs to filter this view."),link("Choose technician","field0"))); 
   if(id==="field11"&&fieldEmployee)list=list.filter(j=>j.technicianId===fieldEmployee);
   if(id==="field0"){const history=node("details",null,"panel");history.append(node("summary","All work orders / completed history"),jobTable(r,title,list,mode));r.append(history);}else r.append(jobTable(r,title,list,mode));
  }
  const notes=section("field7");notes.append(panel("Add a job note",form("",[{name:"jobId",label:"Work order",type:"select",required:true,options:jobOptions(j=>j.status!=="Completed"),value:focusedJob},{name:"text",label:"Note",type:"textarea",wide:true,required:true,maxLength:1000}],v=>write(s=>api.note(s,v.jobId,v.text,now()),"Job note saved."),{submit:"Save note"}).element),table("All job notes",["Work order","Timestamp","Note"],newest(state.jobs.flatMap(j=>j.notes.map(n=>row([j.id,n.at,n.text]))))));
  const sign=section("field8");sign.append(panel("Record external customer acknowledgement",node("p","This is a record of an acknowledgement obtained outside NORDEK, not a digital signature, legal certificate or automated customer approval."),form("",[{name:"jobId",label:"Completed work order",type:"select",required:true,options:jobOptions(j=>j.status==="Completed"&&!j.signOff),value:focusedJob},{name:"on",label:"Acknowledgement date",type:"date",required:true,value:today()},{name:"name",label:"Customer representative",required:true,maxLength:120},{name:"reference",label:"External acknowledgement / email reference",required:true,maxLength:200,wide:true},{name:"notes",label:"Comments",type:"textarea",wide:true,maxLength:1000}],v=>write(s=>api.signOff(s,v.jobId,v.on,v.name,v.reference,v.notes),"External customer acknowledgement recorded."),{submit:"Record acknowledgement"}).element),table("Completed job acknowledgements",["Work order","Customer","Date","Representative","Reference"],newest(state.jobs.filter(j=>j.status==="Completed")).map(j=>row([j.id,quoteFor(j).customerSnapshot.name,j.signOff?.on||"Not recorded",j.signOff?.name||"—",j.signOff?.reference||"—"]))));
  const timeRows=()=>newest(state.jobs.flatMap(j=>j.timeEntries.map(t=>row([j.id,j.technician||"Unassigned",t.on,units(t.hours),money(t.costRate),money(t.costRate==null?null:Math.round(t.hours*t.costRate/100)),t.detail]))));
  for(const id of ["hub9","field5"]){const r=section(id);r.append(panel("Record labour",form("",[{name:"jobId",label:"In-progress work order",type:"select",required:true,options:jobOptions(j=>j.status==="In progress"),value:focusedJob},{name:"on",label:"Work date",type:"date",required:true,value:today()},{name:"hours",label:"Hours",type:"number",required:true,min:"0.01",max:"24"},{name:"resourceId",label:"Labour resource (optional)",type:"select",options:[["","No labour resource"],...state.resources.filter(r=>r.active&&r.type==="Labour"&&r.unit.toLowerCase()==="hour").map(r=>[r.id,r.name+" · "+money(r.cost)+"/"+r.unit])]},{name:"override",label:"Actual hourly cost ex GST ($); blank uses catalogue cost",type:"number"},{name:"detail",label:"Work performed",type:"textarea",wide:true,required:true,maxLength:300}],v=>write(s=>api.time(s,v.jobId,v.on,v.hours,v.detail,v.resourceId,v.override),"Labour entry saved."),{submit:"Save hours"}).element),table("Labour register",["Work order","Assigned technician","Date","Hours","Cost rate","Recorded cost","Details"],timeRows()));if(id==="field5")returnJob(r);}
  returnJob(notes);returnJob(sign);
 }
 function showMyob(root,jid){
  editor(root,"Send to MYOB (demo)",close=>{
   const payload=api.myobPayload(state,jid),i=state.invoices.find(i=>i.jobId===jid),data=node("textarea",null,"myob-handoff-text");
   data.value=JSON.stringify(payload,null,2);data.readOnly=true;data.rows=12;data.setAttribute("aria-label","Copyable NORDEK handoff data");
   const summary=panel("Invoice handoff",node("p","NOT SENT. MYOB API is not connected. This prepares a local draft and reference only, not a tax invoice or MYOB-compatible import file."),node("p",payload.reference+" · "+payload.customer.name+" · "+money(payload.totalCents)+" incl GST"),table("Approved customer charges",["Description","Quantity","Unit price","Line total"],payload.lines.map(l=>row([l.description,l.quantity,money(l.unitPriceCents),money(l.totalCents)]))),node("p","Subtotal "+money(payload.subtotalCents)+" · GST "+money(payload.gstCents)+" · Total "+money(payload.totalCents)),node("p","For now, copy the details below into your manual accounting process. Photo references are included; actual images are not transferred."),data,photoPanel(payload.quoteId,"Linked evidence"),actionGroup(button("Close",close,"close")));
   return summary;
  });
 }
 function requestMyob(root,jid){
  if(write(s=>api.prepareMyob(s,jid,now()),"MYOB handoff prepared locally. Nothing sent to MYOB."))showMyob(root,jid);
 }
 function invoices(){
  for(const id of ["hub6","field9"]){const r=section(id);r.append(table("Invoice handoff register",["Draft","Work order","Customer","Subtotal","GST","Total","Status","Actions"],newest(state.invoices).map(i=>{const j=state.jobs.find(j=>j.id===i.jobId),q=quoteFor(j);return row([i.id,j.id,q.customerSnapshot.name,money(i.subtotal),money(i.gst),money(i.total),i.myobHandoff?"Prepared locally · Not sent":"Draft only",actionGroup(button("View evidence ("+api.photosFor(state,q.id).length+")",()=>editor(r,"Linked quotation and invoice evidence",close=>append(node("div"),photoPanel(q.id,q.id+" / "+i.id),button("Close",close,"close"))),"info"),id==="hub6"?button(i.myobHandoff?"View MYOB handoff":"Send to MYOB (demo)",()=>requestMyob(r,j.id),"forward"):null)]);})),panel("MYOB billing handoff",node("p","NORDEK prepares the approved charges. The office uses Send to MYOB (demo) to prepare the handoff. No invoice is created in MYOB, no tax invoice issued and no payment posted. A future authorised API integration will replace this local action.")));}
 }
 function metrics(title,values){const grid=node("div",null,"summary-grid");for(const [label,value] of values)grid.append(append(node("div",null,"summary-card"),node("span",label),node("strong",value,"summary-value")));return panel(title,grid);}
 function executive(){
  const statuses=["Draft","Sent","Accepted","Declined","Superseded"];
  const counts=statuses.map(status=>{const qs=state.quotes.filter(q=>q.status===status);return [status,qs.length,money(qs.reduce((n,q)=>n+q.total,0))];});
  const accepted=state.quotes.filter(q=>q.status==="Accepted").reduce((n,q)=>n+q.subtotal,0),drafts=state.invoices.reduce((n,i)=>n+i.subtotal,0),open=state.jobs.filter(j=>j.status!=="Completed").length;
  for(const id of ["executive0","executive1","executive2"]){const r=section(id);r.append(metrics("Quoted and draft values (ex GST)",[["Accepted quotation value",money(accepted)],["Invoice draft value",money(drafts)],["Recognised revenue","Not available"],["Actual profit","Not available"]]),panel("Financial limitations",node("p","No accounting ledger, payments or recognised revenue. These values are not revenue or profit.")));}
  section("executive6").append(table("Quotation pipeline",["Status","Count","Value inc GST"],counts.map(x=>row(x))));
  let value=0,unknown=0;const items=state.items.map(i=>{const qty=api.stock(state,i.id),v=i.cost===null?null:Math.round(qty*i.cost/100);if(v===null&&qty>0)unknown++;else if(v!==null)value+=v;return row([i.sku,i.name,units(qty),money(i.cost),v===null?"Unknown":money(v)]);});
  section("executive7").append(metrics("Inventory valuation (ex GST)",[["Known cost value",money(value)],["Positive stock, cost unknown",String(unknown)],["Items",String(state.items.length)]]),table("Stock cost detail",["SKU","Item","On hand","Unit cost","Known value"],items));
  section("executive11").append(metrics("Operational counts",[["Customers",String(state.customers.length)],["Open jobs",String(open)],["Completed jobs",String(state.jobs.filter(j=>j.status==="Completed").length)],["Invoice drafts",String(state.invoices.length)]]),table("Quotation pipeline",["Status","Count","Value inc GST"],counts.map(x=>row(x))));
 }

 function employees(){
  const r=section("hub13"),defs=[["name","Employee name",160,true],["role","Role / position",120,true],["specialisation","Technical specialisation",160],["email","Work email",160],["phone","Work phone",50],["notes","Notes (no private information)",1000]];
  function edit(e,close){
   const fields=defs.map(([name,label,maxLength,required])=>({name,label,maxLength,required,value:e?.[name]||"",type:name==="email"?"email":name==="phone"?"tel":name==="notes"?"textarea":"text",wide:name==="notes"}));
   fields.push({name:"status",label:"Status",type:"select",options:[["Active","Active"],["Inactive","Inactive"]],value:e?.status||"Active",required:true},{name:"labourResourceId",label:"Default internal hourly labour resource (office configuration)",type:"select",options:[["","Not configured"],...state.resources.filter(r=>r.active&&r.type==="Labour"&&r.unit.toLowerCase()==="hour").map(r=>[r.id,r.name+" · "+money(r.cost)+"/hour"])],value:e?.labourResourceId||""});
   return form(e?"Edit "+e.id:"New fictional employee",fields,v=>write(s=>api.saveEmployee(s,v,e?.id||""),"Employee saved."),{cancel:close}).element;
  }
  r.append(panel("Employee register",button("New employee",()=>editor(r,"Employee details",close=>edit(null,close)),"add","button-primary")),table("Employees",["ID","Name","Role","Specialisation","Work contact","Status","Actions"],newest(state.employees).map(e=>row([e.id,e.name,e.role,e.specialisation||"Not set",[e.phone,e.email].filter(Boolean).join(" / ")||"Not set",e.status,button("Edit",()=>editor(r,"Employee details",close=>edit(e,close)),"edit")],Object.values(e).join(" ")))));
  const active=state.employees.filter(e=>e.status==="Active").length;
  const assigned=state.jobs.filter(j=>j.status!=="Completed"&&j.technicianId).length;
  const manual=state.jobs.filter(j=>j.status!=="Completed"&&!j.technicianId&&j.technician).length;
  section("executive5").append(metrics("Workforce overview",[["Active employees",String(active)],["Inactive employees",String(state.employees.length-active)],["Open jobs linked to employees",String(assigned)],["Open jobs with manual names",String(manual)]]),table("Workload by employee",["Employee","Role","Status","Open jobs","Completed jobs"],state.employees.map(e=>row([e.name,e.role,e.status,state.jobs.filter(j=>j.technicianId===e.id&&j.status!=="Completed").length,state.jobs.filter(j=>j.technicianId===e.id&&j.status==="Completed").length]))));
 }

 function assets(){
  for(const [id,kind] of [["hub7","Fleet"],["hub8","Equipment"]]){
   const r=section(id),list=state.assetRecords.filter(a=>a.kind===kind);
   const defs=[["code","Asset code",50,true],["name","Asset description",160,true],["manufacturer","Manufacturer",120],["model","Model",120],["serial","Serial / VIN",120],...(kind==="Fleet"?[["registration","Registration",50]]:[]),["location","Location / branch",120,true],["notes","Notes",1000]];
   function edit(a,close){
    const fields=defs.map(([name,label,maxLength,required])=>({name,label,maxLength,required,value:a?.[name]||"",type:name==="notes"?"textarea":"text",wide:name==="notes"}));
    fields.push({name:"status",label:"Operational record status",type:"select",options:["Active","Out of service","Retired"].map(x=>[x,x]),value:a?.status||"Active",required:true},{name:"employeeId",label:"Assigned employee",type:"select",options:[["","Unassigned"],...state.employees.filter(e=>e.status==="Active").map(e=>[e.id,e.name])],value:a?.employeeId||""},{name:"purchaseDate",label:"Acquisition date",type:"date",value:a?.purchaseDate||""},{name:"nextService",label:"Next service due date",type:"date",value:a?.nextService||""});
    return form(a?"Edit "+a.id:"New "+kind.toLowerCase()+" record",fields,v=>write(s=>api.saveAsset(s,{...v,kind},a?.id||""),"Asset record saved."),{cancel:close}).element;
   }
   function service(a,close){
    return form("Service entry for "+a.code,[{name:"on",label:"Service date",type:"date",required:true,value:today()},{name:"provider",label:"Provider / technician",maxLength:160},{name:"reference",label:"Service report / reference",required:true,maxLength:200},{name:"cost",label:"Cost ex GST ($), if known",type:"number"},{name:"nextService",label:"Next due date (optional)",type:"date"},{name:"description",label:"Work performed",type:"textarea",wide:true,required:true,maxLength:1000}],v=>write(s=>api.serviceAsset(s,a.id,v),"Service record added."),{cancel:close,submit:"Save service entry"}).element;
   }
   function history(a){return table("Service history",["Date","Work","Provider","Reference","Cost ex GST","Next due"],newest(state.assetServices.filter(x=>x.assetId===a.id)).map(x=>row([x.on,x.description,x.provider||"Not set",x.reference,money(x.cost),x.nextService||"Not set"])));}
   const due=a=>a.status!=="Retired"&&a.nextService&&a.nextService<=today();
   r.append(metrics(kind+" overview",[["Registered assets",String(list.length)],["Active",String(list.filter(a=>a.status==="Active").length)],["Service due / overdue",String(list.filter(due).length)]]),panel(kind+" register",button("New asset",()=>editor(r,"Asset details",close=>edit(null,close)),"add","button-primary")),table(kind,["Code","Description","Model / serial","Location","Assigned","Status","Next service","Actions"],newest(list).map(a=>row([a.code,a.name,[a.manufacturer,a.model,a.serial,a.registration].filter(Boolean).join(" · ")||"Not set",a.location,a.assignedName||"Unassigned",a.status,a.nextService?(a.nextService+(due(a)?" (due)":"")):"Not set",actionGroup(button("Edit",()=>editor(r,"Asset details",close=>edit(a,close)),"edit"),button("History",()=>editor(r,"Asset service history",close=>append(node("div"),history(a),button("Close",close,"close"))),"info"),a.status!=="Retired"?button("Record service",()=>editor(r,"Service entry",close=>service(a,close)),"add"):null)],Object.values(a).join(" ")))));
  }
 }

 function projectOptions(customerId){return [["","No project (standalone job)"],...state.projects.filter(p=>customerId===undefined||p.customerId===customerId).map(p=>[p.id,p.name])];}
 function refreshQuoteProjects(controls){
  const project=controls.projectId,selected=project.value,options=projectOptions(controls.customerId.value);
  project.replaceChildren();for(const [value,label] of options)project.add(new Option(label,value));
  project.value=options.some(([value])=>value===selected)?selected:"";
  project.disabled=options.length===1;
 }
 function documentList(items,title){
  return table(title,["ID","Title","Category","Revision","Reference","Quote / project","Notes"],newest(items).map(d=>row([d.id,d.title,d.category,d.revision,d.reference,[d.quoteId,d.projectId].filter(Boolean).join(" / "),d.notes])));
 }
 function registers(){
  const pr=section("hub12");
  const projectForm=(p,close)=>form(p?"Edit project":"New project",[{name:"customerId",label:"Customer",type:"select",required:true,options:[["","Select customer"],...state.customers.map(c=>[c.id,c.name])],value:p?.customerId||""},{name:"name",label:"Project name",required:true,maxLength:160,value:p?.name||""},{name:"manager",label:"Project manager",required:true,maxLength:120,value:p?.manager||""},{name:"site",label:"Site",maxLength:500,value:p?.site||""},{name:"target",label:"Target completion",type:"date",value:p?.target||""},{name:"status",label:"Status",type:"select",options:["Planned","Active","On hold","Completed"].map(x=>[x,x]),value:p?.status||"Planned"},{name:"notes",label:"Scope / notes",type:"textarea",wide:true,maxLength:1000,value:p?.notes||""}],v=>write(s=>api.saveProject(s,v,p?.id||""),"Project saved."),{cancel:close}).element;
  pr.append(panel("Projects group larger engagements",node("p","A project is optional on a quote. Once approved, the associated work order and invoice draft inherit that relationship through the quote. Small jobs remain standalone."),button("New project",()=>editor(pr,"Project details",close=>projectForm(null,close)),"add","button-primary")),table("Project register",["ID","Project","Customer","Manager","Target","Status","Quotes","Jobs","Actions"],state.projects.map(p=>{
   const qs=state.quotes.filter(q=>q.projectId===p.id),js=state.jobs.filter(j=>qs.some(q=>q.id===j.quoteId));
   return row([p.id,p.name,state.customers.find(c=>c.id===p.customerId).name,p.manager,p.target||"Not set",p.status,qs.length,js.length,actionGroup(button("Edit",()=>editor(pr,"Project details",close=>projectForm(p,close)),"edit"),button("View linked work",()=>editor(pr,"Project records",close=>append(node("div"),table("Quotations",["Quote","Scope","Status"],qs.map(q=>row([q.id,q.description,q.status]))),table("Work orders",["Job","Status"],js.map(j=>row([j.id,j.status]))),documentList(state.documentRefs.filter(d=>d.projectId===p.id||qs.some(q=>q.id===d.quoteId)),"Linked document references"),button("Close",close,"close"))),"info"))]);
  })));
  const docs=section("hub11"),quoteOptions=[["","No direct quote"],...state.quotes.map(q=>[q.id,q.id+" · "+q.description])];
  docs.append(panel("Document references",node("p","Store a reference once against a quote or project, and view it from the job. This prototype records metadata and revision only; it does not store files, certify current versions or grant access."),button("New document reference",()=>editor(docs,"Document metadata",close=>form("",[{name:"title",label:"Title",required:true,maxLength:160},{name:"category",label:"Category",type:"select",options:api.docTypes.map(x=>[x,x]),required:true},{name:"revision",label:"Revision",required:true,maxLength:40},{name:"reference",label:"Document ID / storage reference",required:true,maxLength:300},{name:"quoteId",label:"Quotation (optional)",type:"select",options:quoteOptions},{name:"projectId",label:"Project (optional)",type:"select",options:projectOptions()},{name:"notes",label:"Notes",type:"textarea",wide:true,maxLength:1000}],v=>write(s=>api.addDocument(s,v),"Document reference linked."),{cancel:close}).element),"add","button-primary")),documentList(state.documentRefs,"Document register"));
  const cr=section("hub10");
  const obligationForm=(o,close)=>form(o?"Edit obligation":"New obligation",[{name:"category",label:"Category",type:"select",required:true,options:api.obligationTypes.map(x=>[x,x]),value:o?.category||"Other"},{name:"title",label:"Obligation / review",required:true,maxLength:160,value:o?.title||""},{name:"owner",label:"Responsible owner",required:true,maxLength:120,value:o?.owner||""},{name:"due",label:"Expiry or review date",type:"date",required:true,value:o?.due||today()},{name:"reference",label:"Evidence reference (blank = missing)",maxLength:300,value:o?.reference||""},{name:"notes",label:"Notes",type:"textarea",wide:true,maxLength:1000,value:o?.notes||""}],v=>write(s=>api.saveObligation(s,v,o?.id||""),"Obligation saved."),{cancel:close}).element;
  const obligationRows=editable=>state.obligations.map(o=>row([o.category,o.title,o.owner,o.due,api.dueStatus(o,today()),o.reference||"Missing",...(editable?[button("Edit",()=>editor(cr,"Obligation details",close=>obligationForm(o,close)),"edit")]:[])]));
  cr.append(panel("What compliance is for",node("p","Track evidence and due dates for training, calibration, induction, insurance and other obligations. A recorded reference is not proof that a requirement is satisfied. No automatic certification or notifications."),button("New obligation",()=>editor(cr,"Obligation details",close=>obligationForm(null,close)),"add","button-primary")),table("Obligation register",["Category","Obligation","Owner","Due","Review status","Evidence","Actions"],obligationRows(true)));
  section("executive9").append(table("Compliance review",["Category","Obligation","Owner","Due","Review status","Evidence"],obligationRows(false)));
  for(const [route,category,desc] of [["field6","Site safety","Review the applicable approved site documents with the responsible person before work. References below do not establish safety or authorisation."],["field10","Manual","Find the approved equipment manual reference related to the job. No actual file is stored here."]]){
   const r=section(route),j=state.jobs.find(x=>x.id===focusedJob),items=(j?api.documentsFor(state,j.quoteId):state.documentRefs).filter(d=>d.category===category);
   r.append(panel(category+" references",node("p",desc),node("p",j?"Selected work order: "+j.id:"All fictional references; open a job card first to filter by job."),link("My jobs","field0")),documentList(items,category+" register"));returnJob(r);
  }
 }
function signaturePad(label,saved=null){
 const root=node("div",null,"signature-pad"),canvas=node("canvas"),caption=node("p",label+" · demo only");
 canvas.width=600;canvas.height=180;canvas.setAttribute("aria-label",label);
 const ctx=canvas.getContext?.("2d");let strokes=saved?JSON.parse(JSON.stringify(saved)):[],active=null,pointer=null;
 function draw(){
  if(!ctx)return;
  ctx.fillStyle="#ffffff";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.strokeStyle="#152638";ctx.lineWidth=3;ctx.lineCap="round";ctx.lineJoin="round";
  for(const stroke of [...strokes,...(active?[active]:[])]){ctx.beginPath();stroke.forEach((p,i)=>{const x=p[0]*canvas.width/1000,y=p[1]*canvas.height/1000;if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y);});ctx.stroke();}
 }
 function point(e){const rect=canvas.getBoundingClientRect();return [Math.round(Math.min(1000,Math.max(0,(e.clientX-rect.left)/rect.width*1000))),Math.round(Math.min(1000,Math.max(0,(e.clientY-rect.top)/rect.height*1000)))];}
 if(ctx&&!saved){
  canvas.addEventListener("pointerdown",e=>{if(pointer!==null||strokes.length>=30)return;e.preventDefault();pointer=e.pointerId;canvas.setPointerCapture?.(pointer);active=[point(e)];draw();});
  canvas.addEventListener("pointermove",e=>{if(pointer!==e.pointerId||!active)return;e.preventDefault();if(active.length<1000&&strokes.reduce((n,x)=>n+x.length,0)+active.length<4000)active.push(point(e));draw();});
  const end=e=>{if(pointer!==e.pointerId)return;if(active?.length>1)strokes.push(active);active=null;pointer=null;draw();};
  canvas.addEventListener("pointerup",end);canvas.addEventListener("pointercancel",end);
 }
 draw();root.append(caption);
 if(ctx)root.append(canvas);else root.append(node("p","Drawing unavailable on this browser. Typed demo acknowledgement remains available."));
 if(!saved)root.append(button("Clear signature",()=>{strokes=[];active=null;pointer=null;draw();},"delete"),node("p","Draw with finger or stylus, or use the typed demo acknowledgement. Do not enter real signatures."));
 return {element:root,value:()=>strokes.length?strokes:null};
}
function flowDetails(label,content,open=false){const d=node("details",null,"flow-secondary");d.open=open;return append(d,node("summary",label),content);}
function revealFlow(){flowFocus?.scrollIntoView({block:"start"});flowFocus?.focus?.({preventScroll:true});}
function flowWrite(fn,message){const ok=write(fn,message);if(ok)revealFlow();return ok;}

function fieldFlow(){
 if(simpleLegacy){legacyFieldFlow();return;}
 const r=section("flow");flowFocus=r;
 const open=state.shifts.filter(s=>!s.out);
 if(!flowEmployee&&open.length===1)flowEmployee=open[0].employeeId;
 const sh=api.activeShift(state,flowEmployee),emp=state.employees.find(e=>e.id===flowEmployee);
 const act=(fn,message)=>flowWrite(fn,message);
 const go=(id,tool="")=>{flowVisit=id;simpleMode="job";simpleTool=tool;fieldFlow();revealFlow();};
 const day=()=>{simpleMode="day";simpleTool="";flowVisit="list";fieldFlow();revealFlow();};
 const top=panel("",append(node("div",null,"simple-top"),node("strong","NORDEK FIELD"),node("span",sh?"On shift · "+emp.name:"Off shift")));
 r.append(top);
 if(!sh||simpleMode==="day"){
  const selector=node("select");selector.setAttribute("aria-label","Guided FIELD technician");selector.add(new Option("Choose technician",""));
  for(const e of state.employees.filter(e=>e.status==="Active"))selector.add(new Option(e.name,e.id));selector.value=flowEmployee;
  selector.addEventListener("change",()=>{flowEmployee=selector.value;day();});
  const setup=panel("My day",selector);
  if(!state.fieldTraining)setup.append(button("Load complete visit example",()=>{if(act(s=>api.training(s,now()),"Training records ready.")){flowEmployee=state.fieldTraining.employeeId;day();}},"add"));
  if(!state.exampleLoaded)setup.append(button("Load assigned-job example",()=>{if(act(s=>api.example(s,today(),now()),"Assigned example ready.")){flowEmployee=state.employees.at(-1).id;day();}},"add"));
  r.append(setup);
  if(!emp)return;
  if(!sh){r.append(panel("",button("Start shift",()=>act(s=>api.shiftOpen(s,flowEmployee,now()),"Shift started."),"start","button-primary")));return;}
  const onBreak=sh.breaks.length&&!sh.breaks.at(-1).end;
  r.append(panel("Shift",actionGroup(button(onBreak?"End break":"Break",()=>act(s=>api.shiftEvent(s,sh.id,onBreak?"Resume":"Break",now()),"Shift updated."),"pause"),button("Clock out",()=>act(s=>api.closeShift(s,sh.id,now()),"Admin summary prepared locally; not emailed."),"stop"))));
  if(onBreak)return;
  const visits=state.visits.filter(v=>v.employeeId===flowEmployee&&!v.variationOf);
  const list=panel("Today's jobs");
  for(const v of newest(visits)){const c=state.customers.find(c=>c.id===v.customerId),p=api.pendingVariation(state,v.id);list.append(button(c.name+" · "+(v.completion?"Completed":v.deferred?"Deferred":"Continue job"),()=>go(p?.id||v.id),"forward"));}
  for(const j of state.jobs.filter(j=>j.technicianId===flowEmployee&&j.status==="Scheduled"&&!state.visits.some(v=>v.jobId===j.id))){
   const q=quoteFor(j);list.append(button(q.customerSnapshot.name+" · "+q.description,()=>{if(act(s=>api.openVisit(s,{employeeId:flowEmployee,jobId:j.id},now()),"Assigned visit opened."))go(state.visits.at(-1).id);},"forward"));
  }
  r.append(list, panel("New site visit",form("",[{name:"customerId",label:"Customer",type:"select",required:true,options:[["","Select customer"],...state.customers.map(c=>[c.id,c.name])],value:state.fieldTraining?.employeeId===flowEmployee?state.fieldTraining.customerId:""},{name:"site",label:"Site (optional)",maxLength:500}],x=>{if(act(s=>api.openVisit(s,{...x,employeeId:flowEmployee},now()),"Visit opened."))go(state.visits.at(-1).id);},{submit:"New quotation"}).element));
  r.append(button("Legacy workflow / recovery",()=>{simpleLegacy=true;legacyFieldFlow();},"settings"));return;
 }
 let v=state.visits.find(x=>x.id===flowVisit);
 if(!v){day();return;}
 const parent=v.variationOf?state.visits.find(x=>x.id===v.variationOf):null,pending=api.pendingVariation(state,v.id);
 if(pending){flowVisit=pending.id;fieldFlow();return;}
 const q=state.quotes.find(x=>x.id===v.quoteId),j=state.jobs.find(x=>x.id===v.jobId),phase=api.phase(state,v);
 const c=state.customers.find(x=>x.id===v.customerId);
 const card=panel(c.name,node("p",v.site+" · "+(parent?"Additional work":q?.description||"Site visit")),button("My day",day,"back"));
 card.className+=" simple-job";r.append(card);flowFocus=card;
 const siblings=parent?api.variations(state,parent.id):api.variations(state,v.id);
 const root=parent||v,approved=[root,...siblings].filter(x=>x.jobId);
 const total=approved.reduce((n,x)=>n+state.quotes.find(q=>q.id===x.quoteId).total,0);
 if(approved.length)card.append(panel("Approved work",...approved.map(x=>{const q=state.quotes.find(q=>q.id===x.quoteId);return append(node("div",null,"simple-line"),node("strong",q.description),node("span",money(q.total)));}),append(node("div",null,"simple-line"),node("strong","Approved customer total"),node("strong",money(total)))));
 if(v.completion){card.append(panel("Job completed",node("p","Invoice handoff prepared locally. "+(siblings.length?"Linked drafts remain separate in this candidate.":"Nothing sent to MYOB.")),button(parent?"Return to original job":"Back to today",()=>parent?go(parent.id):day(),"forward","button-primary")));return;}
 if(v.deferred){card.append(panel("Deferred",node("p",v.deferred.reason),v.variationDeclined?null:button("Resume visit",()=>act(s=>api.resumeVisit(s,v.id,now()),"Review current conditions."),"start"),parent?button("Return to original job",()=>go(parent.id),"back"):null));return;}
 function safetyForm(){return form("Safety review",[{name:"reviewer",label:"Responsible reviewer",required:true,value:emp.name,maxLength:120},{name:"notes",label:"Applicable hazards, controls and requirements",type:"textarea",required:true,wide:true,maxLength:1000},{name:"result",label:"Outcome",type:"select",options:[["Hold","Unresolved issue / hold"],["Reviewed","Requirements reviewed"]],value:"Hold"},{name:"confirm",label:"Confirm applicable requirements reviewed",type:"select",options:[["no","Not confirmed"],["yes","Confirmed (demo)"]]}],x=>{simpleTool="";act(s=>api.assess(s,v.id,x,now()),"Review recorded.");},{submit:"Save safety review"}).element;}
 function photoForm(stage){
  const preview=node("div",null,"camera-preview");
  const f=form("Photo / evidence",[{name:"stage",label:"Stage",type:"select",options:(j?.status==="In progress"?["Before","Progress","After"]:["Before"]).map(x=>[x,x]),value:stage},{name:"caption",label:"Caption",required:true,maxLength:300},{name:"visibility",label:"Share evidence",type:"select",options:[["Internal only","Internal only"],...(!q||q.status==="Draft"?[["Quotation","Quotation"]]:[]),["Completion report","Completion report"],["Invoice","Invoice"]],value:"Internal only"},{name:"reference",label:"Reference (optional with photo)",maxLength:200},{name:"camera",label:"Camera / device",type:"file",accept:"image/*",capture:"environment"}],x=>{
   const save=data=>{const previous=simpleTool;simpleTool=previous==="finish-photo"?"finish":"";if(!act(s=>api.photo(s,v.id,{...x,data,reference:x.reference||x.camera?.name||""},now()),"Evidence saved."))simpleTool=previous;};
   if(!x.camera)save(null);else readEvidenceImage(x.camera,data=>{const img=node("img");img.src=data;img.alt=x.caption;preview.replaceChildren(img,button("Save photo",()=>save(data),"save","button-primary"));},e=>msg("Not saved: "+e,true));
  },{submit:"Save evidence",extra:controls=>append(node("div"),button("Open camera",()=>controls.camera.click(),"camera"),preview)});return f.element;
 }
 function tools(){const bar=node("div",null,"simple-tools");bar.append(button("Photo",()=>go(v.id,"photo"),"camera"),!parent?button("Add work",()=>go(v.id,"extra"),"add"):button("Original job",()=>go(parent.id),"back"),button(v.timer?.running?"Pause":"Resume",()=>act(s=>v.timer?.running?api.pauseTimer(s,v.id,now()):api.resumeTimer(s,v.id,today(),now()),"Timer updated."),v.timer?.running?"pause":"start"),button("Safety / hold",()=>go(v.id,"safety"),"warning"));r.append(bar);}
 if(phase==="Safety review"||simpleTool==="safety"){card.append(safetyForm());return;}
 if(phase==="Before evidence"){card.append(photoForm("Before"));return;}
 if(phase==="Quotation"){
  const packages=state.packages.filter(p=>!state.packages.some(n=>n.code===p.code&&n.version>p.version));
  const chosen=new Map(),lines=node("div"),totalLabel=node("p","Select work");
  function refresh(){lines.replaceChildren();let subtotal=0;for(const [id,qty] of chosen){const p=packages.find(x=>x.id===id);try{const estimate=api.previewPackage(state,id,qty);subtotal+=estimate.sale;lines.append(append(node("div",null,"simple-line"),node("strong",p.name),node("span",qty+" "+p.unit+" · "+money(estimate.sale)),button("Remove",()=>{chosen.delete(id);refresh();},"delete")));}catch(e){lines.append(node("p",e.message,"error"));}}
   totalLabel.textContent="Total incl GST "+money(api.sums([{total:subtotal}]).total);}
  const pick=form("Select work",[{name:"packageId",label:"Standard task / package",type:"select",required:true,options:[["","Select work"],...packages.map(p=>[p.id,p.name])]},{name:"measurement",label:"Quantity",type:"number",min:"0.01",value:"1",required:true}],x=>{chosen.set(x.packageId,x.measurement);refresh();},{submit:"Add task"}).element;
  if(!parent&&state.fieldTraining?.customerId===v.customerId){chosen.set(state.fieldTraining.packageId,"1");refresh();}
  card.append(pick,lines,totalLabel,button("Review price",()=>{if(!chosen.size){msg("Not saved: Select work first.",true);return;}act(s=>api.visitQuote(s,v.id,{customerId:v.customerId,description:[...chosen.keys()].map(id=>packages.find(p=>p.id===id).name).join(" + ").slice(0,200),issued:today(),lines:[...chosen].map(([packageId,measurement])=>({packageId,measurement}))}),"Quotation saved.");},"forward","button-primary"),flowDetails("Manual / individual items",quoteForm(null,()=>{},"normal",v)));return;
 }
 if(phase==="Present quotation"){card.append(customerDocument(q),button("Present quotation",()=>act(s=>api.present(s,v.id,today()),"Ready for customer acceptance."),"forward","button-primary"));return;}
 if(phase==="Customer acceptance"){
  const sig=signaturePad("Customer signature");card.append(customerDocument(q),form("",[{name:"name",label:"Customer name",required:true,maxLength:120},{name:"po",label:"PO reference (optional)",maxLength:120},{name:"confirm",label:"Accept displayed scope and price?",type:"select",options:[["no","Not accepted"],["yes","Accept (demo)"]]}],x=>act(s=>api.accept(s,v.id,{...x,on:today(),signature:sig.value()},now()),"Customer approval recorded."),{submit:"Accept quotation",extra:()=>sig.element}).element);
  if(parent)card.append(flowDetails("Decline additional work",form("",[{name:"reason",label:"Reason",required:true}],x=>act(s=>api.declineVariation(s,v.id,{...x,on:today()},now()),"Additional work declined."),{submit:"Decline"}).element));return;
 }
 if(phase==="Reserve materials"||phase==="Start work"){
  const d=new Date(),minutes=d.getHours()*60+d.getMinutes(),end=Math.min(1439,minutes+Math.max(15,api.suggestedMinutes(q))),clock=m=>String(Math.floor(m/60)).padStart(2,"0")+":"+String(m%60).padStart(2,"0");
  card.append(panel("Ready to start",node("p","Stock reservation and booking are checked automatically."),form("",[{name:"start",label:"Booking start",type:"time",value:j.booking?.start||clock(minutes),required:true},{name:"end",label:"Booking finish",type:"time",value:j.booking?.end||clock(end),required:true}],x=>act(s=>api.beginSimple(s,v.id,{...x,on:today()},now()),"Work started."),{submit:"Start work"}).element),flowDetails("Defer / arrange supply",form("",[{name:"reason",label:"Reason",required:true}],x=>act(s=>api.defer(s,v.id,x.reason,now()),"Deferred."),{submit:"Defer"}).element));return;
 }
 if(phase==="Work and completion"){
  const info=api.labourInfo(state,v.id,now());
  if(simpleTool==="photo"||simpleTool==="finish-photo")card.append(photoForm(simpleTool==="finish-photo"?"After":"Progress"),button("Back",()=>go(v.id,simpleTool==="finish-photo"?"finish":""),"back"));
  else if(simpleTool==="extra"){card.append(form("Additional work",[{name:"reason",label:"What extra work is needed?",required:true,maxLength:300}],x=>{if(act(s=>api.openVariation(s,v.id,x.reason,now()),"Original work paused."))go(state.visits.at(-1).id);},{submit:"Quote extra work"}).element,button("Cancel",()=>go(v.id),"close"));}
  else if(simpleTool==="finish"){
   const sig=signaturePad("Customer completion signature"),fields=v.allocation.map(x=>({name:"qty-"+x.itemId,label:state.items.find(i=>i.id===x.itemId).name+" · planned "+units(x.quantity),type:"number",min:units(x.used),max:units(x.quantity),value:units(x.quantity),required:true}));
   const after=api.photosFor(state,v.quoteId).some(p=>p.stage==="After");
   card.append(panel("Finish job",node("p","Recorded labour: "+units(info.recorded)+" h + "+info.elapsedMinutes+" min unconfirmed"),after?node("p","After evidence recorded."):button("Take after photo",()=>go(v.id,"finish-photo"),"camera"),form("",[...fields,{name:"summary",label:"Completed work / exceptions",value:q.description,required:true,maxLength:1000},{name:"name",label:"Customer name",value:v.acceptance?.name||"",required:true,maxLength:120},{name:"reconcile",label:"Actual materials confirmed?",type:"select",options:[["no","Review quantities"],["yes","Confirmed"]]},{name:"confirm",label:"Customer acknowledges completion?",type:"select",options:[["no","Not confirmed"],["yes","Confirmed (demo)"]]}],x=>act(s=>api.finishSimple(s,v.id,{...x,on:today(),quantities:Object.fromEntries(v.allocation.map(r=>[r.itemId,x["qty-"+r.itemId]])),signature:sig.value()},now()),"Job completed. Local invoice draft ready."),{submit:"Done",extra:()=>sig.element}).element,flowDetails("Correct actual time",form("",[{name:"hours",label:"Actual hours",type:"number",min:"0.01",required:true},{name:"confirm",label:"Confirm actual time",type:"select",options:[["no","Review"],["yes","Confirmed"]]}],x=>act(s=>api.logActual(s,v.id,{...x,on:today(),detail:q.description},now()),"Actual labour saved."),{submit:"Record correction"}).element),button("Return to work",()=>go(v.id),"back")));
  }else card.append(panel("Work in progress",node("p",(info.running?"Timer running":"Timer paused")+" · "+info.elapsedMinutes+" min"),button("Finish job",()=>go(v.id,"finish"),"check","button-primary")));
  card.append(photoPanel(q.id));tools();
 }
}

function legacyFieldFlow(){
 const r=section("flow");flowFocus=r;
 if(!flowEmployee){const open=state.shifts.filter(s=>!s.out);if(open.length===1)flowEmployee=open[0].employeeId;}
 const sh=api.activeShift(state,flowEmployee);
 const employee=node("select");employee.setAttribute("aria-label","Guided FIELD technician");
 employee.add(new Option("Select technician",""));
 for(const e of state.employees.filter(e=>e.status==="Active"))employee.add(new Option(e.name,e.id));
 employee.value=flowEmployee;
 employee.addEventListener("change",()=>{flowEmployee=employee.value;flowVisit="";fieldFlow();});
 const setup=panel("Guided FIELD · start here",node("p","One visit from arrival to invoice. Fictional training only; no secure login, legal signature or safety certification."),employee);
 if(sh){const d=node("details",null,"flow-secondary");d.append(node("summary","Change technician / training setup"),setup);r.append(d);}else r.append(setup);
 if(!sh&&!state.fieldTraining)r.append(panel("Try a complete fictional visit",node("p","Creates a training customer, technician, 20 terminals and a $145 ex GST package requiring five terminals. Use four, return one; the shift summary suggests replenishing two to the reorder level of 18."),button("Load complete visit example",()=>{if(flowWrite(s=>api.training(s,now()),"Training catalogue and customer loaded.")){flowEmployee=state.fieldTraining.employeeId;flowVisit="";fieldFlow();}},"add","button-primary")));
 if(!sh&&!state.exampleLoaded)r.append(button("Load training records",()=>{if(flowWrite(s=>api.example(s,today(),now()),"Training records loaded.")){flowEmployee=state.employees.at(-1).id;fieldFlow();}},"add"));
 if(!flowEmployee)return;
 if(!sh){r.append(panel("Attendance",button("Clock in",()=>flowWrite(s=>api.shiftOpen(s,flowEmployee,now()),"Clocked in."),"start","button-primary")));return;}
 const onBreak=sh.breaks.length&&!sh.breaks.at(-1).end;
 r.append(panel("Attendance",node("p",sh.id+" · "+new Date(sh.in).toLocaleString()+" · "+(onBreak?"On break":"Working")),
 actionGroup(button(onBreak?"End break":"Start break",()=>flowWrite(s=>api.shiftEvent(s,sh.id,onBreak?"Resume":"Break",now()),"Attendance updated."),"check"),
 button("Clock out & prepare Admin summary",()=>flowWrite(s=>api.closeShift(s,sh.id,now()),"Shift closed. Summary prepared locally; not emailed."),"check"))));
 if(onBreak)return;
 const visits=state.visits.filter(v=>v.employeeId===flowEmployee),active=visits.filter(v=>!v.completion&&!v.deferred);
 if(!flowVisit){const available=active.filter(x=>!api.pendingVariation(state,x.id));if(available.length===1)flowVisit=available[0].id;}
 const v=visits.find(x=>x.id===flowVisit);
 const visitList=panel("Your site visits",...newest(visits).map(x=>button(x.id+" · "+api.phase(state,x),()=>{flowVisit=x.id;fieldFlow();revealFlow();},"forward")));
 if(v){const d=node("details",null,"flow-secondary");d.append(node("summary","Other visits / history"),visitList);r.append(d);}else r.append(visitList);
 if(!v){
  const options=[["","New quotation"],...state.jobs.filter(j=>j.technicianId===flowEmployee&&j.status==="Scheduled"&&!state.visits.some(v=>v.jobId===j.id)).map(j=>[j.id,j.id+" · "+quoteFor(j).description])];
  r.append(panel("Arrive on site",form("Open new quote or assigned job",[{name:"jobId",label:"Assigned work order (optional)",type:"select",options},{name:"customerId",label:"Customer (new quote only)",type:"select",options:[["","Select customer"],...state.customers.map(c=>[c.id,c.name])],value:state.fieldTraining?.employeeId===flowEmployee?state.fieldTraining.customerId:""},{name:"site",label:"Site address / confirmation",maxLength:500,value:state.fieldTraining?.employeeId===flowEmployee?"Fictional Adelaide workshop":""}],values=>{
    if(flowWrite(s=>api.openVisit(s,{...values,employeeId:flowEmployee},now()),"Visit created.")){flowVisit=state.visits.at(-1).id;fieldFlow();}
   },{submit:"Open visit"}).element));return;
 }
 const q=state.quotes.find(q=>q.id===v.quoteId),j=state.jobs.find(j=>j.id===v.jobId),phase=api.phase(state,v),parent=v.variationOf?state.visits.find(x=>x.id===v.variationOf):null,pending=api.pendingVariation(state,v.id);
 const card=panel(v.id+" · "+phase,node("p",state.customers.find(c=>c.id===v.customerId).name+" | "+v.site),node("p",[v.quoteId,v.jobId,state.invoices.find(i=>i.jobId===v.jobId)?.id].filter(Boolean).join(" / ")),button("Back to visits",()=>{flowVisit="list";fieldFlow();revealFlow();},"back"));
 r.prepend(card);flowFocus=card;card.className+=" guided-current";card.setAttribute("tabindex","-1");
 const goVisit=id=>{flowVisit=id;fieldFlow();revealFlow();};
 if(parent)card.append(panel("Additional work / variation",node("p","Original quotation "+parent.quoteId+" · "+parent.jobId+" | "+v.variationReason),node("p","Separate customer approval and linked invoice draft. Original signed price remains unchanged."),button("Return to original job",()=>goVisit(parent.id),"back")));
 if(pending){card.append(panel("Original work paused for additional quotation",node("p","Continue the linked variation before returning to the original scope."),button("Continue variation "+pending.id,()=>goVisit(pending.id),"forward","button-primary")));return;}
 if(!parent&&api.variations(state,v.id).length)card.append(flowDetails("Linked additional work",append(node("div"),...api.variations(state,v.id).map(x=>button(x.id+" · "+(x.quoteId||"Draft")+" · "+api.phase(state,x),()=>goVisit(x.id),"forward")))));
 const steps=["Safety review","Before evidence","Quotation","Present quotation","Customer acceptance","Pre-start review","Reserve materials","Start work","Work and completion","Completed"];
 const current=phase==="Safety review"&&v.jobId?"Pre-start review":phase;
 const hints={"Safety review":v.jobId?"Review current site conditions before starting or continuing work.":"Record the initial site assessment. Unresolved issues put the visit on hold.","Before evidence":"Take a before photo or enter a fictional evidence reference. Once saved, the quotation opens automatically.","Quotation":"Before evidence saved. Select the work and save the quotation. For the training customer, the service package is already selected.","Present quotation":"Check the customer-facing scope and total, then present the quotation.","Customer acceptance":"Record the customer name, optional PO reference and acknowledgement.","Reserve materials":"Check stock availability and reserve the planned materials.","Start work":"Confirm the booking date and time, then start work.","Work and completion":"Record actual parts and labour, capture after evidence, then obtain customer acknowledgement.","Completed":"Job complete. Invoice handoff is prepared locally. Return to visits or clock out.","Deferred":"This visit is deferred. Resume it when ready and review safety again."};
 const next=panel("Next step: "+current,node("p",hints[phase]||"Continue the current visit."));
 next.className+=" flow-next";next.setAttribute("role","status");card.append(next);
 const progress=node("details",null,"flow-secondary");progress.append(node("summary","View full visit progress"),append(node("div",null,"flow-steps"),...steps.map(step=>{const p=node("span",step,step===current?"flow-current":"");if(step===current)p.setAttribute("aria-current","step");return p;})));card.append(progress);
 if(v.completion||v.deferred){if(q)card.append(photoPanel(q.id));if(v.acceptance?.signature)card.append(signaturePad("Recorded quote acknowledgement",v.acceptance.signature).element);if(v.completion?.signature)card.append(signaturePad("Recorded completion acknowledgement",v.completion.signature).element);if(v.completion){if(parent)card.append(button("Continue original job",()=>goVisit(parent.id),"forward","button-primary"));card.append(actionGroup(button("Continue to next visit",()=>{flowVisit="list";fieldFlow();revealFlow();},"forward","button-primary"),button("Clock out & prepare summary",()=>flowWrite(s=>api.closeShift(s,sh.id,now()),"Shift closed. Summary prepared locally; not emailed."),"check")));const report=panel("Customer completion evidence",node("p","Only evidence explicitly selected for completion report appears here."));for(const p of api.visiblePhotos(state,v.quoteId,"Completion report")){const box=node("div",null,"evidence-card");if(p.data){const img=node("img");img.src=p.data;img.alt=p.caption;box.append(img);}box.append(node("p",p.caption+" · "+p.reference));report.append(box);}card.append(report);}card.append(node("p",v.completion?"Completion recorded; invoice handoff prepared locally.":"Deferred: "+v.deferred.reason));if(v.deferred&&!v.variationDeclined)card.append(button("Resume deferred visit",()=>flowWrite(s=>api.resumeVisit(s,v.id,now()),"Visit resumed; review conditions again."),"forward"));return;}
 const review=()=>form(v.jobId?"Pre-start safety / compliance review":"Initial quotation site assessment",[{name:"reviewer",label:"Responsible reviewer (fictional)",required:true,maxLength:120},{name:"notes",label:"Hazards, controls, induction, permit and document references / outstanding issues",type:"textarea",wide:true,required:true,maxLength:1000},{name:"result",label:"Review outcome",type:"select",options:[["Hold","Unresolved issue / hold"],["Reviewed","Applicable requirements reviewed"]],value:"Hold"},{name:"confirm",label:"Reviewed with responsible person?",type:"select",options:[["no","Not confirmed"],["yes","Confirmed (demo)"]]}],x=>flowWrite(s=>api.assess(s,v.id,x,now()),"Safety review recorded."),{submit:"Save review"}).element;
 card.append(node("p","Safety status: "+(v.assessment.at(-1)?.result||"Not reviewed")+". Not a substitute for required WHS documentation, competent review or authorisation."));
 if(phase==="Safety review"){card.append(review());if(j?.status!=="In progress")card.append(flowDetails("Cannot proceed? Defer visit",form("Defer work",[{name:"reason",label:"Reason for deferral",required:true,maxLength:300}],x=>flowWrite(s=>api.defer(s,v.id,x.reason,now()),"Visit deferred."),{submit:"Defer visit"}).element));return;}
 const safety=node("details",null,"panel");safety.append(node("summary","Review changed conditions / place on hold"),review());card.append(safety);
 const preview=node("div",null,"camera-preview"),notice=node("p","Capture a fictional image or enter an evidence reference.");
 const evidenceForm=form("",[{name:"stage",label:"Stage",type:"select",options:(j?.status==="In progress"?["Before","Progress","After"]:["Before"]).map(x=>[x,x]),value:j?.status==="In progress"?"After":"Before"},{name:"caption",label:"Caption",required:true,maxLength:300},{name:"visibility",label:"Evidence visibility",type:"select",options:[["Internal only","Internal only"],...(!q||q.status==="Draft"?[["Quotation","Include in customer quotation"]]:[]),["Completion report","Include in completion report"],["Invoice","Include with invoice handoff"]],value:"Internal only"},{name:"reference",label:"Reference (or filename)",maxLength:200},{name:"camera",label:"Take photo using rear camera",type:"file",accept:"image/*",capture:"environment",wide:true}],x=>{
  const save=data=>flowWrite(s=>api.photo(s,v.id,{...x,data,reference:x.reference||x.camera?.name||""},now()),phase==="Before evidence"?"Before evidence saved. Continue to the displayed next step.":"Evidence saved against visit.");
  if(!x.camera){save(null);return;}
  readEvidenceImage(x.camera,data=>{const img=node("img");img.src=data;img.alt="Captured photo";preview.replaceChildren(img);notice.textContent="Review image, then confirm save.";preview.append(button("Confirm photo",()=>save(data),"save"));},e=>msg("Not saved: "+e,true));
 },{submit:"Prepare / save evidence",extra:c=>append(node("div"),button("Open tablet camera",()=>c.camera.click(),"camera"),notice,preview)});
 const evidence=panel("In-context site photos",node("p","Save the quote draft before adding another photo; saving evidence refreshes this screen."),evidenceForm.element,q?photoPanel(q.id):append(node("div"),...v.prePhotos.map(p=>{const box=node("div");if(p.data){const img=node("img");img.src=p.data;img.alt=p.caption;box.append(img);}box.append(node("p",p.stage+" · "+p.caption+" · "+p.reference+" · "+(p.visibility||"Internal only")));return box;})));
 if(phase==="Before evidence")card.append(evidence);
 else if(phase!=="Work and completion")card.append(flowDetails("View / add site photos (optional)",evidence));
 if(phase==="Quotation")card.append(quoteForm(null,()=>{}, "normal",v));
 else if(phase==="Present quotation"){
  card.append(panel("Review customer quotation",node("p",q.id+" · "+money(q.total)+" including GST"),actionGroup(button("Present quotation",()=>flowWrite(s=>api.present(s,v.id,today()),"Quotation presented locally."),"forward","button-primary"),button("Open print / PDF view",()=>openCustomerPrint(q),"print"))),customerDocument(q));
  const edit=node("details");edit.append(node("summary","Edit draft quotation"),quoteForm(q,()=>{},"normal",v));card.append(edit);
 }else if(phase==="Customer acceptance"){
  const sig=signaturePad("Customer quote signature");
  card.append(customerDocument(q),button("Open print / PDF view",()=>openCustomerPrint(q),"print"),form("Customer acceptance (demo only)",[{name:"name",label:"Customer representative",required:true,maxLength:120},{name:"po",label:"Customer PO reference (if supplied)",maxLength:120},{name:"confirm",label:"Customer confirms quoted scope and total?",type:"select",options:[["no","Not accepted"],["yes","Accepted (demo)"]]}],x=>flowWrite(s=>api.accept(s,v.id,{...x,on:today(),signature:sig.value()},now()),"Approval recorded and work order created."),{submit:"Record acceptance",extra:()=>sig.element}).element);
  if(parent)card.append(flowDetails("Customer declines additional work",form("Record decline",[{name:"reason",label:"Reason",required:true,maxLength:200}],x=>flowWrite(s=>api.declineVariation(s,v.id,{...x,on:today()},now()),"Variation declined. Original signed quote unchanged."),{submit:"Record decline"}).element));
 }else if(phase==="Reserve materials"){
  const rows=api.plan(state,v).map(x=>row([state.items.find(i=>i.id===x.itemId).sku,units(x.quantity),units(api.stock(state,x.itemId)-api.held(state,x.itemId))]));
  card.append(table("Required stock",["SKU","Planned","Available"],rows));
  card.append(node("p","Logical reservation only. No physical warehouse-to-van transfer. Stock is deducted on actual usage."),button("Reserve planned materials",()=>flowWrite(s=>api.release(s,v.id),"Materials reserved."),"check","button-primary"));
 }else if(phase==="Start work"){
  if(parent&&state.jobs.find(x=>x.id===parent.jobId)?.status==="In progress")card.append(node("p","Additional work uses the original site attendance on the same day; no second overlapping technician reservation."));
  card.append(form("Confirm booking and start work",[{name:"on",label:"Work date",type:"date",value:today(),required:true},{name:"start",label:"Reservation start",type:"time",value:j.booking?.start||"09:00",required:true},{name:"end",label:"Reservation end",type:"time",value:j.booking?.end||"10:00",required:true}],x=>flowWrite(s=>api.start(s,v.id,x,now()),"Work started."),{submit:"Start work"}).element);
 }else if(phase==="Work and completion"){
  if(!parent){const extra=form("Quote extra work",[{name:"reason",label:"What changed / what was discovered?",required:true,maxLength:300}],x=>{if(flowWrite(s=>api.openVariation(s,v.id,x.reason,now()),"Original work paused. Review and quote the additional scope.")){goVisit(state.visits.at(-1).id);}},{submit:"Create additional quotation"}).element;const more=flowDetails("Additional work details",extra);
   card.append(panel("Found another fault or extra work?",node("p","Pause the original job and quote the additional scope for customer approval."),button("Add additional work / variation",()=>{more.open=true;more.scrollIntoView({block:"start"});},"add","button-primary"),more));}
  const used=panel("Actual materials",v.allocation.length?table("Reserved / used materials",["SKU","Reserved","Used","Unused"],v.allocation.map(x=>row([state.items.find(i=>i.id===x.itemId).sku,units(x.quantity),units(x.used),units(x.quantity-x.used)]))):node("p","No stock-linked materials were included in this quotation. Nothing was reserved. If additional parts are needed, quote the additional work before using them."));
  if(v.allocation.some(x=>x.used<x.quantity))used.append(form("Record actual parts consumed",[{name:"itemId",label:"Reserved item",type:"select",required:true,options:v.allocation.filter(x=>x.used<x.quantity).map(x=>[x.itemId,state.items.find(i=>i.id===x.itemId).sku]),value:v.allocation.find(x=>x.used<x.quantity).itemId},{name:"quantity",label:"Quantity used",type:"number",required:true,min:"0.01",value:"1"}],x=>flowWrite(s=>api.use(s,v.id,x.itemId,x.quantity,now()),"Actual usage recorded."),{submit:"Record usage"}).element);
  const logged=j.timeEntries.length>0,after=api.photosFor(state,v.quoteId).some(p=>p.stage==="After"),usedAny=v.allocation.some(x=>x.used>0);
  const materialsFirst=!v.materialsReviewedAt&&!logged&&!after;
  const materialStep=flowDetails("1. Record / review materials"+(usedAny?" · usage recorded":""),used,materialsFirst);
  card.append(materialStep);
  const li=api.labourInfo(state,v.id,now());
  const labourForm=append(node("div"),node("p","Quoted labour: "+li.estimated+" min · Reserved time: "+(li.reserved===null?"Not set":li.reserved+" min")+" · Recorded actual: "+units(li.recorded)+" h"),node("p",li.running?"Job timer running · "+li.elapsedMinutes+" unconfirmed minutes.":li.pending?"Job timer paused · "+li.elapsedMinutes+" unconfirmed minutes.":"Job timer stopped. Start it to measure further work; older work without a timer requires manual confirmation."),actionGroup(li.running?button("Pause job timer",()=>flowWrite(s=>api.pauseTimer(s,v.id,now()),"Job timer paused."),"check"):button("Resume job timer",()=>flowWrite(s=>api.resumeTimer(s,v.id,today(),now()),"Job timer started."),"start"),li.pending?button("Confirm timer & continue",()=>flowWrite(s=>api.confirmTimer(s,v.id,now()),"Actual timer labour recorded."),"check","button-primary"):null),node("p","The timer pauses for breaks, safety holds, variations and shift close. Review captured time before recording; the quoted price does not change."),flowDetails("Manual actual-time correction / untracked work",form("Confirm actual labour",[{name:"hours",label:"Actual hours (confirm or correct)",type:"number",required:true,min:"0.01",max:"24",value:li.pendingHours?String(li.pendingHours):""},{name:"detail",label:"Work performed (edit if needed)",required:true,maxLength:300,value:q.description},{name:"confirm",label:"Actual time is correct?",type:"select",options:[["no","Review time"],["yes","Confirmed"]],value:"no"}],x=>flowWrite(s=>api.logActual(s,v.id,{...x,on:today()},now()),"Actual labour recorded."),{submit:"Confirm labour & continue"}).element));
  const labourStep=flowDetails("2. Actual labour"+(logged?" · recorded":""),labourForm,(!logged||li.pending)&&!materialsFirst);
  used.append(button("Continue to labour",()=>flowWrite(s=>api.reviewMaterials(s,v.id,now()),"Materials reviewed. Next: confirm actual labour."),"forward","button-primary"));
  card.append(labourStep);
  card.append(flowDetails("3. After evidence"+(after?" · recorded":""),evidence,logged&&!li.pending&&!after));
  next.append(node("p",materialsFirst?"Current task: record actual materials, or continue to labour if none were used.":!logged||li.pending?"Current task: confirm job timer or actual labour. You can reopen materials if more parts were used.":!after?"Current task: save after evidence.":"Current task: customer sign-off and stock reconciliation."));
  const sig=signaturePad("Customer completion signature");
  card.append(flowDetails("4. Customer sign-off and invoice",form("Completion and customer acknowledgement",[{name:"summary",label:"Work completed / outstanding items",type:"textarea",wide:true,required:true,maxLength:1000},{name:"name",label:"Customer representative (typed demo)",required:true,maxLength:120},{name:"confirm",label:"Customer acknowledges work?",type:"select",options:[["no","Not acknowledged"],["yes","Acknowledged (demo)"]]},{name:"reconcile",label:"Actual usage entered; release unused allocation?",type:"select",options:[["no","Not reconciled"],["yes","Confirmed"]]}],x=>flowWrite(s=>api.finish(s,v.id,{...x,on:today(),signature:sig.value()},now()),"Completed. Invoice handoff prepared locally; unused allocation released."),{submit:"Finish visit & prepare invoice",extra:()=>sig.element}).element,logged&&!li.pending&&after));
 }
 if(j?.status!=="In progress")card.append(flowDetails("Cannot proceed? Defer visit",form("Defer work",[{name:"reason",label:"Reason (stock unavailable / schedule later)",required:true,maxLength:300}],x=>flowWrite(s=>api.defer(s,v.id,x.reason,now()),"Visit deferred."),{submit:"Defer visit"}).element));
}
function shiftSummaries(){
 const r=section("shift-summary"),rows=[];
 for(const s of newest(state.shifts.filter(s=>s.out))){
  const open=()=>editor(r,"Admin summary · not emailed",close=>{
   const data=node("textarea");data.readOnly=true;data.rows=14;
   data.value=["Subject: NORDEK shift summary "+s.id+" (draft – not sent)","Technician: "+state.employees.find(e=>e.id===s.employeeId).name,"Clock in: "+s.in,"Clock out: "+s.out,"Working minutes: "+s.summary.minutes,"","Completed work:",...s.summary.visits.map(v=>[v.visitId,v.quoteId,v.customerPO||"No customer PO",v.jobId,v.invoiceId].join(" | ")),"","Open visits:",...(s.summary.openVisits||[]).map(v=>[v.visitId,v.quoteId,v.jobId,v.status].filter(Boolean).join(" | ")),"","Stock used / replenish:",...s.summary.items.map(i=>i.sku+" | used "+units(i.used)+" | available "+units(i.available)+" | incoming "+units(i.incoming)+" | suggested "+units(i.suggested)+" | supplier POs "+(i.purchaseOrderIds||[]).join(", ")),"","Stock movement references: "+s.summary.movementIds.join(", "),...(s.summary.movements||[]).map(m=>[m.id,m.quoteId,m.customerPO,m.jobId,m.invoiceId,"used "+units(m.used)].filter(Boolean).join(" | ")),"Admin: review invoice handoffs and replenishment before placing orders."].join("\n");
   const visits=table("Completed visits",["Visit","Quote","Customer PO","WO","Invoice"],s.summary.visits.map(v=>row([v.visitId,v.quoteId,v.customerPO,v.jobId,v.invoiceId])));
   const items=table("Replenishment review",["SKU","Used","Available","Incoming","Reorder","Suggested","Outstanding POs"],s.summary.items.map(i=>row([i.sku,units(i.used),units(i.available),units(i.incoming),units(i.reorder),units(i.suggested),(i.purchaseOrderIds||[]).join(", ")])));
   return append(node("div"),visits,table("Open visits carried forward",["Visit","Quote","Work order","Status"],(s.summary.openVisits||[]).map(v=>row([v.visitId,v.quoteId||"—",v.jobId||"—",v.status]))),items,table("Traceable stock consumption",["Movement","Quote","Customer PO","WO","Invoice","Used"],(s.summary.movements||[]).map(m=>row([m.id,m.quoteId||"—",m.customerPO||"—",m.jobId,m.invoiceId||"—",units(m.used)]))),data,button("Close",close,"close"));
  });
  rows.push(row([s.id,state.employees.find(e=>e.id===s.employeeId).name,s.in,s.out,s.summary.minutes,button("View Admin summary",open,"info")]));
 }
 r.append(panel("Shift close / Admin handoff",node("p","One saved summary per closed shift. No email sent. Suggestions reach the reorder threshold after outstanding supplier orders; Admin reviews purchases."),table("Closed shifts",["Shift","Employee","Clock in","Clock out","Working minutes","Actions"],rows)));
}
 function render(){
  customers();quotes();jobs();inventory();catalogue();invoices();executive();employees();assets();demoPanel();photos();registers();fieldFlow();shiftSummaries();
  const counts={customers:state.customers.length,quotes:state.quotes.length,jobs:state.jobs.filter(j=>j.status!=="Completed").length,invoices:state.invoices.length};
  for(const [k,v] of Object.entries(counts))get("summary-"+k).textContent=String(v);
  get("workflow-stats").textContent=counts.customers+" demo customers | "+counts.quotes+" quotations | "+counts.jobs+" open jobs | "+counts.invoices+" invoice drafts";
 }
 function sync(){
  try{state=read();render();}
  catch(e){state=null;for(const el of document.querySelectorAll("[id^='ops-']"))el.replaceChildren(node("p","Data unavailable. Existing records have not been overwritten.","error"));for(const k of ["customers","quotes","jobs","invoices"])get("summary-"+k).textContent="—";get("workflow-stats").textContent="Demo records unavailable";msg("Unable to load demo records: "+e.message,true);}
 }
 window.addEventListener("storage",e=>{if(e.key===key||e.key===priorKey||e.key===oldKey||e.key===null)sync();});
 sync();
 const dialog=get("uat-dialog");const openFeedback=()=>{get("uat-module").value=location.hash||"#home";get("uat-status").textContent="";if(!dialog.open)dialog.showModal();};get("uat-open").addEventListener("click",openFeedback);get("uat-float").addEventListener("click",openFeedback);get("uat-close").addEventListener("click",()=>dialog.close());
 const feedback=get("uat-copy");if(feedback)feedback.addEventListener("click",async()=>{const report="NORDEK user test v0.10.1\nPage: "+(location.hash||"#home")+"\nModule: "+get("uat-module").value+"\nFeedback: "+get("uat-feedback").value;try{await navigator.clipboard.writeText(report);get("uat-status").textContent="Copied. Paste into a message to Christo.";}catch(e){get("uat-feedback").value=report;get("uat-status").textContent="Clipboard unavailable; select and copy the text manually.";}}); 
})();