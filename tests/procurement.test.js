"use strict";
const api=require("../assets/operations.js");
function procurementTests(api){
 let n=0;function eq(a,b){if(a!==b)throw Error("Expected "+b+", got "+a);n++;}function reject(f){let ok=false;try{f();}catch{ok=true;}eq(ok,true);}
 const day="2026-12-16",at=day+"T00:00:00.000Z";
 let s=api.initial();eq(s.suppliers.length,0);eq(s.purchaseOrders.length,0);
 s=api.saveSupplier(s,{name:"Fictional Electrical Supply",email:"demo@example.invalid",contact:"Test contact",account:"A-1"});eq(s.suppliers[0].id,"SUP-001");
 reject(()=>api.saveSupplier(s,{name:"Bad",email:"bad"}));
 s=api.saveItem(s,{...s.items[0],supplierId:"SUP-001",cost:"100",sale:"150",reorder:"2"},"P-001");eq(s.items[0].supplierId,"SUP-001");
 const v={supplierId:"SUP-001",orderDate:day,expectedDate:"2026-12-20",reference:"Restock",notes:"Demo",lines:[{itemId:"P-001",quantity:"5",unitCost:"90"},{itemId:"P-002",quantity:"3",unitCost:"50"}]};
 s=api.savePurchase(s,v);eq(s.purchaseOrders[0].total,66000);eq(api.stock(s,"P-001"),800);
 reject(()=>api.receivePurchase(s,"PO-001","DN-1",day,[{itemId:"P-001",quantity:1}],at));
 reject(()=>api.savePurchase(s,{...v,lines:[v.lines[0],v.lines[0]]}));
 s=api.savePurchase(s,{...v,notes:"Edited"},"PO-001");eq(s.purchaseOrders[0].notes,"Edited");
 s=api.orderPurchase(s,"PO-001",day,"Email PO");eq(s.purchaseOrders[0].status,"Ordered");
 reject(()=>api.savePurchase(s,v,"PO-001"));reject(()=>api.receivePurchase(s,"PO-001","DN-1",day,[{itemId:"P-001",quantity:6}],at));
 s=api.receivePurchase(s,"PO-001","DN-1",day,[{itemId:"P-001",quantity:2},{itemId:"P-002",quantity:1}],at);
 eq(s.purchaseOrders[0].status,"Partially received");eq(api.stock(s,"P-001"),1000);eq(api.stock(s,"P-002"),500);eq(s.movements.at(-1).unitCost,5000);eq(s.movements.at(-1).purchaseReceiptId,"GR-001");eq(api.received(s,"PO-001","P-001"),200);
 reject(()=>api.receivePurchase(s,"PO-001","DN-1",day,[{itemId:"P-001",quantity:1}],at));reject(()=>api.cancelPurchase(s,"PO-001",day,"cancel"));
 s=api.receivePurchase(s,"PO-001","DN-2",day,[{itemId:"P-001",quantity:3},{itemId:"P-002",quantity:2}],at);
 eq(s.purchaseOrders[0].status,"Received");eq(api.stock(s,"P-001"),1300);eq(api.stock(s,"P-002"),700);eq(s.items[0].cost,10000);
 reject(()=>api.receivePurchase(s,"PO-001","DN-3",day,[{itemId:"P-001",quantity:1}],at));
 s=api.saveSupplier(s,{...s.suppliers[0],name:"Changed supplier"},"SUP-001");eq(s.purchaseOrders[0].supplierSnapshot.name,"Fictional Electrical Supply");
 s=api.savePurchase(s,v);s=api.cancelPurchase(s,"PO-002",day,"No longer required");eq(s.purchaseOrders[1].status,"Cancelled");eq(api.stock(s,"P-001"),1300);
 eq(api.validate(JSON.parse(JSON.stringify(s))).purchaseReceipts.length,2);
 reject(()=>api.validate({...s,purchaseReceipts:[]}));reject(()=>api.validate({...s,purchaseOrders:[{...s.purchaseOrders[0],status:"Ordered"},s.purchaseOrders[1]]}));
 const initial=api.initial();delete initial.suppliers;delete initial.purchaseOrders;delete initial.purchaseReceipts;eq(api.validate(initial).suppliers.length,0);
 return n;
}
console.log(procurementTests(api)+" procurement assertions passed");
