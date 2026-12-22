import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const context=vm.createContext({});
for(const name of ['product-identity','goods-review','automation'])vm.runInContext(fs.readFileSync(new URL('../operations/customs/'+name+'.js',import.meta.url),'utf8'),context);
const screenshotTitle='Curly Human Hair Bundles 3 Bundles 16 18 20Inch 12A Pixie';

test('the visible human-hair bundle title produces its factual three-word name and hair-article chapter',async()=>{
 const identity=context.SepsGoods.identify(screenshotTitle);
 assert.equal(context.SepsGoodsReview.shortDescription(screenshotTitle).value,'Human Hair Bundles');
 assert.equal(identity.marks,'Human Hair Bundles');
 assert.equal(identity.heading,'6704');assert.equal(identity.chapter,'67');
 const {researchItem}=await import('../supabase/functions/customs-api/service.mjs');
 const result=await researchItem(screenshotTitle,async()=>Response.json([{htsno:'6704',description:'Wigs and the like, of human hair or other materials; articles of human hair'}]));
 assert.equal(result.localCode,'67999900');
 assert.notEqual(result.localCode,'41999900');
});

test('a purchased three-bundle pack stays one paid invoice unit rather than tripling quantity and value',()=>{
 const text=screenshotTitle+'\nSold by: Example Hair Shop\nReturn or replace items: Eligible\nthrough January 31, 2027\n$94.99\nShare this item\nOrder Summary\nOrder # 111-1234567-1234567\nItem(s) Subtotal: $94.99\nShipping & Handling: $0.00\nGrand Total: $94.99';
 const result=context.SepsAuto.analyze([{name:'synthetic-hair-invoice.html',pages:[{text}]}]);
 assert.equal(result.items.length,1);
 assert.equal(result.items[0].description,screenshotTitle);
 assert.equal(result.items[0].qty,'1');
 assert.equal(result.items[0].amount,'94.99');
 assert.equal(result.shipment.invoiceTotal,'94.99');
 assert.equal(context.SepsGoodsReview.shortDescription(result.items[0].description).value,'Human Hair Bundles');
});

test('finished human-hair wigs, extensions and retail bundles are identified separately from raw or prepared material',()=>{
 for(const [title,label,heading]of [
  ['Human Hair Wig','Human Hair Wig','6704'],
  ['100% Human Hair Clip In Extensions','Human Hair Extensions','6704'],
  ['Unprocessed Brazilian Human Hair Bundles','Human Hair Bundles','6704'],
  ['Raw unworked human hair','Human Hair','0501'],
  ['Prepared bleached human hair material for wig making','Human Hair','6703']
 ]){
  assert.equal(context.SepsGoodsReview.shortDescription(title).value,label,title);
  assert.equal(context.SepsGoods.identify(title).heading,heading,title);
 }
 // Intended use alone does not establish how unfinished hair was prepared.
 assert.equal(context.SepsGoodsReview.shortDescription('Human Hair for wig making').value,'Human Hair');
 assert.equal(context.SepsGoods.identify('Human Hair for wig making'),null);
});

test('care products and wig accessories never inherit the compatible finished-hair article identity',()=>{
 for(const [title,label]of [
  ['Wig Caps for Human Hair Bundles','Wig Caps'],
  ['Hair Extension Glue','Hair Extension Glue'],
  ['Human Hair Wig Shampoo','Wig Shampoo'],
  ['Hair Brush for Human Hair Extensions','Hair Brush'],
  ['Hairbrush for Human Hair Bundles','Hairbrush'],
  ['Conditioner for Human Hair Extensions','Conditioner'],
  ['Human Hair Wig Cap','Wig Cap'],
  ['Human Hair Extensions Hairbrush','Hairbrush']
 ]){
  assert.equal(context.SepsGoodsReview.shortDescription(title).value,label,title);
  assert.notEqual(context.SepsGoods.identify(title)?.heading,'6704',title);
 }
});

test('specific braiding hair wording keeps its source article before generic extensions',()=>{
 for(const title of ['Synthetic Braiding Hair Extensions Pre Stretched','Pre-Stretched Braiding Hair Extensions 26 Inch'])assert.equal(context.SepsGoodsReview.shortDescription(title).value,'Braiding Hair');
});

test('human-hair identity and source-only label rules are identical in browser and server',()=>{
 for(const file of ['product-identity.js','goods-review.js'])assert.equal(fs.readFileSync(new URL('../operations/customs/'+file,import.meta.url),'utf8'),fs.readFileSync(new URL('../supabase/functions/customs-api/'+file,import.meta.url),'utf8'));
});
