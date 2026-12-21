import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const context=vm.createContext({});
for(const name of ['product-identity','automation','goods-review'])vm.runInContext(fs.readFileSync(new URL('../operations/customs/'+name+'.js',import.meta.url),'utf8'),context);
const {shortDescription}=context.SepsGoodsReview;

test('invoice product nouns survive brand prefixes, punctuation and marketing clauses',()=>{
 for(const [title,label]of [
  ['ACME, Rechargeable Handheld Garment Steamer with Water Tank','Handheld Garment Steamer'],
  ['Brand Built for Everyday Use, Stainless Steel Pizza Cutter','Steel Pizza Cutter'],
  ['ACME | Silicone Baking Mat Set | for kitchen','Silicone Baking Mat'],
  ['Brand with Love - Velvet Cushion Covers for Patio Furniture','Cushion Covers'],
  ['MODEL 900, USB-C Cable for Laptop Computers','USB-C Cable'],
  ['Premium with Timer, UV Toothbrush Sterilizer','UV Toothbrush Sterilizer'],
  ['Brand, Baby Silicone Teether','Baby Silicone Teether'],
  ['Brand with Love, Stainless Steel Tweezers','Stainless Steel Tweezers'],
  ['100% Cotton, Shirt for Women','Shirt'],
  ['Brand for Babies, Cotton Bibs','Cotton Bibs'],
  ['Scented Jar Candle by Example Brand','Scented Jar Candle']
 ]){
  const result=shortDescription(title);
  assert.equal(result.value,label,title);
  assert(result.value.split(/\s+/).length<=3);
  for(const word of result.value.split(/\s+/))assert(title.toLowerCase().includes(word.toLowerCase()),'The label must retain source words: '+title);
  assert(result.matchedText);
 }
});

test('a recovered title identifies the purchased accessory without switching to its compatibility target',()=>{
 for(const [title,label]of [
  ['Replacement, Water Filter Cartridge for Coffee Maker','Water Filter Cartridge'],
  ['Brand, Adapter for Laptop Computers','Adapter'],
  ['Replacement Filter for Refrigerator','Filter'],
  ['Camera Lens Cap with Microphone and Earphones','Lens Cap'],
  ['Kitchen Knife with Protective Sheath','Kitchen Knife'],
  ['Kitchen Knife Sharpening Kit','Knife Sharpening Kit'],
  ['Coffee Table Assembly Kit','Table Assembly Kit']
 ])assert.equal(shortDescription(title).value,label,title);
});

test('financial words in real article names are not mistaken for invoice headings',()=>{
 for(const [source,label]of [['Shipping Labels','Shipping Labels'],['Payment Terminal','Payment Terminal'],['Invoice Printer','Printer'],['Customer Display','Customer Display'],['Balance Scale','Balance Scale']])assert.equal(shortDescription(source).value,label,source);
});

test('party/address/financial text and noun-free attributes do not become guessed goods',()=>{
 for(const title of ['Ship To: Example Pillow','Bill To: Mirror Company','150 Main Street, Example City','Invoice Total for Mirror','Shipping for Soap','Grand Total $49.99','QUTOOL 100% Viscose Made...','ACME ZX900 Precision Edition']){
  const result=shortDescription(title);
  assert.equal(result.value,'',title);
  assert.equal(result.requiresReview,true,title);
 }
});

test('priced invoice lines retain recoverable names while original quantities and line amounts remain intact',()=>{
 const text='Invoice\nACME, Rechargeable Handheld Garment Steamer 2 19.50 39.00\nBrand with Love, Stainless Steel Tweezers 1 8.25 8.25\nSubtotal $47.25\nTotal $47.25';
 const extracted=context.SepsAuto.analyze([{name:'synthetic-invoice.pdf',pages:[{text}]}]);
 assert.equal(extracted.items.length,2);
 assert.equal(extracted.items[0].qty,'2');assert.equal(extracted.items[0].amount,'39.00');
 assert.equal(shortDescription(extracted.items[0].description).value,'Handheld Garment Steamer');
 assert.equal(shortDescription(extracted.items[1].description).value,'Stainless Steel Tweezers');
 assert.equal(extracted.items.reduce((sum,row)=>sum+context.SepsAuto.cents(row.amount),0),4725);
});

test('browser and server preserve exactly the same factual description rules',()=>{
 assert.equal(fs.readFileSync(new URL('../operations/customs/goods-review.js',import.meta.url),'utf8'),fs.readFileSync(new URL('../supabase/functions/customs-api/goods-review.js',import.meta.url),'utf8'));
});
