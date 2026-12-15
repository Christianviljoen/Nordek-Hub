"use strict";
(() => {
 const api=NordekWorkforce, key="nordek.demo.v4", catalogueKey="nordek.demo.v3", priorKey="nordek.demo.v2", oldKey="nordek.demo.v1";
 const get=id=>document.getElementById(id), money=v=>v==null?"Not set":new Intl.NumberFormat("en-AU",{style:"currency",currency:"AUD"}).format(v/100);
 const units=v=>String(v/100), fieldMoney=v=>v==null?"":(v/100).toFixed(2);
 const today=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");};
 const now=()=>new Date().toISOString();
 let state=null,selectedShiftEmployee="",selectedDispatchDate="";
 const activeEditors=new Map();
 const node=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined&&text!==null)e.textContent=String(text);if(cls)e.className=cls;return e;};
 const append=(root,...items)=>{root.append(...items.filter(x=>x!==null&&x!==undefined));return root;};
 function icon(name){const i=node("img",null,"action-icon");i.src="assets/icons/actions/"+name+".svg";i.alt="";i.width=24;i.height=24;return i;}
 function button(label,fn,asset="check",cls=""){const b=node("button",null,cls);b.type="button";append(b,icon(asset),node("span",label));b.addEventListener("click",fn);return b;}
 function link(label,route,asset="forward"){const a=node("a",null,"button-link");a.href="#"+route;return append(a,icon(asset),node("span",label));}
 function panel(title,...items){const p=node("div",null,"panel");if(title)p.append(node("h2",title));return append(p,...items);}
 function msg(text,error=false){get("demo-message").textContent=text;get("demo-message").classList.toggle("error",error);}
 function read(){const raw=localStorage.getItem(key);if(raw!==null)return api.validate(JSON.parse(raw));const catalogue=localStorage.getItem(catalogueKey);if(catalogue!==null)return api.upgrade(JSON.parse(catalogue));const prior=localStorage.getItem(priorKey);if(prior!==null)return api.upgradeV2(JSON.parse(prior));const old=localStorage.getItem(oldKey);return old===null?api.initial():api.migrate(JSON.parse(old));}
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
   input.name=d.name;input.value=d.value??"";input.required=Boolean(d.required);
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
  f.addEventListener("submit",e=>{e.preventDefault();feedback.textContent="";try{const values=Object.fromEntries(Object.entries(controls).map(([k,v])=>[k,v.value]));onSubmit(values);const status=get("demo-message").textContent;if(status.startsWith("Not saved:"))feedback.textContent=status;}catch(err){const text="Not saved: "+err.message;msg(text,true);feedback.textContent=text;}});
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
  if(jobMode)defs.push({name:"jobId",label:"In-progress work order",type:"select",required:true,options:jobOptions(j=>j.status==="In progress")});
  if(!jobMode&&!receiptOnly)defs.push({name:"kind",label:"Movement",type:"select",required:true,options:["Receipt","Issue","Adjustment in","Adjustment out"].map(x=>[x,x])});
  defs.push({name:"quantity",label:"Quantity",type:"number",required:true,min:"0.01",value:"1"},{name:"reference",label:"Delivery, reason or job reference",required:true,maxLength:200,wide:true});
  return form(jobMode?"Record parts used":receiptOnly?"Record goods receipt":"Record stock movement",defs,v=>write(s=>api.movement(s,v.itemId,jobMode?"Job usage":receiptOnly?"Receipt":v.kind,v.quantity,v.reference,now(),jobMode?v.jobId:null),"Stock movement recorded."),{cancel:close,asset:"check"}).element;
 }
 function stockTable(root,edit=false,lowOnly=false){
  const list=state.items.filter(i=>!lowOnly||api.stock(state,i.id)<=i.reorder);
  return table(lowOnly?"At or below reorder level":"Inventory",["SKU","Description","Location","On hand","Reorder","Cost ex GST","Sell ex GST","Supplier",...(edit?["Actions"]:[])],list.map(i=>row([i.sku,i.name,i.location,units(api.stock(state,i.id))+" "+i.unit,units(i.reorder),money(i.cost),money(i.sale),[state.suppliers.find(s=>s.id===i.supplierId)?.name,i.supplier].filter(Boolean).join(" · ")||"Not set",...(edit?[actionGroup(button("Edit",()=>editor(root,"Item details",close=>itemForm(i,close)),"edit"),button("Movement",()=>editor(root,"Stock movement",close=>stockForm(i,close)),"add"))]:[])],Object.values(i).join(" "))));
 }
 function movementTable(items=state.movements){return table("Stock movement history",["ID","Date","SKU","Movement","Quantity","Job / PO","Reference","Cost at movement"],newest(items).map(m=>row([m.id,m.at?m.at.slice(0,10):"Opening",state.items.find(i=>i.id===m.itemId).sku,m.kind,(m.delta>0?"+":"")+units(m.delta),m.jobId||m.purchaseOrderId||"—",m.reference,money(m.unitCost)])));}
 function inventory(){
  const r=section("hub4");r.append(panel("Inventory register",actionGroup(button("New item",()=>editor(r,"Item details",close=>itemForm(null,close)),"add","button-primary"),button("Stock movement",()=>editor(r,"Stock movement",close=>stockForm(null,close)),"add"),button("Catalogue / BOMs",()=>get("ops-catalogue").scrollIntoView({block:"start"}),"forward"))),stockTable(r,true),movementTable());
  const check=section("field3");check.append(stockTable(check));
  const usage=section("field2");usage.append(panel("Manual stock usage",stockForm(null,null,true)),movementTable(state.movements.filter(m=>m.kind==="Job usage")));
  purchasing();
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
  const r=section("catalogue");
  r.append(panel("Item master, BOMs & service packages",node("p","Stock items are maintained above. Use catalogue items for labour, non-stock products, services, consumables, equipment usage and subcontract work. Package versions combine these resources without exposing internal cost to the customer."),actionGroup(button("New catalogue item",()=>editor(r,"Catalogue item",close=>resourceForm(null,close)),"add"),button("New BOM / package",()=>editor(r,"Package builder",close=>packageForm(null,close)),"add","button-primary"))),
   table("Non-stock catalogue",["Code","Name","Type","Unit","Internal cost","Selling price","Status","Actions"],newest(state.resources).map(x=>row([x.code,x.name,x.type,x.unit,money(x.cost),money(x.sale),x.active?"Active":"Inactive",button("Edit resource",()=>editor(r,"Catalogue item",close=>resourceForm(x,close)),"edit")]))),
   table("BOM and service package versions",["Code","Package","Type","Revision","Base measurement","Pricing","Status","Actions"],newest(state.packages).map(p=>row([p.code,p.name,p.kind,p.revision,units(p.baseMeasure)+" "+p.unit,p.mode+" · "+(["Markup","Margin"].includes(p.mode)?units(p.rate)+"%":money(p.rate)),api.latest(state,p)?"Current":"Historical",actionGroup(button("Estimate / view",()=>editor(r,"Package estimate (internal)",close=>packageEstimate(p,close)),"calculate"),api.latest(state,p)?button("New revision",()=>editor(r,"Package builder",close=>packageForm(p,close)),"edit"):null)]))));
 }
 function quoteForm(q,close,startKind="normal"){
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
  function record(entry,controls,extra,feedback){
   const rec={read:()=>({...Object.fromEntries(Object.entries(controls).map(([k,input])=>[k,input.value])),...extra}),feedback};
   for(const input of Object.values(controls))input.addEventListener("input",update);
   lines.push(rec);removeControl(entry,rec);linesRoot.append(entry);update();return rec;
  }
  function addLine(l={},index){
   const entry=node("div",null,"quote-line"),controls={};
   const defs=[{name:"type",label:"Type",options:["Material","Labour","Service"].map(x=>[x,x]),value:l.type||"Material"},{name:"itemId",label:"Optional stock item",options:[["","Manual line"],...state.items.map(i=>[i.id,i.sku+" · "+i.name])],value:l.itemId||""},{name:"description",label:"Line description",required:true,maxLength:200,value:l.description||""},{name:"quantity",label:"Quantity / hours",type:"number",required:true,min:"0.01",max:"10000",value:l.quantity==null?"1":units(l.quantity)},{name:"unitPrice",label:"Unit price ex GST ($)",type:"number",required:true,value:fieldMoney(l.unitPrice)}];
   for(const d of defs)controls[d.name]=lineControl(entry,d);
   controls.itemId.addEventListener("change",()=>{const i=state.items.find(i=>i.id===controls.itemId.value);if(i){controls.type.value="Material";controls.description.value=i.name;controls.unitPrice.value=fieldMoney(i.sale);update();}});
   controls.type.addEventListener("change",()=>{if(controls.type.value!=="Material")controls.itemId.value="";});
   record(entry,controls,{snapshotIndex:index});
  }
  function addPackage(l={},index){
   const entry=node("div",null,"package-line"),old=l.packageSnapshot,versions=state.packages.filter(p=>api.latest(state,p)||p.id===old?.definition.id);
   const first=state.packages.find(p=>p.id===old?.definition.id)||versions[0];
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
  const defs=[{name:"customerId",label:"Customer",type:"select",required:true,options:[["","Select customer"],...state.customers.map(c=>[c.id,c.name])],value:q?.customerId||"",disabled:Boolean(q?.revisesQuoteId),onChange:controls=>{const c=state.customers.find(c=>c.id===controls.customerId.value);if(c&&!controls.siteAddress.value)controls.siteAddress.value=c.siteAddress;}},{name:"description",label:"Job title / scope",required:true,maxLength:200,value:q?.description||""},{name:"issued",label:"Quotation date",type:"date",required:true,value:q?.issued||today()},{name:"validUntil",label:"Valid until",type:"date",value:q?.validUntil||""},{name:"reference",label:"Customer RFQ / reference",maxLength:120,value:q?.reference||""},{name:"presentation",label:"Customer price presentation",type:"select",options:[["Grouped","Grouped packages + individual items"],["Lump sum","One total; all scope listed"]],value:q?.presentation||"Grouped"},{name:"siteAddress",label:"Service site address",type:"textarea",maxLength:500,wide:true,value:q?.siteAddress||""},{name:"terms",label:"Scope details / terms / exclusions (customer-visible)",type:"textarea",maxLength:1000,wide:true,value:q?.terms||""}];
  const add=fn=>{if(lines.length<50)fn();else msg("Maximum 50 quote lines.",true);};
  const f=form(q?"Edit draft "+q.id:"Prepare quotation",defs,v=>{v.lines=lines.map(l=>l.read());write(s=>api.saveQuote(s,v,q?.id||""),"Quotation draft saved. Record sending before customer approval.");},{cancel:close,submit:"Save quotation draft",extra:()=>append(node("div",null,"quote-line-editor"),node("h3","Quotation lines and grouped packages"),linesRoot,actionGroup(button("Add line",()=>add(()=>addLine()),"add"),button("Add catalogue item",()=>add(()=>addResource()),"add"),button("Add BOM / package",()=>add(()=>addPackage()),"add")),total,node("p","Internal estimates are not part of the customer preview. Previously saved recipe and resource costs are retained when editing the same draft line."))});
  if(q)q.lines.forEach((l,i)=>l.packageSnapshot?addPackage(l,i):l.resourceSnapshot&&l.resourceSnapshot.type!=="Stock item"?addResource(l,i):addLine(l,i));
  else if(startKind==="package")addPackage();
  else [{type:"Material"},{type:"Labour",description:"Labour"}].forEach(l=>addLine(l));
  return f.element;
 }
 const quoteFor=j=>state.quotes.find(q=>q.id===j.quoteId);

 function customerDocument(q,printing=false){
  const v=api.customerView(q),box=node("div",null,"customer-preview"),brand=node("img");
  const path=printing?"assets/branding/nordek-logo-pdf.svg":"assets/branding/nordek-logo-letterhead.svg";
  brand.src=printing?new URL(path,document.baseURI).href:path;brand.alt="NORDEK INDUSTRIES";brand.width=240;
  append(box,brand,node("h2","Quotation "+v.id),node("p","Customer: "+v.customer),v.contact?node("p","Attention: "+v.contact):null,v.billingAddress?node("p","Billing: "+v.billingAddress):null,node("p",v.description),node("p","Issued: "+(v.issued||"Unknown")+" · Valid until: "+(v.validUntil||"Not set")),v.site?node("p","Site: "+v.site):null,v.reference?node("p","Reference: "+v.reference):null);
  for(const l of v.lines){const p=node("div",null,"customer-scope-block");append(p,node("h3",l.description),node("p",l.measurement),l.scope.length?append(node("ul"),...l.scope.map(t=>node("li",t))):null,Object.hasOwn(l,"unitPrice")?node("p","Unit rate: "+money(l.unitPrice)+" ex GST"):null,Object.hasOwn(l,"amount")?node("strong",money(l.amount)+" ex GST"):null);box.append(p);}
  append(box,node("p","Subtotal "+money(v.subtotal)+" · GST "+money(v.gst), "preview-totals"),node("h3","Total "+money(v.total)),v.terms?node("p",v.terms):null,node("p","Fictional demonstration quotation · Not an issued business document","preview-disclaimer"));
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
   style.textContent="*{box-sizing:border-box}body{font:14px system-ui,sans-serif;color:#152638;background:#fff;margin:0}main,.customer-preview{max-width:850px;margin:auto;padding:28px}img{max-width:100%;height:auto}p,li{line-height:1.55;white-space:pre-wrap;overflow-wrap:anywhere}.customer-scope-block{border-bottom:1px solid #cbd5e1;padding:12px 0;break-inside:avoid}.preview-totals{font-weight:600}.preview-disclaimer{font-size:11px;color:#475569}.print-controls{padding:12px;text-align:center;background:#e5edf5}.print-controls button{font:inherit;padding:10px 16px}@page{size:A4;margin:16mm}@media print{.print-controls{display:none}.customer-preview{max-width:none;padding:0}}";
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
  if(q.myobQuote)box.append(node("p","MYOB quote reference: "+q.myobQuote));
  if(q.approval)box.append(node("p","Customer approval: "+q.approval.on+" · "+q.approval.reference));
  if(q.decline)box.append(node("p","Declined: "+q.decline.on+" · "+q.decline.reason));
  if(q.superseded)box.append(node("p","Superseded: "+q.superseded.on+" · "+q.superseded.reason+" · Replacement "+q.superseded.replacementId));
  if(q.revisesQuoteId)box.append(node("p","Revision of "+q.revisesQuoteId));
  box.append(internalEstimate(q));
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
  for(const id of ["hub1","field1"]){const r=section(id);r.append(panel("Quotations",actionGroup(button("New quotation",()=>editor(r,"Quotation editor",close=>quoteForm(null,close)),"add","button-primary"),button("New package quotation",()=>editor(r,"Quotation editor",close=>quoteForm(null,close,"package")),"add"),link("Manage catalogue / BOMs","hub4"))));
   r.append(table("Quotation register",["Quote","Customer","Scope","Date","Status","Total inc GST","Actions"],newest(state.quotes).map(q=>row([q.id,q.customerSnapshot.name,q.description,q.issued||"Unknown",q.status,money(q.total),actionGroup(button("View",()=>quoteAction(r,q,"view"),"info"),button("Customer preview",()=>editor(r,"Customer quotation preview",close=>customerPreview(q,close)),"info"),q.myobQuote?null:button("Link MYOB quote",()=>editor(r,"Existing MYOB quote reference",close=>form("",[textField("reference","MYOB quote number")],v=>write(s=>api.setMYOBQuote(s,q.id,v),"MYOB quote reference recorded; no external connection."),{cancel:close}).element),"edit"),q.status==="Draft"?button("Edit",()=>quoteAction(r,q,"edit"),"edit"):null,q.status==="Draft"?button("Mark sent",()=>quoteAction(r,q,"send"),"check"):null,q.status==="Sent"?button("Customer approval",()=>quoteAction(r,q,"approve"),"check"):null,q.status==="Sent"?button("Decline",()=>quoteAction(r,q,"decline"),"close"):null,q.status==="Sent"?button("Revise",()=>quoteAction(r,q,"revise"),"edit"):null)]))));}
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
  const q=quoteFor(j),box=node("div");append(box,node("h3",j.id+" · "+q.description),node("p",j.status+" · Quote "+q.id),node("p","Customer: "+q.customerSnapshot.name+" · "+(q.customerSnapshot.contact||"Contact not set")+" · "+(q.customerSnapshot.phone||"No phone")),node("p","Site: "+(q.siteAddress||q.customerSnapshot.siteAddress||"Not set")),node("p","Approval: "+(q.approval?q.approval.on+" · "+q.approval.reference:"Legacy record; evidence unavailable")),node("p","Scheduled: "+(j.scheduledDate||"Not scheduled")+(j.startTime?" "+j.startTime+"–"+j.endTime:"")+" · Technician: "+(j.technician||"Unassigned")),node("p","Instructions: "+(j.instructions||"Not set")));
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
  const choices=[["","Select active employee"],...state.employees.filter(e=>e.status==="Active").map(e=>[e.id,e.name+" · "+e.role])];
  return form("Reserve technician for "+j.id,[{name:"scheduledDate",label:"Date (Adelaide local time)",type:"date",value:j.scheduledDate||today(),required:true},{name:"technicianId",label:"Employee",type:"select",required:true,options:choices,value:choices.some(c=>c[0]===j.technicianId)?j.technicianId:""},{name:"startTime",label:"Start time",type:"time",required:true,value:j.startTime||"08:00"},{name:"endTime",label:"Finish time",type:"time",required:true,value:j.endTime||"16:00"},{name:"instructions",label:"Site instructions / work requirements",type:"textarea",value:j.instructions,maxLength:1000,wide:true}],v=>write(s=>api.schedule(s,j.id,v),"Technician reserved. Overlapping bookings are rejected."),{cancel:close,submit:"Reserve time"}).element;
 }
 function jobTable(root,title,list,mode){
  return table(title,["Work order","Quote","Customer","Scope","Date","Technician","Status","Actions"],list.map(j=>{const q=quoteFor(j),billed=state.invoices.some(i=>i.jobId===j.id),actions=[button("Open",()=>openJob(root,j.id),"info")];
   if(["Awaiting scheduling","Scheduled"].includes(j.status)&&mode!=="field")actions.push(button(j.status==="Scheduled"?"Reschedule":"Schedule",()=>editor(root,"Scheduling",close=>scheduleForm(j,close)),"edit"));
   if(j.status==="Scheduled"&&mode!=="field")actions.push(button("Release booking",()=>editor(root,"Return job to scheduling queue",close=>form("",[textField("reason","Reason for release")],v=>write(s=>api.releaseSchedule(s,j.id,v.reason),"Reservation released; job returned to queue."),{cancel:close}).element),"close"));
   if(j.status==="Scheduled")actions.push(button("Start",()=>write(s=>api.advance(s,j.id,now()),"Job started."),"start"));
   if(j.status==="In progress")actions.push(link("Log hours","field5"),link("Use parts","field2"),link("Notes","field7"),button("Complete",()=>editor(root,"Complete job",close=>append(node("div"),node("p","Confirm all fictional work, time and parts have been recorded for "+j.id+". Completion makes job entries read-only."),form("",[{name:"on",label:"Completion date",type:"date",value:today(),required:true},{name:"summary",label:"Work completed / outstanding items",type:"textarea",required:true,maxLength:1000,wide:true}],v=>write(s=>api.complete(s,j.id,v.on,v.summary),"Work order completed."),{cancel:close,submit:"Confirm completion",asset:"check"}).element)),"check"));
   if(j.status==="Completed"&&!j.signOff)actions.push(link("Customer acknowledgement","field8"));
   if(j.status==="Completed"&&!billed)actions.push(button("Create invoice draft",()=>write(s=>api.invoice(s,j.id),"Invoice draft created at approved quote value."),"add"));
   return row([j.id,q.id,q.customerSnapshot.name,q.description,j.scheduledDate?j.scheduledDate+" · "+(j.startTime?j.startTime+"–"+j.endTime:"Time not set"):"Not scheduled",j.technician||"Unassigned",j.status,actionGroup(...actions)]);}));
 }
 function jobs(){
  for(const [id,mode,title] of [["hub2","hub","Work order register"],["field0","field","My jobs"],["hub3","hub","Scheduling queue"],["field11","field","Scheduled work"]]){
   const r=section(id);let list=newest(state.jobs);
   if(id==="hub3")list=list.filter(j=>["Awaiting scheduling","Scheduled"].includes(j.status));
   if(id==="field11")list=list.filter(j=>j.scheduledDate&&j.status!=="Completed").sort((a,b)=>a.scheduledDate.localeCompare(b.scheduledDate));
   if(id==="field0")r.append(panel("Technician tools",actionGroup(link("Log hours","field5"),link("Use parts","field2"),link("Job notes","field7"))));
   r.append(jobTable(r,title,list,mode));
  }
  const notes=section("field7");notes.append(panel("Add a job note",form("",[{name:"jobId",label:"Work order",type:"select",required:true,options:jobOptions(j=>j.status!=="Completed")},{name:"text",label:"Note",type:"textarea",wide:true,required:true,maxLength:1000}],v=>write(s=>api.note(s,v.jobId,v.text,now()),"Job note saved."),{submit:"Save note"}).element),table("All job notes",["Work order","Timestamp","Note"],newest(state.jobs.flatMap(j=>j.notes.map(n=>row([j.id,n.at,n.text]))))));
  const sign=section("field8");sign.append(panel("Record external customer acknowledgement",node("p","This is a record of an acknowledgement obtained outside NORDEK, not a digital signature, legal certificate or automated customer approval."),form("",[{name:"jobId",label:"Completed work order",type:"select",required:true,options:jobOptions(j=>j.status==="Completed"&&!j.signOff)},{name:"on",label:"Acknowledgement date",type:"date",required:true,value:today()},{name:"name",label:"Customer representative",required:true,maxLength:120},{name:"reference",label:"External acknowledgement / email reference",required:true,maxLength:200,wide:true},{name:"notes",label:"Comments",type:"textarea",wide:true,maxLength:1000}],v=>write(s=>api.signOff(s,v.jobId,v.on,v.name,v.reference,v.notes),"External customer acknowledgement recorded."),{submit:"Record acknowledgement"}).element),table("Completed job acknowledgements",["Work order","Customer","Date","Representative","Reference"],newest(state.jobs.filter(j=>j.status==="Completed")).map(j=>row([j.id,quoteFor(j).customerSnapshot.name,j.signOff?.on||"Not recorded",j.signOff?.name||"—",j.signOff?.reference||"—"]))));
  const timeRows=()=>newest(state.jobs.flatMap(j=>j.timeEntries.map(t=>row([j.id,j.technician||"Unassigned",t.on,units(t.hours),money(t.costRate),money(t.costRate==null?null:Math.round(t.hours*t.costRate/100)),t.detail]))));
  for(const id of ["hub9","field5"]){const r=section(id);r.append(panel("Record labour",form("",[{name:"jobId",label:"In-progress work order",type:"select",required:true,options:jobOptions(j=>j.status==="In progress")},{name:"on",label:"Work date",type:"date",required:true,value:today()},{name:"hours",label:"Hours",type:"number",required:true,min:"0.01",max:"24"},{name:"resourceId",label:"Labour resource (optional)",type:"select",options:[["","No labour resource"],...state.resources.filter(r=>r.active&&r.type==="Labour"&&r.unit.toLowerCase()==="hour").map(r=>[r.id,r.name+" · "+money(r.cost)+"/"+r.unit])]},{name:"override",label:"Actual hourly cost ex GST ($); blank uses catalogue cost",type:"number"},{name:"detail",label:"Work performed",type:"textarea",wide:true,required:true,maxLength:300}],v=>write(s=>api.time(s,v.jobId,v.on,v.hours,v.detail,v.resourceId,v.override),"Labour entry saved."),{submit:"Save hours"}).element),table("Labour register",["Work order","Assigned technician","Date","Hours","Cost rate","Recorded cost","Details"],timeRows()));}
 }
 function invoices(){
  for(const id of ["hub6","field9"]){const r=section(id);
   function handoff(i,close){const v=api.billing(state,i.id),box=node("div"),a=node("a", "Open MYOB sign-in","button-link");a.href="https://app.myob.com/";a.target="_blank";a.rel="noopener noreferrer";
    const data=node("textarea");data.setAttribute("aria-label","Customer-only billing summary");data.readOnly=true;data.rows=14;data.value=["NORDEK invoice handoff (fictional demo)",v.reference+" | Quote "+v.quote+" | WO "+v.job,v.myobQuote?"Existing MYOB quote: "+v.myobQuote:"MYOB quote reference not recorded","Customer: "+v.customer,"Reference: "+v.customerReference,...v.lines.map(l=>l.description+"\n"+money(l.amount)+" ex GST"),"Subtotal "+money(v.subtotal)+" | GST "+money(v.gst)+" | Total "+money(v.total)].join("\n\n");
    append(box,node("p","No MYOB connection. Copy this customer-only billing summary into MYOB, or open an existing MYOB quote and convert it there. Verify customer, tax code and account mapping. This is not an import file or tax invoice."),data,a,button("Close",close,"close"));return box;
   }
   r.append(table("MYOB handoff queue",["Draft","Work order","Customer","Subtotal","GST","Total","MYOB status","Actions"],newest(state.invoices).map(i=>{const j=state.jobs.find(j=>j.id===i.jobId),q=quoteFor(j);return row([i.id,j.id,q.customerSnapshot.name,money(i.subtotal),money(i.gst),money(i.total),i.myob?"Recorded: "+i.myob.reference:"Awaiting MYOB",actionGroup(button("Prepare MYOB invoice",()=>editor(r,"MYOB handoff",close=>handoff(i,close)),"forward"),i.myob?null:button("Record MYOB reference",()=>editor(r,"Confirm external invoice",close=>form("",[textField("reference","MYOB invoice number"),dateField("on","Invoice date"),textField("note","Note", "",false,300)],v=>write(s=>api.recordMYOB(s,i.id,v),"External MYOB invoice reference recorded."),{cancel:close}).element),"check"))]);})),panel("Accounting boundary",node("p","MYOB is intended to be the accounting system of record. NORDEK only prepares a draft and records a manually verified MYOB invoice reference. No live invoices, payments or tax transactions are created.")));
  }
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
   fields.push({name:"status",label:"Status",type:"select",options:[["Active","Active"],["Inactive","Inactive"]],value:e?.status||"Active",required:true});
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
    fields.push({name:"status",label:"Operational record status",type:"select",options:["Active","Out of service","Retired"].map(x=>[x,x]),value:a?.status||"Active",required:true},{name:"employeeId",label:"Assigned employee",type:"select",options:[["","Unassigned"],...state.employees.filter(e=>e.status==="Active").map(e=>[e.id,e.name])],value:a?.employeeId||""},{name:"purchaseDate",label:"Acquisition date",type:"date",value:a?.purchaseDate||""},{name:"nextService",label:"Next service due date",type:"date",value:a?.nextService||""},{name:"category",label:"Category (tablet, laptop, tool, test instrument, vehicle)",value:a?.category||kind,required:true,maxLength:80},{name:"ownership",label:"Ownership",type:"select",options:choices(["Company","Employee-owned","Leased"]),value:a?.ownership||"Company"},{name:"purchaseCost",label:"Purchase cost ($), if known",type:"number",value:fieldMoney(a?.purchaseCost)},{name:"warranty",label:"Warranty expiry",type:"date",value:a?.warranty||""},{name:"replacement",label:"Planned replacement date",type:"date",value:a?.replacement||""},{name:"assignmentDate",label:"Assignment effective date",type:"date",required:true,value:today()});
    return form(a?"Edit "+a.id:"New "+kind.toLowerCase()+" record",fields,v=>write(s=>api.saveAsset(s,{...v,kind},a?.id||""),"Asset record saved."),{cancel:close}).element;
   }
   function service(a,close){
    return form("Service entry for "+a.code,[{name:"on",label:"Service date",type:"date",required:true,value:today()},{name:"provider",label:"Provider / technician",maxLength:160},{name:"reference",label:"Service report / reference",required:true,maxLength:200},{name:"cost",label:"Cost ex GST ($), if known",type:"number"},{name:"nextService",label:"Next due date (optional)",type:"date"},{name:"description",label:"Work performed",type:"textarea",wide:true,required:true,maxLength:1000}],v=>write(s=>api.serviceAsset(s,a.id,v),"Service record added."),{cancel:close,submit:"Save service entry"}).element;
   }
   function history(a){return table("Service history",["Date","Work","Provider","Reference","Cost ex GST","Next due"],newest(state.assetServices.filter(x=>x.assetId===a.id)).map(x=>row([x.on,x.description,x.provider||"Not set",x.reference,money(x.cost),x.nextService||"Not set"])));}
   const due=a=>a.status!=="Retired"&&a.nextService&&a.nextService<=today();
   r.append(metrics(kind+" overview",[["Registered assets",String(list.length)],["Active",String(list.filter(a=>a.status==="Active").length)],["Service due / overdue",String(list.filter(due).length)]]),panel(kind+" register",button("New asset",()=>editor(r,"Asset details",close=>edit(null,close)),"add","button-primary")),table(kind,["Code","Description","Category / ownership","Model / serial","Location","Assigned","Status","Next service","Warranty","Replacement","Actions"],newest(list).map(a=>row([a.code,a.name,(a.category||kind)+" · "+(a.ownership||"Not set"),[a.manufacturer,a.model,a.serial,a.registration].filter(Boolean).join(" · ")||"Not set",a.location,a.assignedName||"Unassigned",a.status,a.nextService?(a.nextService+(due(a)?" (due)":"")):"Not set",a.warranty?(a.warranty+(a.warranty<today()?" (expired)":"")):"Not set",a.replacement?(a.replacement+(a.replacement<=today()?" (review)":"")):"Not set",actionGroup(button("Edit",()=>editor(r,"Asset details",close=>edit(a,close)),"edit"),button("History",()=>editor(r,"Asset service history",close=>append(node("div"),history(a),table("Assignment history",["Date","Assigned to"],state.assetAssignments.filter(x=>x.assetId===a.id).map(x=>row([x.on,x.name||"Unassigned"]))),button("Close",close,"close"))),"info"),a.status!=="Retired"?button("Record service",()=>editor(r,"Service entry",close=>service(a,close)),"add"):null)],Object.values(a).join(" ")))));
  }
 }

 const employeeChoices=()=>[["","Select employee"],...state.employees.map(e=>[e.id,e.name+(e.status==="Active"?"":" (inactive)")])];
 const activeChoices=()=>employeeChoices().filter(([id])=>!id||state.employees.find(e=>e.id===id).status==="Active");
 const dateField=(name,label,value=today())=>({name,label,type:"date",required:true,value});
 const textField=(name,label,value="",required=true,maxLength=160)=>({name,label,value,required,maxLength});
 const selectField=(name,label,options,value="",required=true)=>({name,label,type:"select",options,value,required});
 const choices=values=>values.map(v=>[v,v]);
 const numeric=(name,label,value="",max="1000000",step="0.01")=>({name,label,type:"number",value,max,step,required:true});
 function scheduleBoard(){
  const root=get("ops-hub3"),field=get("ops-field11"),filter=node("input");filter.type="date";filter.value=selectedDispatchDate||today();filter.setAttribute("aria-label","Schedule date");const output=node("div");
  function draw(){
   output.replaceChildren();const d=filter.value,rows=[];
   for(const e of state.employees.filter(e=>e.status==="Active")){
    const bookings=state.jobs.filter(j=>j.technicianId===e.id&&j.scheduledDate===d&&j.status!=="Completed").map(j=>[j.startTime||"00:00",j.endTime||"23:59",j.id+" · "+quoteFor(j).description,j.status]);
    const blocks=state.unavailability.filter(x=>x.employeeId===e.id&&x.on===d&&!x.cancelled).map(x=>[x.startTime,x.endTime,x.reason,"Unavailable"]);
    const entries=[...bookings,...blocks].sort((a,b)=>a[0].localeCompare(b[0]));
    rows.push(row([e.name,entries.length?entries.map(x=>x[0]+"–"+x[1]+" "+x[2]+" ("+x[3]+")").join("\n"):"No reservations"]));
   }
   output.append(table("Daily technician reservations",["Employee","Reserved time / availability"],rows));
  }
  filter.addEventListener("change",()=>{selectedDispatchDate=filter.value;draw();});draw();
  root.prepend(panel("Dispatch board",node("p","Choose a date to see reservations. Unbooked time is not a guarantee of availability; record leave, travel and training as blocks. One employee per job in this prototype."),filter,output,button("Block unavailable time",()=>editor(root,"Technician unavailability",close=>form("",[selectField("employeeId","Employee",activeChoices()),dateField("on","Date"),{name:"startTime",label:"Start",type:"time",required:true,value:"08:00"},{name:"endTime",label:"Finish",type:"time",required:true,value:"16:00"},textField("reason","Reason (leave, travel, training)")],v=>write(s=>api.block(s,v),"Unavailable time reserved."),{cancel:close}).element),"add"),
   table("Availability blocks",["Employee","Date","Start","Finish","Reason","Status","Action"],newest(state.unavailability).map(x=>row([state.employees.find(e=>e.id===x.employeeId).name,x.on,x.startTime,x.endTime,x.reason,x.cancelled?"Released":"Blocked",x.cancelled?"—":button("Release",()=>write(s=>api.removeBlock(s,x.id),"Availability block released."),"check")])))));
  const employee=node("select"),schedule=node("div");employee.setAttribute("aria-label","Filter technician");for(const [id,label] of [["","All employees"],...employeeChoices().slice(1)])employee.add(new Option(label,id));
  function fieldDraw(){schedule.replaceChildren(table("Technician bookings",["Date","Time","Job","Employee","Site"],state.jobs.filter(j=>j.scheduledDate&&j.status!=="Completed"&&(!employee.value||j.technicianId===employee.value)).sort((a,b)=>(a.scheduledDate+(a.startTime||"")).localeCompare(b.scheduledDate+(b.startTime||""))).map(j=>row([j.scheduledDate,j.startTime?j.startTime+"–"+j.endTime:"Legacy time not set",j.id,j.technician,quoteFor(j).siteAddress||"Not set"]))));}
  employee.addEventListener("change",fieldDraw);fieldDraw();field.prepend(panel("Schedule filter (demo, not access control)",employee,schedule));
 }

 function reportPanel(kinds){
  const out=node("textarea");out.rows=8;out.readOnly=true;out.setAttribute("aria-label","Report CSV output");
  const d=today(),year=Number(d.slice(0,4)),from=kinds.includes("Attendance")?d:String(d.slice(5,7)>="07"?year:year-1)+"-07-01";
  const f=form("Prepare dated CSV report",[selectField("kind","Report",choices(kinds),kinds[0]),dateField("from","From",from),dateField("to","To",d)],v=>{out.value=api.period(state,v);msg("CSV prepared. Copy into a UTF-8 .csv file or download.");},{submit:"Prepare report"});
  return panel("Export for review",node("p",kinds.includes("Attendance")?"Attendance range uses UTC clock-in dates; review open/unapproved shifts and local-date boundaries before payroll.":"Choose the reporting period required by your accountant. This export contains entered records, not a tax calculation."),f.element,out,button("Download CSV",()=>{if(!out.value){msg("Prepare a report first.",true);return;}const url=URL.createObjectURL(new Blob(["\ufeff",out.value],{type:"text/csv;charset=utf-8"}));const a=node("a");a.href=url;a.download="nordek-review-records.csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);},"save"));
 }
 function shiftClock(){
  const r=get("ops-field5"),emp=node("select");emp.setAttribute("aria-label","Demo employee identity");for(const [id,label] of employeeChoices())emp.add(new Option(label,id));
  const status=node("p");function show(){const x=state.shifts.find(s=>s.employeeId===emp.value&&!s.out);status.textContent=x?"Clocked in "+x.in+" · "+(x.breaks.at(-1)&&!x.breaks.at(-1).end?"On break":"Working"):"Not clocked in";}
  emp.value=selectedShiftEmployee;emp.addEventListener("change",()=>{selectedShiftEmployee=emp.value;show();});show();
  r.prepend(panel("Tablet shift clock (demo identity)",node("p","Clock in/out for attendance, and use job labour separately for costing. Sign-in is not authentication. Breaks entered here are unpaid in this demo; verify award and paid-break rules before payroll."),emp,status,actionGroup(...["Clock in","Break start","Break end","Clock out"].map(action=>button(action,()=>{selectedShiftEmployee=emp.value;write(s=>api.shiftEvent(s,emp.value,action,now()),action+" recorded.");},"check")))));
  const office=get("ops-hub9");office.append(reportPanel(["Attendance"]));office.prepend(panel("Attendance review",node("p","Exact timestamps are stored in UTC. Net minutes exclude recorded breaks. No automatic payroll submission or rounding."),table("Shift register",["Employee","Clock in (UTC)","Clock out (UTC)","Unpaid breaks","Net hours","Review"],newest(state.shifts).map(x=>row([x.name,x.in,x.out||"Open",x.breaks.map(b=>b.start+" → "+(b.end||"Open")).join("\n")||"None",api.shiftMinutes(x)===null?"Open":(api.shiftMinutes(x)/60).toFixed(2),x.review?"Reviewed: "+x.review.reviewer:x.out?button("Review shift",()=>editor(office,"Review attendance",close=>form("",[textField("reviewer","Reviewer name")],v=>write(s=>api.reviewShift(s,x.id,now(),v.reviewer),"Review recorded."),{cancel:close}).element),"check"):"Await clock out"])))));
 }
 function fleetLogs(){
  const r=get("ops-hub7"),vehicles=state.assetRecords.filter(a=>a.kind==="Fleet"),options=[["","Select vehicle"],...vehicles.map(a=>[a.id,a.code+" · "+a.name])];
  r.append(panel("Vehicle tax records (no GPS tracking)",node("p","Record odometer trips and fuel receipts. Recorded business/private kilometres are not automatically a valid tax logbook or deduction. Confirm vehicle classification, logbook period and evidence with your accountant."),actionGroup(button("Record trip",()=>editor(r,"Vehicle trip",close=>form("",[selectField("assetId","Vehicle",options),dateField("on","Trip date"),numeric("start","Start odometer (km)","","9999999","1"),numeric("end","End odometer (km)","","9999999","1"),selectField("purposeType","Classification",choices(["Business","Private"]),"Business"),textField("purpose","Trip purpose / destination"),selectField("jobId","Related job (optional)",jobOptions(()=>true),"",false)],v=>write(s=>api.trip(s,v),"Trip recorded."),{cancel:close}).element),"add"),button("Record fuel",()=>editor(r,"Fuel receipt",close=>form("",[selectField("assetId","Vehicle",options),dateField("on","Receipt date"),numeric("odometer","Odometer (km)","","9999999","1"),numeric("litres","Litres","","1000"),numeric("total","Paid total incl GST ($)"),textField("reference","Receipt / docket reference")],v=>write(s=>api.fuel(s,v),"Fuel receipt recorded."),{cancel:close}).element),"add"))),
   table("Vehicle totals (all entered records)",["Vehicle","Business km","Private km","Recorded fuel litres","Fuel paid incl GST"],vehicles.map(a=>{const trips=state.trips.filter(t=>t.assetId===a.id),fuel=state.fuel.filter(f=>f.assetId===a.id);return row([a.code,trips.filter(t=>t.purposeType==="Business").reduce((n,t)=>n+t.end-t.start,0),trips.filter(t=>t.purposeType==="Private").reduce((n,t)=>n+t.end-t.start,0),units(fuel.reduce((n,f)=>n+f.litres,0)),money(fuel.reduce((n,f)=>n+f.total,0))]);})),
   table("Trip log",["Vehicle","Date","Start","End","km","Use","Purpose","Job"],newest(state.trips).map(t=>row([vehicles.find(a=>a.id===t.assetId).code,t.on,t.start,t.end,t.end-t.start,t.purposeType,t.purpose,t.jobId||"—"]))),
   table("Fuel log",["Vehicle","Date","Odometer","Litres","Paid","Receipt"],newest(state.fuel).map(f=>row([vehicles.find(a=>a.id===f.assetId).code,f.on,f.odometer,units(f.litres),money(f.total),f.reference]))),reportPanel(["Trips","Fuel"]));
 }
 function linkFields(v={}){v=v||{};
  return [selectField("linkType","Related record type",choices(Object.keys(api.linkTypes)),v.linkType||"Company"),textField("linkId","Related record ID (blank for company)",v.linkId||"",false,40)];
 }
 function documents(){
  const r=section("hub11"),register=state.documents;
  const edit=(d,close)=>form(d?"Edit document reference":"Register document reference",[textField("title","Document title",d?.title),textField("category","Category (manual, scope, report, certificate)",d?.category),textField("revision","Revision",d?.revision||"1"),...linkFields(d),textField("reference","File location / document reference (metadata only)",d?.reference,true,300),dateField("on","Document date",d?.on||today()),{name:"notes",label:"Notes",type:"textarea",wide:true,value:d?.notes||"",maxLength:500}],v=>write(s=>api.doc(s,v,d?.id||""),"Document reference saved."),{cancel:close}).element;
  const rows=list=>list.map(d=>row([d.id,d.title,d.category,d.revision,d.linkType+" "+d.linkId,d.reference,d.on]));
  r.append(panel("Document register",node("p","Register references to controlled files; no file upload or secure document storage yet. Example records are fictional."),button("New document",()=>editor(r,"Document details",close=>edit(null,close)),"add")),table("Documents",["ID","Title","Category","Revision","Linked record","Reference","Date","Actions"],register.map(d=>row([...rows([d])[0].cells,button("Edit document",()=>editor(r,"Document details",close=>edit(d,close)),"edit")]))));
  section("field10").append(table("Manual references",["ID","Title","Category","Revision","Linked record","Reference","Date"],rows(register.filter(d=>d.category.toLowerCase().includes("manual")))));
 }
 function compliance(){
  const r=section("hub10"),items=state.compliance;
  const status=x=>x.due&&x.due<today()?"Overdue · "+x.status:x.status;
  const edit=(c,close)=>form(c?"Edit reminder":"New compliance reminder",[textField("title","Requirement / evidence to verify",c?.title),textField("category","Category",c?.category),...linkFields(c),textField("owner","Responsible person / role",c?.owner),{name:"due",label:"Review / expiry date",type:"date",value:c?.due||""},selectField("status","Recorded status",choices(["To verify","Current","Action required"]),c?.status||"To verify"),selectField("documentId","Evidence reference (required for Current)",[["","No evidence"],...state.documents.map(d=>[d.id,d.id+" · "+d.title])],c?.documentId||"",false),{name:"notes",label:"Review notes / action",type:"textarea",wide:true,value:c?.notes||"",maxLength:1000}],v=>write(s=>api.compliance(s,v,c?.id||""),"Compliance reminder saved."),{cancel:close}).element;
  const rows=items.map(c=>row([c.title,c.category,c.linkType+" "+c.linkId,c.owner,c.due||"Not set",status(c),c.documentId||"No evidence",c.notes]));
  r.append(panel("What compliance means",node("p","A reminder register for obligations and evidence: insurance, licences/competency, site risk assessments or SWMS when applicable, equipment inspections and expiry dates. Not a legal determination or certification. Assign owners, verify requirements with a competent person, record evidence, and review before due dates."),button("New reminder",()=>editor(r,"Compliance details",close=>edit(null,close)),"add")),table("Compliance register",["Requirement","Category","Linked record","Owner","Due","Status","Evidence","Notes","Action"],items.map((c,i)=>row([...rows[i].cells,button("Edit reminder",()=>editor(r,"Compliance details",close=>edit(c,close)),"edit")]))));
  section("executive9").append(metrics("Review overview",[["Reminders",String(items.length)],["Overdue",String(items.filter(c=>c.due&&c.due<today()).length)],["To verify",String(items.filter(c=>c.status==="To verify").length)]]),table("Risk & compliance",["Requirement","Category","Linked record","Owner","Due","Status","Evidence","Notes"],rows));
  section("field6").append(panel("Site safety",node("p","Check site requirements before work. A register entry does not replace a risk assessment, SWMS where required, induction or competent safety review.")),table("Site safety reminders",["Requirement","Category","Linked record","Owner","Due","Status","Evidence","Notes"],rows.filter((r,i)=>items[i].category==="Site safety")));
 }
 function projects(){
  const r=section("hub12");
  const edit=(p,close)=>form(p?"Edit project":"New project",[selectField("customerId","Customer",[["","Select customer"],...state.customers.map(c=>[c.id,c.name])],p?.customerId||""),textField("name","Project name",p?.name),selectField("status","Status",choices(["Planning","Active","On hold","Completed"]),p?.status||"Planning"),{name:"target",label:"Target completion",type:"date",value:p?.target||""},{name:"description",label:"Project scope",type:"textarea",wide:true,value:p?.description||"",maxLength:1000}],v=>write(s=>api.project(s,v,p?.id||""),"Project saved."),{cancel:close}).element;
  function detail(p,close){const quotes=state.quotes.filter(q=>q.projectId===p.id),jobs=state.jobs.filter(j=>quotes.some(q=>q.id===j.quoteId)),docs=state.documents.filter(d=>d.linkType==="Project"&&d.linkId===p.id);
   return append(node("div"),node("h3",p.name),node("p",p.description),node("p","Target: "+(p.target||"Not set")),table("Linked quotes",["Quote","Scope","Status","Total"],quotes.map(q=>row([q.id,q.description,q.status,money(q.total)]))),table("Derived work orders",["Job","Quote","Status"],jobs.map(j=>row([j.id,j.quoteId,j.status]))),table("Project documents",["Document","Reference"],docs.map(d=>row([d.title,d.reference]))),form("Link existing quotation",[selectField("quoteId","Eligible quotation",[["","Select quote"],...state.quotes.filter(q=>q.customerId===p.customerId&&!q.projectId).map(q=>[q.id,q.id+" · "+q.description])])],v=>write(s=>api.linkProject(s,p.id,v.quoteId),"Quotation linked to project; derived jobs follow."),{submit:"Link quotation",cancel:close}).element);
  }
  r.append(panel("Project register",node("p","A project groups multiple quotes, approved work orders and document references for the same customer. Create before or after a quote. Linking a quote does not approve it or create work."),button("New project",()=>editor(r,"Project details",close=>edit(null,close)),"add")),table("Projects",["ID","Project","Customer","Status","Target","Quotes","Jobs","Actions"],state.projects.map(p=>{const qs=state.quotes.filter(q=>q.projectId===p.id);return row([p.id,p.name,state.customers.find(c=>c.id===p.customerId).name,p.status,p.target||"Not set",qs.length,state.jobs.filter(j=>qs.some(q=>q.id===j.quoteId)).length,actionGroup(button("Open project",()=>editor(r,"Project overview",close=>detail(p,close)),"info"),button("Edit project",()=>editor(r,"Project details",close=>edit(p,close)),"edit"))]);})));
 }
 function admin(){
  const r=section("hub15"),v=state.settings;
  r.append(panel("Administration: company settings & integration preparation",node("p","Administration is for company defaults, MYOB mapping and eventually user accounts, role permissions, audit, numbering and backups. This screen is not a secure administrator role; all local demo users can access it."),form("Business / MYOB configuration",[textField("company","Company display name",v.company),textField("branch","Default branch",v.branch),selectField("product","MYOB product",choices(["Not selected","MYOB Business","AccountRight"]),v.product),textField("companyFile","Company file / business reference (not a secret)",v.companyFile,false),textField("account","Proposed sales account code",v.account,false,40),textField("taxCode","Proposed tax code",v.taxCode,false,20)],x=>write(s=>api.saveSettings(s,x),"Demo settings saved. No connection established."),{submit:"Save settings"}).element),panel("Integration status",node("p","Not connected. No OAuth tokens, passwords or API secrets belong in browser storage or this public repository. A backend and verified MYOB company file are needed.")));
 }
 function render(){
  customers();quotes();jobs();inventory();catalogue();invoices();executive();employees();assets();scheduleBoard();shiftClock();fleetLogs();documents();compliance();projects();admin();
  const counts={customers:state.customers.length,quotes:state.quotes.length,jobs:state.jobs.filter(j=>j.status!=="Completed").length,invoices:state.invoices.length};
  for(const [k,v] of Object.entries(counts))get("summary-"+k).textContent=String(v);
  get("workflow-stats").textContent=counts.customers+" demo customers | "+counts.quotes+" quotations | "+counts.jobs+" open jobs | "+counts.invoices+" invoice drafts";
 }
 function sync(){
  try{state=read();render();}
  catch(e){state=null;for(const el of document.querySelectorAll("[id^='ops-']"))el.replaceChildren(node("p","Data unavailable. Existing records have not been overwritten.","error"));for(const k of ["customers","quotes","jobs","invoices"])get("summary-"+k).textContent="—";get("workflow-stats").textContent="Demo records unavailable";msg("Unable to load demo records: "+e.message,true);}
 }
 window.addEventListener("storage",e=>{if(e.key===key||e.key===catalogueKey||e.key===priorKey||e.key===oldKey||e.key===null)sync();});
 sync();
})();