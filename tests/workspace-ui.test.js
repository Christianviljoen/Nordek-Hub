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
 // ---- helpers for the simple workspace ----
 const byLabel=(root,label)=>all(get(root),x=>x.tag==="button"&&txt(x)===label)[0];
 const hasBtn=(root,label)=>Boolean(byLabel(root,label));
 const tap=label=>{const b=byLabel("ops-flow",label);if(!b)throw Error("Missing button '"+label+"'. Screen shows: "+txt(get("ops-flow")).slice(0,400));b.click();};
 const field=(label)=>{const e=all(get("ops-flow"),x=>x["aria-label"]===label)[0];if(!e)throw Error("Missing field "+label);return e;};
 const ticks=()=>all(get("ops-flow"),x=>x.tag==="button"&&(x.className||"").startsWith("ws-check")&&!(x.className||"").includes(" on")).forEach(b=>b.click());
 let taps=0;const T=label=>{taps++;tap(label);};
 const screen=()=>txt(get("ops-flow"));
 // HOME: no shift. One tap loads fictional data, one tap starts the shift.
 eq(hasBtn("ops-flow","Start shift"),false);eq(screen().includes("Pick your name"),true);
 T("Load complete visit example");const d=state().fieldTraining;eq(Boolean(d),true);
 T("Start shift");eq(state().shifts.length,1);
 // TODAY: customer already chosen; one tap = arrived.
 T("Arrived – new job");eq(state().visits.length,1);eq(screen().includes("Check the site"),true);
 // Not allowed to skip the check or the photo.
 T("Site is safe – continue");eq(state().visits[0].assessment.length,0);eq(get("demo-message").textContent.includes("Take a before photo"),true);
 field("No camera? Photo note").value="Old switchboard";T("Save photo note");eq(state().visits[0].prePhotos.length,1);eq(state().visits[0].prePhotos[0].visibility,"Internal only");
 T("Site is safe – continue");eq(state().visits[0].assessment.length,0);eq(get("demo-message").textContent.includes("Tick all three"),true);
 ticks();T("Site is safe – continue");eq(state().visits[0].assessment.at(-1).result,"Reviewed");eq(screen().includes("Choose the work"),true);
 // QUOTE: tap a task. Nothing to type. Price is automatic.
 T("Show customer the price");eq(state().quotes.length,0);
 all(get("ops-flow"),x=>x.tag==="button"&&txt(x)==="Add")[1].click();eq(screen().includes("159.50"),true);
 T("Show customer the price");eq(state().quotes.at(-1).total,15950);eq(screen().includes("Customer approves"),true);
 // CUSTOMER: sign once -> work order created automatically.
 T("Customer approves & signs");eq(state().jobs.length,1);eq(state().visits[0].acceptance.name.length>0,true);eq(ops.held(state(),d.itemId),0);
 // START: one check + one button -> reserve + timer.
 ticks();T("Start work");eq(state().jobs[0].status,"In progress");eq(ops.held(state(),d.itemId),500);eq(Boolean(state().visits[0].timer.running),true);eq(screen().includes("Working – timer running"),true);
 eq(hasBtn("ops-flow","Photo")&&hasBtn("ops-flow","Add work")&&hasBtn("ops-flow","Pause")&&hasBtn("ops-flow","Finish"),true);
 // PAUSE / RESUME from the bar.
 T("Pause");eq(Boolean(state().visits[0].timer.running),false);eq(screen().includes("Paused"),true);T("Resume");eq(Boolean(state().visits[0].timer.running),true);
 // ADDITIONAL WORK inside the same job.
 const orig=JSON.stringify(state().quotes[0]);
 T("Add work");tap("Damaged wiring");T("Raise extra work");eq(state().visits.length,2);eq(state().visits[1].variationOf,"VIS-001");eq(Boolean(state().visits[0].timer.running),false);eq(screen().includes("EXTRA"),true);
 field("No camera? Photo note").value="Burnt wiring";T("Save photo note");ticks();T("Site is safe – continue");eq(screen().includes("Price the extra work"),true);
 const pick=field("Another item, labour or service");pick.value=d.resourceId;T("Add to quote");field("Quantity or hours").value="0.5";
 const pick2=field("Another item, labour or service");pick2.value=d.resourceId;T("Add to quote");
 T("Show customer the extra price");eq(state().quotes.length,2);eq(state().quotes[1].total,6600);
 T("Customer approves extra work");eq(state().jobs.length,2);eq(JSON.stringify(state().quotes[0]),orig);
 ticks();T("Start work");eq(state().jobs[1].status,"In progress");
 // finish the extra
 T("Finish job");field("No camera? After photo note").value="Wiring replaced";T("Save after photo note");field("Only if the timer was wrong: hours worked").value="0.5";T("Complete job");eq(ops.phase(state(),state().visits[1]),"Completed");eq(state().invoices.length,1);eq(screen().includes("Back to original job"),true);
 T("Back to original job");eq(screen().includes("Check the site again"),true);ticks();T("Safe – carry on");eq(Boolean(state().visits[0].timer.running),true);eq(screen().includes("Working – timer running"),true);
 // FINISH: materials default to planned; adjust one; unused released.
 const before=ops.stock(state(),d.itemId);T("Finish job");all(get("ops-flow"),x=>x.tag==="button"&&x["aria-label"]&&x["aria-label"].startsWith("Less "))[0].click();eq(screen().includes("Planned 5 each"),true);
 T("Complete job");eq(get("demo-message").textContent.includes("after photo"),true);
 field("No camera? After photo note").value="Socket fitted";T("Save after photo note");field("Only if the timer was wrong: hours worked").value="1";
 T("Complete job");eq(get("demo-message").textContent.includes("Confirm actual material"),true);T("○I confirm the actual materials used");field("Only if the timer was wrong: hours worked").value="1";T("Complete job");eq(ops.phase(state(),state().visits[0]),"Completed");eq(ops.stock(state(),d.itemId),before-400);eq(ops.held(state(),d.itemId),0);eq(state().invoices.length,2);eq(state().invoices.find(i=>i.jobId==="WO-001").myobHandoff.status,"Prepared locally");eq(state().movements.filter(m=>m.kind==="Job usage").length>=1,true);
 // LEAVE: end shift prepares one Admin report.
 T("Back to jobs");T("End shift");eq(Boolean(state().shifts[0].out),true);eq(state().shifts[0].summary.visits.length,2);eq(screen().includes("Last shift report"),true);
 // Classic view is still reachable.
 T("Use classic step-by-step view");eq(hasBtn("ops-flow","Back to the simple job workspace"),true);
 console.log("(taps used: "+taps+")");
 return count;
}
console.log(test()+" workspace UI mocked DOM assertions passed");
