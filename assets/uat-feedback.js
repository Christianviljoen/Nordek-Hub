"use strict";
(() => {
 const key="nordek.uat.feedback.v1",version="0.10.4",get=id=>document.getElementById(id);
 const dialog=get("uat-dialog"),form=get("uat-form"),input=get("uat-feedback"),status=get("uat-status");
 let page=null,toastTimer,last=null,trail=[];
 const emailKey="nordek.uat.feedback.recipient";
 function mail(records){
  const to=(localStorage.getItem(emailKey)||"").trim();
  if(to&&!/^[^\s@?,&#]+@[^\s@?,&#]+\.[^\s@?,&#]+$/.test(to))throw Error("Invalid saved email address.");
  const subject="NORDEK UAT feedback | "+(records.length===1?records[0].route:"saved reports");
  const uri="mailto:"+encodeURIComponent(to).replace(/%40/g,"@")+"?subject="+encodeURIComponent(subject)+"&body="+encodeURIComponent(report(records));
  if(uri.length>18000){toast("Reports saved. Email draft too large; download reports instead.");return;}
  location.href=uri;
 }
 try{get("uat-email").value=localStorage.getItem(emailKey)||"";}catch{}
 get("uat-email-save").addEventListener("click",()=>{const el=get("uat-email");if(!el.checkValidity()){el.reportValidity();return;}try{localStorage.setItem(emailKey,el.value.trim());status.textContent="Recipient saved on this device.";}catch(e){status.textContent="Not saved: "+e.message;}});
 get("uat-mail-all").addEventListener("click",()=>{try{const rows=read();if(!rows.length){status.textContent="No feedback saved yet.";return;}mail(rows);}catch(e){status.textContent="Email draft unavailable: "+e.message;}});

 const safe=(s,n=120)=>String(s??"").replace(/\s+/g," ").slice(0,n);
 // Capture interface structure only: no typed values, text content, screenshots, identity or location.
 function path(el){const out=[];for(let p=el;p&&p!==document.body&&out.length<9;p=p.parentElement){let name=p.tagName.toLowerCase();if(p.id){out.unshift(name+"#"+p.id);break;}if(p.name&&/^[\w-]+$/.test(p.name))name+="[name="+p.name+"]";const siblings=p.parentElement?Array.from(p.parentElement.children).filter(x=>x.tagName===p.tagName):[];if(siblings.length>1)name+=":nth-of-type("+(siblings.indexOf(p)+1)+")";out.unshift(name);}return out.join(" > ");}
 function describe(el){if(!el?.closest||el.closest("#uat-dialog,#uat-open,#uat-float"))return null;const control=el.closest("button,a,input,select,textarea,summary,canvas")||el;const form=control.closest("form"),root=control.closest("[id^='ops-']"),panel=control.closest("[data-uat-panel]");return {tag:control.tagName.toLowerCase(),field:safe(control.getAttribute("name")),action:safe(control.dataset.uatAction),form:safe(form?.dataset.uatForm),root:root?.id||"",panel:panel?path(panel):"",selector:path(control)};}
 function record(e){const d=describe(e.target);if(!d)return;last={...d,event:e.type,route:location.hash||"#home"};if(e.type==="click"||e.type==="change"||e.type==="submit"){trail.push(last);trail=trail.slice(-8);}}
 for(const type of ["click","focusin","change","submit"])document.addEventListener(type,record,true);
 window.addEventListener("hashchange",()=>{last=null;trail=[];});
 function context(){let state={};try{state=window.NordekUatContext?.()||{};}catch{}const route=location.hash||"#home";const target=last?.route===route?last:null;return {source:"assets/app.js",route,target,recentActions:trail.filter(x=>x.route===route),workspace:state,viewport:{width:window.innerWidth,height:window.innerHeight,scrollY:Math.round(window.scrollY)},release:version};}

 function read(){const raw=localStorage.getItem(key);if(raw===null)return [];const records=JSON.parse(raw);if(!Array.isArray(records))throw Error("Feedback storage is invalid.");return records;}
 function refresh(){const records=read();get("uat-count").textContent=String(records.length);get("uat-history-count").textContent=String(records.length);const list=get("uat-reports");list.replaceChildren();for(const r of records.slice().reverse()){const item=document.createElement("div");item.className="uat-report";const head=document.createElement("strong");head.textContent=r.page+" · "+new Date(r.at).toLocaleString();const body=document.createElement("p");body.textContent=r.text;item.append(head,body);list.append(item);}return records;}
 function open(){if(dialog.open)return;page={route:location.hash||"#home",page:document.title,context:context()};get("uat-page").textContent="Page: "+page.page;const target=page.context.target;get("uat-target").textContent=target?"Last interaction: "+[target.form,target.action||target.field||target.tag].filter(Boolean).join(" / "):"No recent control selected; page context recorded.";get("uat-context").textContent=JSON.stringify(page.context,null,2);status.textContent="";try{refresh();}catch(e){status.textContent="Cannot read feedback: "+e.message;}dialog.showModal();input.focus();}
 function toast(message){const t=get("uat-toast");t.textContent=message;t.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>{t.hidden=true;},2500);}
 get("uat-open").addEventListener("click",open);get("uat-float").addEventListener("click",open);get("uat-close").addEventListener("click",()=>dialog.close());
 form.addEventListener("submit",e=>{e.preventDefault();const value=input.value.trim();if(!value){status.textContent="Enter a short description.";return;}try{const records=read();records.push({id:crypto.randomUUID?crypto.randomUUID():Date.now()+"-"+Math.random().toString(36).slice(2),at:new Date().toISOString(),version,...page,text:value});localStorage.setItem(key,JSON.stringify(records));input.value="";refresh();dialog.close();toast("Feedback saved. Send the email draft in your mail app.");try{mail([records.at(-1)]);}catch(e){toast("Feedback saved; email draft unavailable. Open saved reports to retry.");}}catch(err){status.textContent="Not saved: "+err.message;}});
 function report(records){return "NORDEK UAT feedback\n\n"+records.map(r=>r.at+" | "+r.version+" | "+r.page+" ("+r.route+")\n"+r.text+(r.context?"\nTechnical context: "+JSON.stringify(r.context,null,2):"\nTechnical context unavailable (older report)")).join("\n\n");}
 get("uat-export").addEventListener("click",()=>{try{const records=read();if(!records.length){status.textContent="No feedback saved yet.";return;}const url=URL.createObjectURL(new Blob([report(records)],{type:"text/plain;charset=utf-8"}));const a=document.createElement("a");a.href=url;a.download="NORDEK-feedback-"+new Date().toISOString().slice(0,10)+".txt";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);status.textContent="Report downloaded. Saved entries retained.";}catch(e){status.textContent="Export failed: "+e.message;}});
 get("uat-copy").addEventListener("click",async()=>{try{const records=read();if(!records.length){status.textContent="No feedback saved yet.";return;}await navigator.clipboard.writeText(report(records));status.textContent="All feedback copied.";}catch(e){status.textContent="Copy unavailable. Use Download all reports.";}});window.addEventListener("storage",e=>{if(e.key===key)try{refresh();}catch{}});try{refresh();}catch{}
})();