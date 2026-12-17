"use strict";
const fs=require("node:fs"),path=require("node:path"),ops=require("../assets/field-flow.js"),wsLogic=require("../assets/workspace.js");
function test(){
 let count=0;function eq(a,b){if(a!==b)throw Error("Expected "+b+", got "+a);count++;}
 class Node {
  constructor(tag,text=""){this.tag=tag;this.textContent=text;this.children=[];this.events={};this.value="";this.classList={toggle(){}};}
  append(...items){for(const x of items){if(x instanceof Node)x.parent=this;this.children.push(x);}}
  prepend(...items){for(const x of items){if(x instanceof Node)x.parent=this;}this.children.unshift(...items);}
  replaceChildren(...items){this.children=[];this.append(...items);}
  remove(){if(this.parent)this.parent.children=this.parent.children.filter(x=>x!==this);}
  add(item){this.append(item);}
  addEventListener(k,fn){this.events[k]=fn;}
  setAttribute(k,v){this[k]=v;}
  scrollIntoView(){}
  click(){this.events.click?.();}
  submit(){this.events.submit({preventDefault(){}});}
 }
 class Option extends Node {constructor(text,value){super("option",text);this.value=value;}}
 const ids={},get=id=>ids[id]??(ids[id]=new Node("div")),document={getElementById:get,createElement:t=>new Node(t),querySelectorAll:()=>Object.entries(ids).filter(([k])=>k.startsWith("ops-")).map(([,v])=>v)};
 const events={};let printCalls=0,closed=false;
 document.baseURI="http://127.0.0.1:8768/index.html";
 const printDoc={documentElement:{},head:new Node("head"),body:new Node("body"),createElement:t=>new Node(t)};
 const printWin={document:printDoc,opener:{},print:()=>printCalls++,close:()=>{closed=true;}};
 const window={addEventListener:(k,fn)=>events[k]=fn,open:()=>printWin};const location={hash:""};
 const tinyPng="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a2K0AAAAASUVORK5CYII=";
 class FileReaderMock{readAsDataURL(file){this.result=file.data;this.onload();}}
 class URLMock {constructor(path,base){this.href=base.slice(0,base.lastIndexOf("/")+1)+path;}}
 const legacy=require("../assets/core.js"),old=JSON.stringify(legacy.initial()),stored={"nordek.demo.v1":old};let fail=false;
 const localStorage={getItem:k=>stored[k]??null,setItem:(k,v)=>{if(fail)throw Error("quota");stored[k]=v;}};
 const app=fs.readFileSync(path.join(__dirname,"..","assets/app.js"),"utf8");
 new Function("NordekField","NordekWorkspace","document","window","localStorage","Node","Option","URL","location","FileReader",app)(ops,wsLogic,document,window,localStorage,Node,Option,typeof URL==="undefined"?URLMock:URL,location,FileReaderMock);
 const state=()=>JSON.parse(stored["nordek.demo.v3"]),all=(n,p)=>[...(p(n)?[n]:[]),...n.children.filter(x=>x instanceof Node).flatMap(x=>all(x,p))],txt=n=>n.textContent+n.children.filter(x=>x instanceof Node).map(txt).join("");
 const click=(root,label)=>{const b=all(get(root),x=>x.tag==="button"&&txt(x)===label)[0];if(!b)throw Error("Missing button "+label+" in "+root);b.click();};
 const firstForm=root=>all(get(root),n=>n.tag==="form")[0];
 const set=(f,k,v)=>{const e=all(f,n=>n.name===k)[0];if(!e)throw Error("Missing field "+k);e.value=v;};
 eq(get("summary-customers").textContent,"1");eq(stored["nordek.demo.v3"],undefined);eq(stored["nordek.demo.v1"],old);
 click("ops-hub0","New customer");let f=firstForm("ops-hub0");set(f,"name","Fictional customer");set(f,"email","test@example.invalid");set(f,"contact","Test Contact");f.submit();
 eq(state().customers.length,2);eq(state().customers[1].contact,"Test Contact");eq(get("summary-customers").textContent,"2");eq(stored["nordek.demo.v1"],old);
 click("ops-hub4","Edit");f=firstForm("ops-hub4");set(f,"cost","100");set(f,"sale","150");f.submit();
 eq(state().items.at(0).cost,10000);
 click("ops-hub4","New item");f=firstForm("ops-hub4");set(f,"sku","TEST-NEW");set(f,"name","Test new item");set(f,"unit","each");set(f,"location","TEST");f.submit();eq(state().items.length,4);
 click("ops-hub5","New supplier");f=firstForm("ops-hub5");set(f,"name","Fictional supplier");set(f,"email","supply@example.invalid");f.submit();eq(state().suppliers.length,1);
 click("ops-hub5","New purchase order");f=firstForm("ops-hub5");set(f,"supplierId","SUP-001");
 const pl=all(f,n=>n.className==="purchase-line")[0];set(pl,"itemId","P-001");set(pl,"quantity","5");set(pl,"unitCost","90");f.submit();eq(state().purchaseOrders[0].subtotal,45000);
 click("ops-hub5","Mark ordered");f=firstForm("ops-hub5");set(f,"reference","Demo external order");f.submit();eq(state().purchaseOrders[0].status,"Ordered");
 click("ops-hub5","Receive");f=firstForm("ops-hub5");set(f,"reference","D-1");set(f,"qty-P-001","2");f.submit();eq(state().purchaseOrders[0].status,"Partially received");eq(ops.stock(state(),"P-001"),1000);
 click("ops-hub5","Receive");f=firstForm("ops-hub5");set(f,"reference","D-2");set(f,"qty-P-001","3");f.submit();eq(state().purchaseOrders[0].status,"Received");eq(ops.stock(state(),"P-001"),1300);
 click("ops-hub1","New quotation");f=firstForm("ops-hub1");set(f,"customerId","C-002");set(f,"description","Test install");
 const inputs=all(f,n=>n.tag==="input"||n.tag==="select");
 const addLine=all(f,n=>n.tag==="button"&&txt(n)==="Add line")[0];addLine.click();const lineControls=all(f,n=>n.className==="quote-line");eq(lineControls.length,2);
 const lineInputs=(n)=>all(n,x=>x.tag==="input"||x.tag==="select");
 let li=lineInputs(lineControls[0]);li[2].value="Cable";li[3].value="3";li[4].value="150";
 li=lineInputs(lineControls[1]);li[0].value="Labour";li[2].value="Labour";li[3].value="4";li[4].value="120";
 f.submit();eq(state().quotes[0].total,102300);eq(state().jobs.length,0);
 click("ops-hub1","Mark sent");firstForm("ops-hub1").submit();eq(state().quotes[0].status,"Sent");eq(state().jobs.length,0);
 click("ops-hub1","Customer approval");f=firstForm("ops-hub1");set(f,"reference","Demo email");f.submit();eq(state().jobs[0].status,"Awaiting scheduling");
 click("ops-hub13","New employee");f=firstForm("ops-hub13");set(f,"name","Test technician");set(f,"role","Technician");f.submit();eq(state().employees.length,1);
 click("ops-hub7","New asset");f=firstForm("ops-hub7");set(f,"code","VAN-01");set(f,"name","Demo van");set(f,"location","ADL");set(f,"employeeId","EMP-001");f.submit();eq(state().assetRecords[0].assignedName,"Test technician");
 click("ops-hub7","Record service");f=firstForm("ops-hub7");set(f,"description","Demo service");set(f,"reference","SERV-1");set(f,"cost","125");f.submit();eq(state().assetServices[0].cost,12500);
 click("ops-hub2","Schedule");f=firstForm("ops-hub2");set(f,"technicianId","EMP-001");f.submit();eq(state().jobs[0].status,"Scheduled");eq(state().jobs[0].technicianId,"EMP-001");
 click("ops-field0","Start");eq(state().jobs[0].status,"In progress");
 f=firstForm("ops-field5");set(f,"jobId","WO-001");set(f,"hours","2");set(f,"detail","Installation");f.submit();eq(state().jobs[0].timeEntries[0].hours,200);
 f=firstForm("ops-field2");set(f,"itemId","P-001");set(f,"jobId","WO-001");set(f,"quantity","2");set(f,"reference","Job test");f.submit();eq(ops.stock(state(),"P-001"),1100);
 click("ops-field0","Complete");f=firstForm("ops-field0");set(f,"summary","Completed install");f.submit();eq(state().jobs[0].status,"Completed");eq(state().jobs[0].completion.summary,"Completed install");
 f=firstForm("ops-field8");set(f,"jobId","WO-001");set(f,"name","Demo customer");set(f,"reference","External acceptance");f.submit();eq(state().jobs[0].signOff.name,"Demo customer");
 click("ops-hub2","Create invoice draft");eq(state().invoices[0].total,102300);eq(get("summary-invoices").textContent,"1");
 click("ops-hub0","View / edit");f=firstForm("ops-hub0");set(f,"phone","0400 000 000");f.submit();eq(state().customers[1].phone,"0400 000 000");eq(state().quotes[0].customerSnapshot.phone,"");
 click("ops-hub1","New quotation");click("ops-hub1","New quotation");eq(all(get("ops-hub1"),n=>n.tag==="form").length,1);f=firstForm("ops-hub1");set(f,"customerId","C-002");set(f,"description","Revision test");
 all(f,n=>n.tag==="button"&&txt(n)==="Add line")[0].click();const rlines=all(f,n=>n.className==="quote-line");li=lineInputs(rlines[0]);li[2].value="Material";li[3].value="1";li[4].value="100";li=lineInputs(rlines[1]);li[0].value="Labour";li[2].value="Labour";li[3].value="1";li[4].value="120";f.submit();eq(state().quotes.length,2);
 click("ops-hub1","Mark sent");firstForm("ops-hub1").submit();click("ops-hub1","Revise");f=firstForm("ops-hub1");set(f,"reference","Scope revised");f.submit();eq(state().quotes[1].status,"Superseded");eq(state().quotes[2].status,"Draft");eq(state().quotes[2].revisesQuoteId,"Q-002");eq(state().jobs.length,1);

 // v0.7 catalogue + customer-visible quotation + operational checklist.
 eq(state().packages.length,1);eq(state().resources.length,5);
 click("ops-catalogue","New catalogue item");f=firstForm("ops-catalogue");set(f,"code","LAB-TECH");set(f,"name","Assembly labour");set(f,"unit","hour");set(f,"cost","50");set(f,"sale","100");f.submit();eq(state().resources.length,6);
 click("ops-packages","New BOM / package");f=firstForm("ops-packages");set(f,"code","PANEL");set(f,"name","Panel assembly");set(f,"kind","BOM");set(f,"unit","each");set(f,"mode","Fixed");set(f,"rate","500");set(f,"scope","Build control panel\nTest panel");
 let comp=all(f,n=>n.className==="package-component")[0];set(comp,"sourceId","P-001");set(comp,"quantity","2");f.submit();eq(state().packages.length,2);
 click("ops-hub1","New package quotation");f=firstForm("ops-hub1");set(f,"customerId","C-002");set(f,"description","Lawn example");
 let pkg=all(f,n=>n.className==="package-line")[0];set(pkg,"packageId","PKG-001");set(pkg,"measurement","500");f.submit();
 eq(state().quotes[3].total,35750);eq(state().quotes[3].lines.length,1);eq(ops.quotePlan(state().quotes[3]).estimatedCost,21450);
 click("ops-hub1","Customer preview");let preview=all(get("ops-hub1"),n=>n.className==="customer-preview")[0];
 eq(txt(preview).includes("Complete Lawn Maintenance"),true);eq(txt(preview).includes("Edging along paths"),true);eq(txt(preview).includes("$325.00"),true);eq(txt(preview).includes("$214.50"),false);eq(txt(preview).includes("Grounds labour"),false);eq(txt(preview).includes("$357.50"),true);eq(all(preview,n=>n.tag==="table").length,1);eq(txt(preview).includes("Amount ex GST"),true);eq(txt(preview).includes("Total (incl GST)"),true);click("ops-hub1","Close");
 click("ops-hub1","Mark sent");firstForm("ops-hub1").submit();eq(state().jobs.length,1);
 click("ops-hub1","Customer approval");f=firstForm("ops-hub1");set(f,"reference","Lawn approval");f.submit();eq(state().jobs.length,2);eq(state().jobs[1].status,"Awaiting scheduling");
 click("ops-hub2","Schedule");f=firstForm("ops-hub2");set(f,"technicianId","EMP-001");f.submit();click("ops-field0","Start");eq(state().jobs[1].status,"In progress");
 click("ops-field0","Open");eq(txt(get("ops-field0")).includes("Scope checklist"),true);click("ops-field0","Mark done");eq(state().jobs[1].taskProgress[0].done,true);click("ops-field0","Reopen task");eq(state().jobs[1].taskProgress[0].done,false);
 f=all(get("ops-field0"),n=>n.tag==="form"&&all(n,x=>x.name==="resourceId").length)[0];set(f,"resourceId","R-002");set(f,"quantity","2");set(f,"detail","Mower use");f.submit();eq(state().jobs[1].resourceUsage[0].unitCost,1500);eq(ops.jobCosting(state(),"WO-002").knownCost,3000);click("ops-field0","Close");
 f=firstForm("ops-field5");set(f,"jobId","WO-002");set(f,"hours","2.5");set(f,"resourceId","R-001");set(f,"detail","Mow and edge");f.submit();eq(state().jobs[1].timeEntries[0].costRate,4500);eq(ops.jobCosting(state(),"WO-002").recordedCost,14250);
 click("ops-hub1","New package quotation");f=firstForm("ops-hub1");set(f,"customerId","C-002");set(f,"description","BOM and separate labour");set(f,"presentation","Lump sum");pkg=all(f,n=>n.className==="package-line")[0];set(pkg,"packageId","PKG-002");set(pkg,"measurement","1");
 const addResourceButton=all(f,n=>n.tag==="button"&&txt(n)==="Add catalogue item")[0];addResourceButton.click();const res=all(f,n=>n.className==="resource-line")[0];set(res,"resourceId","R-006");set(res,"description","Extra labour");set(res,"quantity","2");set(res,"unitPrice","100");f.submit();eq(state().quotes[4].subtotal,70000);eq(state().quotes[4].lines.length,2);eq(ops.quotePlan(state().quotes[4]).estimatedCost,30000);
 click("ops-hub1","Customer preview");preview=all(get("ops-hub1"),n=>n.className==="customer-preview")[0];eq(txt(preview).includes("Build control panel"),true);eq(txt(preview).includes("$500.00"),false);eq(txt(preview).includes("$200.00"),false);eq(txt(preview).includes("$770.00"),true);eq(txt(preview).includes("Rate ex GST"),false);eq(txt(preview).includes("Amount ex GST"),false);
 click("ops-hub1","Open print / PDF view");eq(printWin.opener,null);if(closed)throw Error(get("demo-message").textContent);eq(closed,false);eq(txt(printDoc.body).includes("$770.00"),true);eq(txt(printDoc.body).includes("$500.00"),false);eq(txt(printDoc.body).includes("$300.00"),false);eq(txt(printDoc.body).includes("Internal estimated cost"),false);eq(all(printDoc.body,n=>n.tag==="img")[0].src,"http://127.0.0.1:8768/assets/branding/nordek-logo-pdf.svg");all(printDoc.body,n=>n.tag==="button")[0].click();eq(printCalls,1);
 click("ops-hub1","Close");
 const pictures=Object.values(ids).flatMap(n=>all(n,x=>x.tag==="img"));const catalog=JSON.parse(fs.readFileSync(path.join(__dirname,"..","assets/manifest.json"),"utf8"));const paths=new Set(Object.values(catalog.icons.actions).map(i=>i.path));eq(pictures.length>0,true);eq(pictures.every(p=>paths.has(p.src)),true);
 const saved=stored["nordek.demo.v3"];fail=true;click("ops-hub0","New customer");f=firstForm("ops-hub0");set(f,"name","No save");f.submit();eq(stored["nordek.demo.v3"],saved);eq(get("demo-message").textContent,"Not saved: quota");fail=false;
 events.storage({key:"nordek.demo.v3"});eq(get("summary-invoices").textContent,"1");stored["nordek.demo.v3"]="invalid";events.storage({key:"nordek.demo.v3"});eq(get("summary-invoices").textContent,"—");eq(stored["nordek.demo.v1"],old);eq(stored["nordek.demo.v3"],"invalid");
 const prior=require("../assets/operations.js");let v2=prior.initial();v2=prior.saveCustomer(v2,{name:"Prior fictional client"});const v2json=JSON.stringify(v2);stored["nordek.demo.v2"]=v2json;delete stored["nordek.demo.v3"];events.storage({key:"nordek.demo.v3"});
 eq(get("summary-customers").textContent,"2");eq(stored["nordek.demo.v3"],undefined);click("ops-hub0","New customer");f=firstForm("ops-hub0");set(f,"name","Catalogue upgrade client");f.submit();eq(state().version,3);eq(state().customers.length,3);eq(stored["nordek.demo.v2"],v2json);eq(stored["nordek.demo.v1"],old);
 click("ops-hub1","New package quotation");f=firstForm("ops-hub1");set(f,"customerId","C-001");set(f,"description","Negotiated lawn service");
 pkg=all(f,n=>n.className==="package-line")[0];set(pkg,"sellingOverride","300");f.submit();eq(state().quotes.length,0);
 set(pkg,"overrideReason","Customer discount");f.submit();eq(state().quotes[0].total,33000);eq(state().quotes[0].lines[0].packageSnapshot.sale,32500);
 click("ops-hub1","Customer preview");preview=all(get("ops-hub1"),n=>n.className==="customer-preview")[0];eq(txt(preview).includes("$300.00"),true);eq(txt(preview).includes("Customer discount"),false);click("ops-hub1","Close");
 // v0.8: guided example uses real domain transitions; append, never reset.
 const countBefore=state().quotes.length;click("ops-demo","Load guided example");eq(state().exampleLoaded,true);eq(state().quotes.length,countBefore+2);eq(state().jobs.length,2);eq(state().invoices.length,1);eq(state().photos.length,3);eq(state().projects.length,1);eq(state().documentRefs.length,3);eq(state().obligations.length,2);eq(txt(get("ops-field10")).includes("Equipment manual reference"),true);eq(txt(get("ops-field6")).includes("Site induction / risk assessment reference"),true);eq(txt(get("ops-hub12")).includes("Workshop maintenance"),true);eq(txt(get("ops-hub10")).includes("Evidence missing"),true);
 const firstJob=state().jobs[0],qExample=state().quotes.find(q=>q.id===firstJob.quoteId);
 eq(qExample.subtotal,12000);eq(ops.suggestedMinutes(qExample),60);eq(firstJob.booking.start,"09:00");
 click("ops-field0","Open job card");eq(txt(get("ops-field0")).includes("four fitting replacements"),true);click("ops-field0","Start this job");eq(state().jobs[0].status,"In progress");eq(txt(get("ops-field0")).includes("Do the job"),true);click("ops-field0","Close");
 // Existing stock and labour selections cannot be mixed.
 click("ops-hub1","New quotation");f=firstForm("ops-hub1");let line=all(f,n=>n.className==="quote-line")[0],controls=all(line,n=>n.tag==="select"||n.tag==="input");
 controls[0].value="Labour";controls[0].events.change();eq(controls[1].children.some(o=>o.value.startsWith("P-")),false);const labour=state().resources.at(-1);controls[1].value=labour.id;controls[1].events.change();eq(controls[2].value,"Demo technician labour");eq(controls[4].value,"120.00");click("ops-hub1","Cancel");
 click("inventory-tabs","BOMs & standard tasks");eq(get("ops-hub4").hidden,true);eq(get("ops-packages").hidden,false);click("inventory-tabs","Stock items");eq(get("ops-hub4").hidden,false);eq(get("ops-packages").hidden,true);
 // Before/after links appear on the invoice without duplicating the records.
 click("ops-hub6","View evidence (2)");eq(txt(get("ops-hub6")).includes("post-service condition"),true);click("ops-hub6","Close");
 f=firstForm("ops-field4");set(f,"quoteId",firstJob.quoteId);set(f,"stage","After");set(f,"caption","Demo finished fitting");set(f,"reference","TEST-AFTER");f.submit();eq(ops.photosFor(state(),firstJob.quoteId).length,2);eq(state().photos.at(-1).jobId,firstJob.id);
 click("ops-field0","Open job card");click("ops-field0","Site photos");eq(location.hash,"#field4");
 f=firstForm("ops-field4");eq(all(f,n=>n.name==="quoteId")[0].value,firstJob.quoteId);set(f,"stage","Progress");set(f,"caption","Test image attachment");const input=all(f,n=>n.name==="file")[0];input.files=[{name:"demo.png",type:"image/png",size:68,data:tinyPng}];f.submit();eq(state().photos.at(-1).data,tinyPng);eq(state().photos.at(-1).reference,"demo.png");eq(all(get("ops-field4"),n=>n.tag==="img").some(n=>n.src===tinyPng),true);
 click("ops-field4","Return to job card");eq(location.hash,"#field0");eq(txt(get("ops-field0")).includes("Test image attachment"),true);
 click("ops-field0","Site photos");f=firstForm("ops-field4");const camera=all(f,n=>n.name==="camera")[0];eq(camera.capture,"environment");eq(camera.accept,"image/*");
 let cameraOpened=0;camera.events.click=()=>cameraOpened++;click("ops-field4","Open tablet camera");eq(cameraOpened,1);
 set(f,"stage","After");set(f,"caption","Camera test");camera.files=[{name:"camera.jpg",type:"image/png",size:68,data:tinyPng}];camera.events.change();eq(all(get("ops-field4"),n=>n.tag==="img"&&n.alt==="Selected evidence preview").length,1);f.submit();eq(state().photos.at(-1).reference,"camera.jpg");eq(state().photos.at(-1).data,tinyPng);eq(state().photos.at(-1).quoteId,firstJob.quoteId);
 click("ops-hub6","Send to MYOB (demo)");eq(state().invoices.length,1);eq(state().invoices[0].myobHandoff.status,"Prepared locally");eq(txt(get("ops-hub6")).includes("NOT SENT"),true);
 const payload=JSON.parse(all(get("ops-hub6"),n=>n.className==="myob-handoff-text")[0].value);eq(payload.transmitted,false);eq(payload.totalCents,13200);eq(payload.evidence.length,2);
 click("ops-hub6","Close");click("ops-hub6","View MYOB handoff");eq(state().invoices.length,1);click("ops-hub6","Close");
 // Complete a new guided visit from clock-in to shift close, using the real UI handlers.
 click("ops-flow","Use classic step-by-step view");
 const selectTech=all(get("ops-flow"),n=>n["aria-label"]==="Guided FIELD technician")[0];selectTech.value=state().employees.at(-1).id;selectTech.events.change();
 click("ops-flow","Clock in");eq(state().shifts.length,1);
 const flowForm=key=>all(get("ops-flow"),n=>n.tag==="form"&&all(n,x=>x.name===key).length)[0];
 f=flowForm("customerId");set(f,"customerId","C-001");set(f,"site","Fictional visit site");f.submit();eq(state().visits.length,1);
 f=flowForm("reviewer");set(f,"reviewer","Demo reviewer");set(f,"notes","Unresolved demo issue");set(f,"result","Hold");f.submit();eq(ops.phase(state(),state().visits[0]),"Safety review");eq(flowForm("description"),undefined);
 f=flowForm("reviewer");set(f,"reviewer","Demo reviewer");set(f,"notes","Fictional review recorded");set(f,"result","Reviewed");set(f,"confirm","yes");f.submit();eq(ops.phase(state(),state().visits[0]),"Before evidence");
 f=flowForm("caption");set(f,"caption","Before demo");set(f,"visibility","Quotation");set(f,"reference","BEFORE-1");f.submit();eq(state().visits[0].prePhotos.length,1);eq(ops.phase(state(),state().visits[0]),"Quotation");eq(txt(get("ops-flow")).includes("Next step: Quotation"),true);eq(all(get("ops-flow"),n=>n.tag==="details"&&txt(n).startsWith("View / add site photos"))[0].open,false);
 f=flowForm("description");set(f,"description","Guided stock job");line=all(f,n=>n.className==="quote-line")[0];set(line,"itemId","P-001");set(line,"description","Demo material");set(line,"quantity","2");set(line,"unitPrice","100");f.submit();eq(ops.phase(state(),state().visits[0]),"Present quotation");eq(state().visits[0].prePhotos.length,0);eq(all(get("ops-flow"),n=>n.className==="customer-preview").some(n=>txt(n).includes("BEFORE-1")),true);
 const guidedDoc=all(get("ops-flow"),n=>n.className==="customer-preview")[0];
 eq(guidedDoc.children.findIndex(n=>n.className==="quote-doc-summary")<guidedDoc.children.findIndex(n=>n.className==="quote-doc-evidence"),true);
 eq(all(guidedDoc,n=>n.tag==="figure").length,1);eq(txt(guidedDoc).includes("Reference only: BEFORE-1"),true);
 click("ops-flow","Open print / PDF view");eq(txt(printDoc.body).includes("BEFORE-1"),true);eq(txt(printDoc.body).includes("Total (incl GST)"),true);eq(txt(printDoc.body).includes("Internal estimated cost"),false);
 click("ops-flow","Present quotation");f=flowForm("po");set(f,"name","Demo customer");set(f,"po","CPO-DEMO");set(f,"confirm","yes");f.submit();eq(ops.phase(state(),state().visits[0]),"Safety review");
 f=flowForm("reviewer");set(f,"reviewer","Demo reviewer");set(f,"notes","Pre-start review completed");set(f,"result","Reviewed");set(f,"confirm","yes");f.submit();eq(ops.phase(state(),state().visits[0]),"Reserve materials");
 const stockBefore=ops.stock(state(),"P-001");click("ops-flow","Reserve planned materials");eq(ops.stock(state(),"P-001"),stockBefore);eq(ops.held(state(),"P-001"),200);
 f=flowForm("start");set(f,"start","10:00");set(f,"end","11:00");f.submit();eq(ops.phase(state(),state().visits[0]),"Work and completion");
 eq(all(get("ops-flow"),n=>n.tag==="details"&&txt(n).startsWith("1. Record / review materials"))[0].open,true);
 eq(all(get("ops-flow"),n=>n.tag==="details"&&txt(n).startsWith("2. Actual labour"))[0].open,false);
 f=flowForm("itemId");set(f,"quantity","1");f.submit();eq(ops.stock(state(),"P-001"),stockBefore-100);eq(ops.held(state(),"P-001"),100);
 eq(all(get("ops-flow"),n=>n.tag==="details"&&txt(n).startsWith("1. Record / review materials"))[0].open,true);
 click("ops-flow","Continue to labour");eq(Boolean(state().visits[0].materialsReviewedAt),true);
 eq(all(get("ops-flow"),n=>n.tag==="details"&&txt(n).startsWith("2. Actual labour"))[0].open,true);
 f=flowForm("hours");set(f,"hours","1");set(f,"detail","Demo work done");set(f,"confirm","yes");eq(all(f,n=>n.name==="resourceId").length,0);f.submit();eq(state().jobs.at(-1).timeEntries.length,1);
 f=flowForm("caption");set(f,"stage","After");set(f,"caption","After demo");set(f,"visibility","Invoice");set(f,"reference","AFTER-1");f.submit();
 f=flowForm("reconcile");set(f,"summary","Demo complete");set(f,"name","Demo customer");set(f,"confirm","yes");set(f,"reconcile","yes");f.submit();eq(ops.phase(state(),state().visits[0]),"Completed");eq(txt(get("ops-flow")).includes("Next step: Completed"),true);eq(ops.held(state(),"P-001"),0);eq(state().invoices.at(-1).myobHandoff.status,"Prepared locally");eq(ops.myobPayload(state(),state().jobs.at(-1).id).evidence.length,1);
 click("ops-flow","Clock out & prepare Admin summary");eq(state().shifts[0].summary.visits[0].customerPO,"CPO-DEMO");eq(state().shifts[0].summary.items[0].used,100);click("ops-shift-summary","View Admin summary");eq(txt(get("ops-shift-summary")).includes("CPO-DEMO"),true);eq(all(get("ops-shift-summary"),n=>n.tag==="textarea")[0].value.includes("draft – not sent"),true);
 click("ops-flow","Load complete visit example");const training=state().fieldTraining;click("ops-flow","Clock in");
 f=flowForm("customerId");eq(all(f,n=>n.name==="customerId")[0].value,training.customerId);f.submit();
 f=flowForm("reviewer");set(f,"reviewer","Demo reviewer");set(f,"notes","Demo initial review");set(f,"result","Reviewed");set(f,"confirm","yes");f.submit();
 f=flowForm("caption");set(f,"caption","Demo before");set(f,"reference","BEFORE-TRAINING");f.submit();
 eq(txt(get("ops-flow")).includes("Next step: Quotation"),true);f=flowForm("description");
 eq(all(f,n=>n.className==="quote-line").length,0);eq(all(f,n=>n.name==="packageId")[0].value,training.packageId);eq(all(f,n=>n.name==="measurement")[0].value,"1");
 const projectSelect=all(f,n=>n.name==="projectId")[0];
 eq(projectSelect.children.length,1);eq(projectSelect.value,"");eq(projectSelect.disabled,true);
 eq(state().projects.some(p=>p.customerId!==training.customerId),true);
 f.submit();eq(state().quotes.at(-1).total,15950);eq(txt(get("ops-flow")).includes("Next step: Present quotation"),true);
 new Function("NordekField","NordekWorkspace","document","window","localStorage","Node","Option","URL","location","FileReader",app)(ops,wsLogic,document,window,localStorage,Node,Option,typeof URL==="undefined"?URLMock:URL,location,FileReaderMock);click("ops-flow","Use classic step-by-step view");
 eq(txt(get("ops-flow")).includes("Next step: Present quotation"),true);
 // Office quotes also filter projects and clear mismatches after a customer change.
 click("ops-hub1","New quotation");f=firstForm("ops-hub1");
 const customerControl=all(f,n=>n.name==="customerId")[0],projectControl=all(f,n=>n.name==="projectId")[0],matching=state().projects[0];
 eq(projectControl.children.length,1);eq(projectControl.disabled,true);
 customerControl.value=matching.customerId;customerControl.events.change();
 eq(projectControl.children.some(o=>o.value===matching.id),true);eq(projectControl.disabled,false);
 projectControl.value=matching.id;customerControl.value=training.customerId;customerControl.events.change();
 eq(projectControl.value,"");eq(projectControl.children.length,1);eq(projectControl.disabled,true);
 // UI path: additional work from a live visit and approval without rewriting the signed quote.
 click("ops-flow","Present quotation");f=flowForm("po");set(f,"name","Demo customer");set(f,"confirm","yes");f.submit();
 f=flowForm("reviewer");set(f,"reviewer","Demo reviewer");set(f,"notes","Pre-start review");set(f,"result","Reviewed");set(f,"confirm","yes");f.submit();
 click("ops-flow","Reserve planned materials");f=flowForm("start");set(f,"start","10:00");set(f,"end","11:00");f.submit();
 const orig=state().visits.at(-1),originalQuote=JSON.stringify(state().quotes.find(q=>q.id===orig.quoteId));
 click("ops-flow","Add additional work / variation");f=all(get("ops-flow"),n=>n.tag==="form"&&all(n,x=>x.name==="reason").length&&txt(n).includes("Create additional quotation"))[0];set(f,"reason","Additional cable damage found");f.submit();
 eq(state().visits.at(-1).variationOf,orig.id);eq(JSON.stringify(state().quotes.find(q=>q.id===orig.quoteId)),originalQuote);eq(txt(get("ops-flow")).includes("Additional work / variation"),true);
 f=flowForm("reviewer");set(f,"reviewer","Demo reviewer");set(f,"notes","Extra work review");set(f,"result","Reviewed");set(f,"confirm","yes");f.submit();
 f=flowForm("caption");set(f,"caption","Extra damage");set(f,"reference","VAR-BEFORE");f.submit();
 f=flowForm("description");set(f,"description","Additional cable replacement");line=all(f,n=>n.className==="quote-line")[0];set(line,"type","Material");set(line,"itemId",training.itemId);set(line,"description","Extra terminal");set(line,"quantity","1");set(line,"unitPrice","5");f.submit();
 click("ops-flow","Present quotation");f=flowForm("po");set(f,"name","Demo customer");set(f,"confirm","yes");f.submit();eq(state().visits.at(-1).jobId,state().jobs.at(-1).id);
 eq(JSON.stringify(state().quotes.find(q=>q.id===orig.quoteId)),originalQuote);
 return count;
}
console.log(test()+" operations UI mocked DOM assertions passed");
