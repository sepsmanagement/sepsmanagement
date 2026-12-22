import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {chromium} from 'playwright-core';

const script=fs.readFileSync(new URL('../operations/customs/xml-tools.js',import.meta.url),'utf8');
const context=vm.createContext({});vm.runInContext(script,context);
const counts=(...args)=>JSON.parse(JSON.stringify(context.SepsCustomsXML.goodsPackageCounts(...args)));

test('package totals use included consolidated goods quantities and ignore carrier allocations and pack size',()=>{
 const rows=[{qty:'50',packageCount:800,amount:'999.99',packSize:2},{qty:'999',include:false},{qty:'3.0',packageCount:0,amount:'1.00'}],before=JSON.stringify(rows);
 assert.deepEqual(counts(rows),{total:53,counts:[50,3],source:'goods-quantities'});
 assert.equal(JSON.stringify(rows),before);
 assert.deepEqual(counts([{qty:5,packSize:10,individualPieces:50}]),{total:5,counts:[5],source:'goods-quantities'});
 assert.deepEqual(counts([]),{total:0,counts:[],source:'goods-quantities'});
});

test('unresolved goods quantities are not converted to confirmed zero package counts',()=>{
 for(const qty of ['',null,undefined,0,-1,1.5,'2.5','unknown','1e3']){
  assert.throws(()=>counts([{qty:3},{qty}]),/positive whole number/);
  assert.deepEqual(counts([{qty:3},{qty}],{allowUnknown:true}),{total:null,counts:[3,null],source:'unresolved-goods-quantities'});
 }
 assert.throws(()=>counts([{qty:Number.MAX_SAFE_INTEGER},{qty:1}]),/precision/);
});

const executablePath=process.env.CHROMIUM_PATH||['/usr/bin/chromium','/usr/bin/chromium-browser','/usr/bin/google-chrome'].find(p=>fs.existsSync(p));
test('download XML package header and each item use goods quantities after consolidation',{skip:!executablePath},async()=>{
 const browser=await chromium.launch({headless:true,executablePath,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{const page=await browser.newPage();await page.addScriptTag({content:script});await page.addScriptTag({content:fs.readFileSync(new URL('../operations/customs/templates.js',import.meta.url),'utf8')});
  const result=await page.evaluate(()=>{
   const doc=new DOMParser().parseFromString(referenceTemplates.IM7,'application/xml'),items=doc.querySelector('Items');while(items.children.length>2)items.lastElementChild.remove();
   doc.querySelector('Identification > Total_number_of_packages').textContent='999';
   const allocation=SepsCustomsXML.applyGoodsPackageCounts(doc,[{qty:'50',packageCount:999},{qty:4,include:false},{qty:'3'}]);
   const converted=SepsCustomsXML.convertIM7ToIM4(doc);
   return {allocation,header:doc.querySelector('Properties > Nbers > Total_number_of_packages').textContent,itemCount:doc.querySelector('Properties > Nbers > Total_number_of_items').textContent,packages:[...doc.querySelectorAll('Packages > Number_of_packages')].map(n=>n.textContent),legacy:doc.querySelector('Identification > Total_number_of_packages'),releaseHeader:converted.document.querySelector('Properties > Nbers > Total_number_of_packages').textContent,releasePackages:[...converted.document.querySelectorAll('Packages > Number_of_packages')].map(n=>n.textContent)};
  });
  assert.equal(result.header,'53');assert.equal(result.itemCount,'2');assert.deepEqual(result.packages,['50','3']);assert.equal(result.legacy,null);
  assert.equal(result.releaseHeader,'53');assert.deepEqual(result.releasePackages,['50','3']);
 }finally{await browser.close();}
});
