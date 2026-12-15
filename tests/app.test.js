"use strict";
const fs=require("node:fs"),path=require("node:path"),ops=require("../assets/workforce.js");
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
 const window={addEventListener:(k,fn)=>events[k]=fn,open:()=>printWin};
 class URLMock {constructor(path,base){this.href=base.slice(0,base.lastIndexOf("/")+1)+path;}}
 const legacy=require("../assets/core.js"),old=JSON.stringify(legacy.initial()),stored={"nordek.demo.v1":old};let fail=false;
 const localStorage={getItem:k=>stored[k]??null,setItem:(k,v)=>{if(fail)throw Error("quota");stored[k]=v;}};
 const app=fs.readFileSync(path.join(__dirname,"..","assets/app.js"),"utf8");
 new Function("NordekWorkforce","document","window","localStorage","Node","Option","URL",app)(ops,document,window,localStorage,Node,Option,typeof URL==="undefined"?URLMock:URL);
 const state=()=>JSON.parse(stored["nordek.demo.v4"]),all=(n,p)=>[...(p(n)?[n]:[]),...n.children.filter(x=>x instanceof Node).flatMap(x=>all(x,p))],txt=n=>n.textContent+n.children.filter(x=>x instanceof Node).map(txt).join("");
 const click=(root,label)=>{const b=all(get(root),x=>x.tag==="button"&&txt(x)===label)[0];if(!b)throw Error("Missing button "+label+" in "+root);b.click();};
 const firstForm=root=>all(get(root),n=>n.tag==="form")[0];
 const set=(f,k,v)=>{const e=all(f,n=>n.name===k)[0];if(!e)throw Error("Missing field "+k);e.value=v;};
 eq(get("summary-customers").textContent,"1");eq(stored["nordek.demo.v4"],undefined);eq(stored["nordek.demo.v1"],old);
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
 const lineControls=all(f,n=>n.className==="quote-line");eq(lineControls.length,2);
 const lineInputs=(n)=>all(n,x=>x.tag==="input"||x.tag==="select");
 let li=lineInputs(lineControls[0]);li[2].value="Cable";li[3].value="3";li[4].value="150";
 li=lineInputs(lineControls[1]);li[3].value="4";li[4].value="120";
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
 const rlines=all(f,n=>n.className==="quote-line");li=lineInputs(rlines[0]);li[2].value="Material";li[3].value="1";li[4].value="100";li=lineInputs(rlines[1]);li[3].value="1";li[4].value="120";f.submit();eq(state().quotes.length,2);
 click("ops-hub1","Mark sent");firstForm("ops-hub1").submit();click("ops-hub1","Revise");f=firstForm("ops-hub1");set(f,"reference","Scope revised");f.submit();eq(state().quotes[1].status,"Superseded");eq(state().quotes[2].status,"Draft");eq(state().quotes[2].revisesQuoteId,"Q-002");eq(state().jobs.length,1);

 // v0.7 catalogue + customer-visible quotation + operational checklist.
 eq(state().packages.length,1);eq(state().resources.length,5);
 click("ops-catalogue","New catalogue item");f=firstForm("ops-catalogue");set(f,"code","LAB-TECH");set(f,"name","Assembly labour");set(f,"unit","hour");set(f,"cost","50");set(f,"sale","100");f.submit();eq(state().resources.length,6);
 click("ops-catalogue","New BOM / package");f=firstForm("ops-catalogue");set(f,"code","PANEL");set(f,"name","Panel assembly");set(f,"kind","BOM");set(f,"unit","each");set(f,"mode","Fixed");set(f,"rate","500");set(f,"scope","Build control panel\nTest panel");
 let comp=all(f,n=>n.className==="package-component")[0];set(comp,"sourceId","P-001");set(comp,"quantity","2");f.submit();eq(state().packages.length,2);
 click("ops-hub1","New package quotation");f=firstForm("ops-hub1");set(f,"customerId","C-002");set(f,"description","Lawn example");
 let pkg=all(f,n=>n.className==="package-line")[0];set(pkg,"packageId","PKG-001");set(pkg,"measurement","500");f.submit();
 eq(state().quotes[3].total,35750);eq(state().quotes[3].lines.length,1);eq(ops.quotePlan(state().quotes[3]).estimatedCost,21450);
 click("ops-hub1","Customer preview");let preview=all(get("ops-hub1"),n=>n.className==="customer-preview")[0];
 eq(txt(preview).includes("Complete Lawn Maintenance"),true);eq(txt(preview).includes("Edging along paths"),true);eq(txt(preview).includes("$325.00"),true);eq(txt(preview).includes("$214.50"),false);eq(txt(preview).includes("Grounds labour"),false);eq(txt(preview).includes("$357.50"),true);click("ops-hub1","Close");
 click("ops-hub1","Mark sent");firstForm("ops-hub1").submit();eq(state().jobs.length,1);
 click("ops-hub1","Customer approval");f=firstForm("ops-hub1");set(f,"reference","Lawn approval");f.submit();eq(state().jobs.length,2);eq(state().jobs[1].status,"Awaiting scheduling");
 click("ops-hub2","Schedule");f=firstForm("ops-hub2");set(f,"technicianId","EMP-001");f.submit();click("ops-field0","Start");eq(state().jobs[1].status,"In progress");
 click("ops-field0","Open");eq(txt(get("ops-field0")).includes("Scope checklist"),true);click("ops-field0","Mark done");eq(state().jobs[1].taskProgress[0].done,true);click("ops-field0","Reopen task");eq(state().jobs[1].taskProgress[0].done,false);
 f=firstForm("ops-field0");set(f,"resourceId","R-002");set(f,"quantity","2");set(f,"detail","Mower use");f.submit();eq(state().jobs[1].resourceUsage[0].unitCost,1500);eq(ops.jobCosting(state(),"WO-002").knownCost,3000);click("ops-field0","Close");
 f=firstForm("ops-field5");set(f,"jobId","WO-002");set(f,"hours","2.5");set(f,"resourceId","R-001");set(f,"detail","Mow and edge");f.submit();eq(state().jobs[1].timeEntries[0].costRate,4500);eq(ops.jobCosting(state(),"WO-002").recordedCost,14250);
 click("ops-hub1","New package quotation");f=firstForm("ops-hub1");set(f,"customerId","C-002");set(f,"description","BOM and separate labour");set(f,"presentation","Lump sum");pkg=all(f,n=>n.className==="package-line")[0];set(pkg,"packageId","PKG-002");set(pkg,"measurement","1");
 const addResourceButton=all(f,n=>n.tag==="button"&&txt(n)==="Add catalogue item")[0];addResourceButton.click();const res=all(f,n=>n.className==="resource-line")[0];set(res,"resourceId","R-006");set(res,"description","Extra labour");set(res,"quantity","2");set(res,"unitPrice","100");f.submit();eq(state().quotes[4].subtotal,70000);eq(state().quotes[4].lines.length,2);eq(ops.quotePlan(state().quotes[4]).estimatedCost,30000);
 click("ops-hub1","Customer preview");preview=all(get("ops-hub1"),n=>n.className==="customer-preview")[0];eq(txt(preview).includes("Build control panel"),true);eq(txt(preview).includes("$500.00"),false);eq(txt(preview).includes("$200.00"),false);eq(txt(preview).includes("$770.00"),true);
 click("ops-hub1","Open print / PDF view");eq(printWin.opener,null);if(closed)throw Error(get("demo-message").textContent);eq(closed,false);eq(txt(printDoc.body).includes("$770.00"),true);eq(txt(printDoc.body).includes("$500.00"),false);eq(txt(printDoc.body).includes("$300.00"),false);eq(txt(printDoc.body).includes("Internal estimated cost"),false);eq(all(printDoc.body,n=>n.tag==="img")[0].src,"http://127.0.0.1:8768/assets/branding/nordek-logo-pdf.svg");all(printDoc.body,n=>n.tag==="button")[0].click();eq(printCalls,1);
 click("ops-hub1","Close");

 eq(state().projects.length,1);eq(state().documents.length,2);eq(state().compliance.length,4);
 click("ops-hub3","Block unavailable time");f=firstForm("ops-hub3");set(f,"employeeId","EMP-001");set(f,"startTime","18:00");set(f,"endTime","19:00");set(f,"reason","Training");f.submit();eq(state().unavailability.length,1);
 click("ops-hub3","Release");eq(state().unavailability[0].cancelled,true);
 const emp=all(get("ops-field5"),n=>n["aria-label"]==="Demo employee identity")[0];emp.value="EMP-001";click("ops-field5","Clock in");eq(state().shifts.length,1);eq(all(get("ops-field5"),n=>n["aria-label"]==="Demo employee identity")[0].value,"EMP-001");
 click("ops-field5","Clock in");eq(state().shifts.length,1);
 click("ops-hub7","Record trip");f=firstForm("ops-hub7");set(f,"assetId","AST-001");set(f,"start","1000");set(f,"end","1050");set(f,"purpose","Workshop trip");f.submit();eq(state().trips[0].end-state().trips[0].start,50);
 click("ops-hub7","Record fuel");f=firstForm("ops-hub7");set(f,"assetId","AST-001");set(f,"odometer","1050");set(f,"litres","40");set(f,"total","75");set(f,"reference","DEMO-FUEL-1");f.submit();eq(state().fuel[0].total,7500);
 click("ops-hub8","New asset");f=firstForm("ops-hub8");set(f,"code","TAB-01");set(f,"name","Demo tablet");set(f,"location","Office");set(f,"category","Tablet");set(f,"employeeId","EMP-001");set(f,"warranty","2028-01-01");set(f,"replacement","2030-01-01");f.submit();eq(state().assetRecords.at(-1).category,"Tablet");eq(state().assetRecords.at(-1).warranty,"2028-01-01");
 click("ops-hub12","New project");f=firstForm("ops-hub12");set(f,"customerId","C-002");set(f,"name","Demo installation project");f.submit();eq(state().projects.length,2);
 const openProjects=all(get("ops-hub12"),n=>n.tag==="button"&&txt(n)==="Open project");openProjects[1].click();f=firstForm("ops-hub12");set(f,"quoteId","Q-001");f.submit();eq(state().quotes[0].projectId,"PRJ-002");
 click("ops-hub11","New document");f=firstForm("ops-hub11");set(f,"title","Demo installation manual");set(f,"category","Manual");set(f,"reference","DEMO-DOC-2");set(f,"linkType","Project");set(f,"linkId","PRJ-002");f.submit();eq(state().documents.length,3);
 click("ops-hub10","New reminder");f=firstForm("ops-hub10");set(f,"title","Review project evidence");set(f,"category","Training");set(f,"owner","Office");set(f,"status","Current");f.submit();eq(state().compliance.length,4);set(f,"documentId","DOC-003");f.submit();eq(state().compliance.length,5);
 f=firstForm("ops-hub15");set(f,"product","MYOB Business");set(f,"companyFile","Fictional MYOB file");f.submit();eq(state().settings.product,"MYOB Business");
 click("ops-hub6","Prepare MYOB invoice");const billingText=all(get("ops-hub6"),n=>n["aria-label"]==="Customer-only billing summary")[0];eq(billingText.value.includes("Q-001"),true);eq(billingText.value.includes("Internal estimated cost"),false);click("ops-hub6","Close");
 click("ops-hub6","Record MYOB reference");f=firstForm("ops-hub6");set(f,"reference","DEMO-MYOB-001");f.submit();eq(state().invoices[0].myob.reference,"DEMO-MYOB-001");
 const pictures=Object.values(ids).flatMap(n=>all(n,x=>x.tag==="img"));const catalog=JSON.parse(fs.readFileSync(path.join(__dirname,"..","assets/manifest.json"),"utf8"));const paths=new Set(Object.values(catalog.icons.actions).map(i=>i.path));eq(pictures.length>0,true);eq(pictures.every(p=>paths.has(p.src)),true);
 const saved=stored["nordek.demo.v4"];fail=true;click("ops-hub0","New customer");f=firstForm("ops-hub0");set(f,"name","No save");f.submit();eq(stored["nordek.demo.v4"],saved);eq(get("demo-message").textContent,"Not saved: quota");fail=false;
 events.storage({key:"nordek.demo.v4"});eq(get("summary-invoices").textContent,"1");stored["nordek.demo.v4"]="invalid";events.storage({key:"nordek.demo.v4"});eq(get("summary-invoices").textContent,"—");eq(stored["nordek.demo.v1"],old);eq(stored["nordek.demo.v4"],"invalid");
 const prior=require("../assets/operations.js");let v2=prior.initial();v2=prior.saveCustomer(v2,{name:"Prior fictional client"});const v2json=JSON.stringify(v2);stored["nordek.demo.v2"]=v2json;delete stored["nordek.demo.v4"];events.storage({key:"nordek.demo.v4"});
 eq(get("summary-customers").textContent,"2");eq(stored["nordek.demo.v4"],undefined);click("ops-hub0","New customer");f=firstForm("ops-hub0");set(f,"name","Catalogue upgrade client");f.submit();eq(state().version,4);eq(state().customers.length,3);eq(stored["nordek.demo.v2"],v2json);eq(stored["nordek.demo.v1"],old);
 click("ops-hub1","New package quotation");f=firstForm("ops-hub1");set(f,"customerId","C-001");set(f,"description","Negotiated lawn service");
 pkg=all(f,n=>n.className==="package-line")[0];set(pkg,"sellingOverride","300");f.submit();eq(state().quotes.length,0);
 set(pkg,"overrideReason","Customer discount");f.submit();eq(state().quotes[0].total,33000);eq(state().quotes[0].lines[0].packageSnapshot.sale,32500);
 click("ops-hub1","Customer preview");preview=all(get("ops-hub1"),n=>n.className==="customer-preview")[0];eq(txt(preview).includes("$300.00"),true);eq(txt(preview).includes("Customer discount"),false);click("ops-hub1","Close");
 return count;
}
console.log(test()+" operations UI mocked DOM assertions passed");
