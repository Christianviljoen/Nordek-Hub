"use strict";
const api=require("../assets/operations.js");
function assetTests(api){
 let n=0;function eq(a,b){if(a!==b)throw Error("Expected "+b+", got "+a);n++;}function reject(f){let ok=false;try{f();}catch{ok=true;}eq(ok,true);}
 let s=api.initial();eq(s.assetRecords.length,0);eq(s.assetServices.length,0);
 s=api.saveEmployee(s,{name:"Demo tech",role:"Technician",status:"Active"});
 const asset={code:"VAN-01",name:"Fictional van",kind:"Fleet",status:"Active",location:"ADL",employeeId:"EMP-001",purchaseDate:"2026-01-01",nextService:"2026-12-31"};
 s=api.saveAsset(s,asset);eq(s.assetRecords[0].assignedName,"Demo tech");eq(s.assetRecords[0].id,"AST-001");
 reject(()=>api.saveAsset(s,{...asset,code:"van-01"}));reject(()=>api.saveAsset(s,{...asset,kind:"Equipment"},"AST-001"));
 s=api.serviceAsset(s,"AST-001",{on:"2026-12-16",description:"Fictional service",reference:"SV-1",provider:"Demo",cost:"120.50",nextService:"2027-06-16"});
 eq(s.assetServices[0].cost,12050);eq(s.assetRecords[0].nextService,"2027-06-16");
 reject(()=>api.saveAsset(s,{...asset,purchaseDate:"2026-12-17"},"AST-001"));
 s=api.serviceAsset(s,"AST-001",{on:"2026-12-01",description:"Older service entry",reference:"SV-OLD",nextService:"2027-01-01"});eq(s.assetRecords[0].nextService,"2027-06-16");
 reject(()=>api.serviceAsset(s,"AST-001",{on:"2026-12-16",description:"Test",reference:"SV-2",nextService:"2026-12-15"}));
 s=api.saveAsset(s,{...asset,status:"Retired",nextService:"2027-06-16"},"AST-001");eq(s.assetServices.length,2);
 reject(()=>api.serviceAsset(s,"AST-001",{on:"2026-12-16",description:"Test",reference:"SV-3"}));
 eq(api.validate(JSON.parse(JSON.stringify(s))).assetServices.length,2);reject(()=>api.validate({...s,assetRecords:[]}));
 return n;
}
console.log(assetTests(api)+" asset register assertions passed");
