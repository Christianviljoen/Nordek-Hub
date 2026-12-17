"use strict";
const fs=require("node:fs"),path=require("node:path");
const read=p=>fs.readFileSync(path.join(__dirname,"..",p),"utf8");
function navTest(nav,sim,html){
 let count=0;function eq(a,b){if(a!==b)throw Error(`Expected ${b}, got ${a}`);count++;}
 const events={},location={hash:""},sections=[...html.matchAll(/<section id="([^"]+)"/g)].map(m=>({id:m[1],hidden:false,querySelector:()=>({textContent:m[1]})}));
 const links=["home","hub","field","executive"].map(id=>({attributes:{href:"#"+id},getAttribute(k){return this.attributes[k]},setAttribute(k,v){this.attributes[k]=v},removeAttribute(k){delete this.attributes[k]}}));
 const document={title:"",querySelectorAll:s=>s==="main > section"?sections:links};
 new Function("document","window","location",nav)(document,{addEventListener:(k,fn)=>events[k]=fn},location);
 function route(hash,id,portal,active){location.hash=hash;events.hashchange();eq(sections.filter(s=>!s.hidden).length,1);eq(sections.find(s=>!s.hidden).id,id);eq(links.find(l=>l.attributes["aria-current"]).attributes.href,"#"+portal);eq(links.find(l=>l.attributes["aria-current"]).attributes["aria-current"],active);}
 eq(sections.find(s=>!s.hidden).id,"home");
 route("#hub1","hub1","hub","location");route("#field","field","field","page");route("#ladder","ladder","field","location");route("#executive2","executive2","executive","location");route("#nonsense","home","home","page");route("#home","home","home","page");
 const elements={};const get=id=>elements[id]??(elements[id]={value:id==="speedSet"?"60":"",textContent:"",attributes:{},events:{},classList:{toggle(k,v){this[k]=v}},setAttribute(k,v){this.attributes[k]=v},addEventListener(k,fn){this.events[k]=fn}});
 let tick;
 new Function("document","setInterval",sim)({getElementById:get},fn=>{tick=fn;});
 eq(get("machineStatus").textContent,"STOPPED");eq(get("actualSpeed").textContent,"0%");
 get("sim-start").events.click();eq(get("machineStatus").textContent,"RUNNING");eq(get("actualSpeed").textContent,"60%");eq(get("ladderRun").textContent,"RUN_REQUEST = TRUE • MOTOR_RUN = TRUE");
 get("speedSet").value="100";get("speedSet").events.input();eq(get("actualSpeed").textContent,"100%");
 for(let i=0;i<100;i++)tick();eq(get("productCount").textContent,1);
 get("sim-stop").events.click();eq(get("machineStatus").textContent,"STOPPED");eq(get("actualSpeed").textContent,"0%");const stopped=get("parcel").attributes.x;tick();eq(get("parcel").attributes.x,stopped);
 get("sim-reset").events.click();eq(get("productCount").textContent,0);eq(get("parcel").attributes.x,45);
 return count;
}
console.log(navTest(read("assets/navigation.js"),read("assets/simulation.js"),read("index.html"))+" navigation/HMI mocked DOM assertions passed");
