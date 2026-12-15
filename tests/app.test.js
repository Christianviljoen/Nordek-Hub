"use strict";
const fs=require("node:fs"),path=require("node:path"),core=require("../assets/core.js");
function appTest(core,app){
 let count=0;function eq(a,b){if(a!==b)throw Error(`Expected ${b}, got ${a}`);count++;}
 class Node {
  constructor(tag,text=""){this.tag=tag;this.textContent=text;this.children=[];this.events={};this.value="";this.classList={toggle(){}};}
  append(...items){this.children.push(...items);}
  replaceChildren(...items){this.children=items;if(this.tag==="select")this.value="";}
  add(item){this.append(item);}
  addEventListener(k,fn){this.events[k]=fn;}
  querySelector(s){return s==="output"?this.output:null;}
  reset(){for(const [k,v] of Object.entries(this.elements))v.value=this.defaults[k]||"";}
  submit(){this.events.submit({preventDefault(){},currentTarget:this});}
  click(){this.events.click();}
 }
 class Option extends Node {constructor(text,value){super("option",text);this.value=value;}}
 const ids={},get=id=>ids[id]??(ids[id]=new Node("div"));
 const makeForm=(id,fields)=>{const f=get(id);f.elements={};f.defaults=fields;for(const [k,v] of Object.entries(fields)){f.elements[k]=new Node(k==="customer"?"select":"input");f.elements[k].value=v;}f.output=new Node("output");return f;};
 const customer=makeForm("customer-form",{customerName:""});
 const quote=makeForm("hub-form",{customer:"",description:"",materials:"450",hours:"4",rate:"120"});
 const field=makeForm("field-form",{customer:"",description:"",materials:"450",hours:"4",rate:"120"});
 const document={getElementById:get,createElement:t=>new Node(t),querySelectorAll:()=>[quote,field]};
 const handlers={},window={addEventListener:(k,fn)=>handlers[k]=fn};
 let store=null,failWrite=false;
 const localStorage={getItem:()=>store,setItem:(key,value)=>{eq(key,"nordek.demo.v1");if(failWrite)throw Error("quota");store=value;}};
 new Function("NordekCore","document","window","localStorage","Node","Option",app)(core,document,window,localStorage,Node,Option);
 const state=()=>JSON.parse(store);
 const buttons=n=>[...(n.tag==="button"?[n]:[]),...n.children.flatMap(buttons)];
 eq(get("summary-customers").textContent,"1");eq(get("summary-quotes").textContent,"0");eq(get("summary-jobs").textContent,"0");eq(get("summary-invoices").textContent,"0");
 customer.elements.customerName.value="Demo Customer & Co.";customer.submit();eq(state().customers.length,2);eq(get("summary-customers").textContent,"2");eq(field.elements.customer.children.length,3);
 quote.elements.customer.value="C-002";quote.elements.description.value="Test installation";quote.submit();eq(state().quotes[0].total,102300);eq(get("summary-quotes").textContent,"1");
 const accept=buttons(get("field-quotes"))[0];eq(accept.children[0].src,"assets/icons/actions/check.svg");accept.click();
 eq(state().jobs[0].status,"Scheduled");eq(get("summary-jobs").textContent,"1");eq(buttons(get("hub-quotes")).length,0);
 buttons(get("hub-jobs"))[0].click();eq(state().jobs[0].status,"In progress");
 buttons(get("field-jobs"))[0].click();eq(state().jobs[0].status,"Completed");eq(get("summary-jobs").textContent,"0");
 buttons(get("hub-jobs"))[0].click();eq(state().invoices.length,1);eq(get("summary-invoices").textContent,"1");eq(buttons(get("field-jobs")).length,0);
 const saved=store;failWrite=true;customer.elements.customerName.value="Do not save";customer.submit();eq(store,saved);eq(customer.elements.customerName.value,"Do not save");eq(get("demo-message").textContent,"Not saved: quota");
 failWrite=false;handlers.storage({key:"nordek.demo.v1"});eq(get("summary-invoices").textContent,"1");
 store="invalid";handlers.storage({key:"nordek.demo.v1"});eq(store,"invalid");eq(get("summary-customers").textContent,"—");eq(get("workflow-stats").textContent,"Demo counts unavailable");
 return count;
}
console.log(appTest(core,fs.readFileSync(path.join(__dirname,"..","assets/app.js"),"utf8"))+" application mocked DOM assertions passed");
