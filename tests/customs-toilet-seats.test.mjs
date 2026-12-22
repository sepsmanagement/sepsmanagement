import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {researchItem} from '../supabase/functions/customs-api/service.mjs';
import {catalogueHeading} from '../supabase/functions/customs-api/catalogue-search.mjs';

const context=vm.createContext({});
for(const name of ['product-identity','goods-review','automation'])vm.runInContext(fs.readFileSync(new URL('../operations/customs/'+name+'.js',import.meta.url),'utf8'),context);
const title='Mayfair Cassel slow close toilet seat, easy clean non-slip premium wood seat, install, made in USA, elongated, white';

test('the actual Mayfair invoice wording supplies a short toilet-seat name and wood article chapter',async()=>{
 assert.equal(context.SepsGoodsReview.shortDescription(title).value,'Toilet Seat');
 const identity=context.SepsGoods.identify(title);
 assert.equal(identity.heading,'4421');assert.equal(identity.chapter,'44');
 assert.match(identity.assumption,/invoice explicitly states wood/i);
 // Canonical USITC headings: 4421 Other articles of wood; 3922 expressly of plastics.
 assert.equal(catalogueHeading('4421').description,'Other articles of wood');
 assert.match(catalogueHeading('3922').description,/seats and covers.*plastics/i);
 const researched=await researchItem(title,async()=>Response.json([{htsno:'4421',description:'Other articles of wood'}]));
 assert.equal(researched.localCode,'44999900');
 assert.equal(researched.matchedHeading,'4421');
});

test('seat material comes from explicit source attributes rather than hinges or wood-grain decoration',()=>{
 for(const [source,heading]of [
  ['Plastic Toilet Seat','3922'],
  ['Polypropylene Lavatory Seat','3922'],
  ['Duroplast Toilet Seat','3922'],
  ['Wooden Toilet Seat with Plastic Hinges','4421'],
  ['Toilet Seat, plastic hinges, solid wood seat','4421'],
  ['Wood grain plastic toilet seat','3922'],
  ['Wooden Toilet Seat and Cover','4421'],
  ['Wooden toilet seat, not plastic','4421']
 ])assert.equal(context.SepsGoods.identify(source)?.heading,heading,source);
 for(const source of ['Universal Toilet Seat','Wood and Plastic Toilet Seat'])assert.equal(context.SepsGoods.identify(source),null,source);
});

test('explicit seat-bound material survives later specification clauses without importing compatibility materials',async()=>{
 for(const [source,heading]of [
  ['Toilet Seat | Material: wood','4421'],
  ['Toilet Seat with plastic hinges, solid wood seat','4421'],
  ['Toilet Seat | Seat Material: polypropylene','3922'],
  ['Toilet Seat, seat made of solid wood','4421'],
  ['Plastic Toilet Seat for Wooden Toilet Seats','3922'],
  ['Wooden Toilet Seat for Plastic Toilets','4421'],
  ['Wooden Toilet Seat | Hinge Material: plastic','4421'],
  ['Plastic Toilet Seat with wooden cover','3922'],
  ['Plastic Toilet Seat | Cover Material: wooden seat lid','3922'],
  ['Toilet Seat for Plastic Toilet | Material: wood','4421']
 ]){
  assert.equal(context.SepsGoods.identify(source)?.heading,heading,source);
  const result=await researchItem(source,async()=>Response.json([{htsno:heading,description:heading==='4421'?'Other articles of wood':'Lavatory seats and covers, of plastics'}]));
  assert.equal(result.localCode,heading.slice(0,2)+'999900',source);
 }
 assert.equal(context.SepsGoods.identify('Toilet Seat | Cover Material: wood'),null);
 assert.equal(context.SepsGoods.identify('Toilet Seat | Cushion Material: plastic'),null);
 for(const source of ['Toilet Seat, hinge material: wood','Toilet Seat, wood lid','Toilet Seat, Cushion Material: plastic'])assert.equal(context.SepsGoods.identify(source),null,source);
});

test('sanitary accessories and training aids keep their own names instead of becoming complete adult toilet seats',()=>{
 for(const [source,label]of [
  ['Toilet Seat Cover','Toilet Seat Cover'],
  ['Wooden Toilet Seat Hinges','Toilet Seat Hinges'],
  ['Padded Toilet Seat Cushion','Toilet Seat Cushion'],
  ['Toilet Seat Hinge Covers','Seat Hinge Covers'],
  ['Toilet Seat Pads','Toilet Seat Pads'],
  ['Potty Training Seat','Potty Training Seat'],
  ['Potty Training Toilet Seat','Training Toilet Seat'],
  ['Plastic Toilet Seat Riser','Toilet Seat Riser'],
  ['Plastic Toilet Seat Adapter','Toilet Seat Adapter']
 ]){
  assert.equal(context.SepsGoodsReview.shortDescription(source).value,label,source);
  assert(!['wood-toilet-seat','plastic-toilet-seat'].includes(context.SepsGoods.identify(source)?.family),source);
 }
});

test('clear seat and sanitary article nouns remain available outside the known branded title',()=>{
 for(const [source,label]of [['Shower Seat for Bath','Shower Seat'],['Seat Cushion for Toilet','Seat Cushion'],['Replacement Lid for Toilet Seat','Lid'],['Bathroom Washbasin','Bathroom Washbasin']]){
  const actual=context.SepsGoodsReview.shortDescription(source).value;
  assert.equal(actual,label,source);assert(actual.split(/\s+/).length<=3);
 }
});

test('a multiple-quantity seat invoice preserves purchased quantity and printed line value',()=>{
 const invoice=context.SepsAuto.invoice('Invoice\n'+title+' 2 39.99 79.98\nSubtotal $79.98\nTotal $79.98','synthetic-seat-invoice');
 assert.equal(invoice.items.length,1);assert.equal(invoice.items[0].qty,'2');assert.equal(invoice.items[0].amount,'79.98');
 assert.equal(context.SepsGoodsReview.shortDescription(invoice.items[0].description).value,'Toilet Seat');
});

test('seat identity and description rules remain identical across browser and server',()=>{
 for(const name of ['product-identity.js','goods-review.js'])assert.equal(fs.readFileSync(new URL('../operations/customs/'+name,import.meta.url),'utf8'),fs.readFileSync(new URL('../supabase/functions/customs-api/'+name,import.meta.url),'utf8'));
});
