import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {researchItem} from '../supabase/functions/customs-api/service.mjs';
const ctx=vm.createContext({});
for(const name of ['product-identity.js','automation.js'])vm.runInContext(fs.readFileSync(new URL('../operations/customs/'+name,import.meta.url),'utf8'),ctx);
const auto=ctx.SepsAuto;
const invoice=(rows,total,order='111-1234567-1234567')=>'Order Summary\nOrder # '+order+'\nItem(s) Subtotal: $'+total+'\nShipping & Handling: $0.00\nGrand Total: $'+total+'\n'+rows;
const row=(title,price,extra='')=>'Delivered today\n'+extra+'\n'+title+'\nSold by: Example Shop\n'+price+'\n';
test('shared goods identity follows the article rather than marketing attributes',async()=>{
 for(const [title,chapter,heading] of [['Christmas Parsons Chair Slipcovers Set of 4','63','6304'],['Outdoor Cushion Covers 8 Pcs for Patio Furniture','63','6304'],['Traffic Map Play Rug with Toy Car Design','57','5705'],['Vanity Desk with Mirror and Lights','94','9403'],['Living Room Table Set Coffee Table and TV Stand with Power Outlets','94','9403'],['Mechanical Door Stopper with Mounting Screw Gold','83','8302']]){
  const r=await researchItem(title,async()=>Response.json([{htsno:heading,description:'Official heading'}]));assert.equal(r.localCode,chapter+'999900');assert(r.marks.split(' ').length<=3);
 }
 assert.equal(ctx.SepsGoods.identify('Storage chest').marks,'Storage Chest');
 assert.equal(fs.readFileSync(new URL('../operations/customs/product-identity.js',import.meta.url),'utf8'),fs.readFileSync(new URL('../supabase/functions/customs-api/product-identity.js',import.meta.url),'utf8'));
});
test('printed quantity badge counts purchased packs, not pieces inside the pack',()=>{
 const r=auto.analyze([{name:'invoice',pages:[{text:invoice(row('Chair Covers Set of 4','[QTY:2] $41.99'),'83.98')}]}]);assert.equal(r.issues.length,0);assert.equal(r.items.length,1);assert.equal(r.items[0].qty,'2');assert.equal(r.items[0].amount,'83.98');assert.match(r.items[0].goodsDescription,/4-piece purchased pack/);
});
test('two shipping packages do not double one purchased furniture set',()=>{
 const text=invoice(row('Living Room Table Set Coffee Table and TV Stand','$219.99','Package 1 of 2')+row('Living Room Table Set Coffee Table and TV Stand','$219.99','Package 2 of 2'),'219.99');const r=auto.analyze([{name:'invoice',pages:[{text}]}]);assert.equal(r.issues.length,0);assert.equal(r.items.length,1);assert.equal(r.items[0].qty,'1');assert.equal(r.items[0].amount,'219.99');assert.equal(r.items[0].shippingPackages.length,2);
});
test('ordinary repeated paid goods stay separate while exact invoice copies count once',()=>{
 const text=invoice(row('French Door Curtains','$17.49')+row('French Door Curtains','$17.49'),'34.98');const r=auto.analyze([{name:'original',hash:'identical',pages:[{text}]},{name:'copy',hash:'identical',pages:[{text}]}]);assert.equal(r.issues.length,0);assert.equal(r.items.length,2);assert.equal(r.shipment.invoiceTotal,'34.98');assert.equal(r.duplicateDocuments.length,1);
});
