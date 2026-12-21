import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {chromium} from 'playwright-core';

const script=fs.readFileSync(new URL('../operations/customs/xml-tools.js',import.meta.url),'utf8');
const context=vm.createContext({});vm.runInContext(script,context);
const allocate=(...args)=>JSON.parse(JSON.stringify(context.SepsCustomsXML.allocatePackages(...args)));

test('shipment package counts never reuse purchased invoice quantities or value weights',()=>{
 const rows=[{qty:'300',amount:'100.00'},{qty:'1',amount:'999.99'},{qty:'20',amount:'5.00'}],before=JSON.stringify(rows);
 assert.deepEqual(allocate('3',rows),{total:3,counts:[3,0,0],source:'shared-shipment'});
 assert.equal(JSON.stringify(rows),before);
 assert.deepEqual(allocate(1,rows).counts,[1,0,0]);
 assert.deepEqual(allocate(25,rows).counts,[25,0,0]);
});

test('explicit package allocations require every line and an exact carrier total',()=>{
 assert.deepEqual(allocate(3,[{packageCount:'1'},{packageCount:2},{packageCount:0}]),{total:3,counts:[1,2,0],source:'explicit'});
 for(const rows of [[{packageCount:1},{}],[{packageCount:1},{packageCount:1}],[{packageCount:-1},{packageCount:4}],[{packageCount:'1.5'},{packageCount:'1.5'}]])assert.throws(()=>allocate(3,rows),/package count/i);
 assert.throws(()=>allocate(3,[]),/goods line/);
});

test('unknown carrier package totals remain blank and invalid totals require an explicit export override',()=>{
 for(const value of [null,undefined,''])assert.deepEqual(allocate(value,[{qty:10},{qty:20}]),{total:null,counts:[null,null],source:'missing'});
 for(const value of [-1,0,1.5,'2.5','bad',Number.MAX_SAFE_INTEGER+1]){
  assert.throws(()=>allocate(value,[{}]),/positive whole number/);
  assert.deepEqual(allocate(value,[{}],{allowUnknown:true}),{total:null,counts:[null],source:'invalid'});
 }
});

const executablePath=process.env.CHROMIUM_PATH||['/usr/bin/chromium','/usr/bin/chromium-browser','/usr/bin/google-chrome'].find(file=>fs.existsSync(file));
test('real XML DOM transformations preserve sources and populate canonical ASYCUDA package counts',{skip:!executablePath},async t=>{
 const browser=await chromium.launch({headless:true,executablePath,args:['--no-sandbox','--disable-dev-shm-usage']});
 const page=await browser.newPage();
 try{
  await page.addScriptTag({content:script});
  await page.addScriptTag({content:fs.readFileSync(new URL('../operations/customs/templates.js',import.meta.url),'utf8')});
  await t.test('registered IM7 changes only declaration and procedure values, retaining all other XML nodes',async()=>{
   const result=await page.evaluate(()=>{
    const doc=new DOMParser().parseFromString(referenceTemplates.IM7,'application/xml'),root=doc.documentElement,sad=root.querySelector('SAD'),items=[...root.querySelectorAll('Items > Item')],serializer=new XMLSerializer();
    sad.setAttribute('id','original-registration');root.setAttribute('custom-attribute','keep');
    sad.querySelector('Assessment_notice > Registration_year').textContent='2026';sad.querySelector('Identification > Registration > Serial_number').textContent='B';sad.querySelector('Identification > Registration > Number').textContent='123';
    sad.querySelector('Financial > Guarantee > Amount').textContent='321.00';sad.querySelector('Warehouse > Identification').textContent='KEEP-BOX-49';
    const originalNote=doc.createElement('Additional_source_data');originalNote.setAttribute('source','keep');originalNote.append(doc.createCDATASection('Original & unchanged'),doc.createComment('Retain this original note'));sad.append(originalNote);
    doc.insertBefore(doc.createProcessingInstruction('original','keep="yes"'),root);doc.append(doc.createComment('Keep after the root'));
    items.forEach((item,i)=>{const assessment=doc.createElement('Source_assessment');assessment.textContent='7100 is also data here '+i;item.append(assessment);});
    const before=serializer.serializeToString(doc),sourcePackages=items.map(item=>item.querySelector('Packages > Number_of_packages').textContent),converted=SepsCustomsXML.convertIM7ToIM4(doc),copy=converted.document.cloneNode(true);
    const outputItems=[...copy.querySelectorAll('Items > Item')],codes=outputItems.map(item=>item.querySelector('Tariff > Extended_customs_procedure').textContent);
    copy.querySelector('SAD > Identification > Type > General_procedure_code').textContent='7';outputItems.forEach(item=>item.querySelector('Tariff > Extended_customs_procedure').textContent='7100');
    const withoutProlog=xml=>xml.replace(/^<\?xml\s[^?]*\?>/,'');
    return {originalUnchanged:serializer.serializeToString(doc)===before,allOtherNodesUnchanged:withoutProlog(serializer.serializeToString(copy))===withoutProlog(before),count:converted.itemCount,changes:converted.changes.length,codes,
     declaration:converted.document.querySelector('General_procedure_code').textContent,sourcePackages,outputPackages:[...converted.document.querySelectorAll('Items > Item')].map(item=>item.querySelector('Packages > Number_of_packages').textContent),warehouse:converted.document.querySelector('Warehouse > Identification').textContent,xml:converted.xml};
   });
   assert.equal(result.originalUnchanged,true);assert.equal(result.allOtherNodesUnchanged,true);assert(result.count>1);assert.equal(result.changes,result.count+1);assert(result.codes.every(code=>code==='4071'));assert.equal(result.declaration,'4');assert.deepEqual(result.outputPackages,result.sourcePackages);assert.equal(result.warehouse,'KEEP-BOX-49');assert(result.xml.includes('original keep="yes"'));assert(result.xml.includes('Keep after the root'));
  });
  await t.test('an unregistered generated IM7 needs no assessment references or source-document uploads',async()=>{
   const result=await page.evaluate(()=>{
    const source=referenceTemplates.IM7,converted=SepsCustomsXML.convertIM7ToIM4(source);
    return {count:converted.itemCount,registration:converted.document.querySelector('Identification > Registration').textContent.trim(),assessment:converted.document.querySelector('Assessment_notice > Registration_year').textContent,manifest:converted.document.querySelector('Identification > Manifest_reference_number').textContent,xml:converted.xml,valid:!new DOMParser().parseFromString(converted.xml,'application/xml').querySelector('parsererror')};
   });
   assert(result.count>0);assert.equal(result.registration,'');assert.equal(result.assessment,'');assert.equal(result.manifest,'');assert.equal(result.valid,true);assert(result.xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>'));assert.equal((result.xml.match(/<\?xml /g)||[]).length,1);
  });
  await t.test('namespaces, whitespace, CDATA and comments inside procedure codes survive conversion',async()=>{
   const result=await page.evaluate(()=>{
    const source='<?xml version="1.0" encoding="UTF-8"?>\n<a:ASYCUDA xmlns:a="urn:asycuda" marker="keep"><a:SAD><a:Identification><a:Type><a:Type_of_declaration>IM</a:Type_of_declaration><a:General_procedure_code flag="keep"> 7 <!--general-comment--></a:General_procedure_code></a:Type></a:Identification><a:Warehouse><a:Identification>BOX49</a:Identification></a:Warehouse></a:SAD><a:Items><a:Item retained="yes"><a:Tariff><a:Extended_customs_procedure><![CDATA[71]]><!--split-code--><![CDATA[00]]></a:Extended_customs_procedure></a:Tariff></a:Item></a:Items></a:ASYCUDA>';
    const converted=SepsCustomsXML.convertIM7ToIM4(source),doc=converted.document,procedure=doc.getElementsByTagNameNS('urn:asycuda','Extended_customs_procedure')[0],general=doc.getElementsByTagNameNS('urn:asycuda','General_procedure_code')[0];
    return {xml:converted.xml,namespace:doc.documentElement.namespaceURI,code:procedure.textContent,nodes:[...procedure.childNodes].map(n=>[n.nodeType,n.data]),general:general.textContent,attribute:general.getAttribute('flag')};
   });
   assert.equal(result.namespace,'urn:asycuda');assert.equal(result.code,'4071');assert.deepEqual(result.nodes,[[4,'40'],[8,'split-code'],[4,'71']]);assert.equal(result.general,' 4 ');assert.equal(result.attribute,'keep');assert(result.xml.includes('general-comment'));assert(result.xml.includes('BOX49'));
  });
  await t.test('non-IM7, mixed procedures, malformed XML and document type declarations are rejected',async()=>{
   const messages=await page.evaluate(()=>{
    const cases=[referenceTemplates.IM4,referenceTemplates.IM7.replace('<Extended_customs_procedure>7100','<Extended_customs_procedure>4000'),'<ASYCUDA>',referenceTemplates.IM7.replace('<Type_of_declaration>IM','<Type_of_declaration>EX'),'<!DOCTYPE ASYCUDA [<!ENTITY x "value">]><ASYCUDA/>','<other/>'];
    return cases.map(source=>{try{SepsCustomsXML.convertIM7ToIM4(source);return null;}catch(e){return e.message;}});
   });
   assert(messages.every(message=>typeof message==='string'&&message.length>0));
  });
  await t.test('canonical package header and item counts agree and legacy identification totals are removed',async()=>{
   const result=await page.evaluate(()=>{
    const doc=new DOMParser().parseFromString(referenceTemplates.IM7,'application/xml'),items=doc.querySelector('Items');while(items.children.length>2)items.lastElementChild.remove();
    const rows=[{qty:'300',amount:'100.00'},{qty:'1',amount:'999.00'}],allocation=SepsCustomsXML.applyPackageCounts(doc,'3',rows),kinds=[...doc.querySelectorAll('Packages > Kind_of_packages_code')].map(n=>n.textContent);
    return {allocation,header:doc.querySelector('SAD > Properties > Nbers > Total_number_of_packages').textContent,items:doc.querySelector('SAD > Properties > Nbers > Total_number_of_items').textContent,legacy:doc.querySelectorAll('SAD > Identification > Total_number_of_packages').length,counts:[...doc.querySelectorAll('Packages > Number_of_packages')].map(n=>n.textContent),kinds,order:[...doc.querySelector('SAD > Properties').children].map(n=>n.localName),rows};
   });
   assert.equal(result.header,'3');assert.equal(result.items,'2');assert.equal(result.legacy,0);assert.deepEqual(result.counts,['3','0']);assert.deepEqual(result.kinds,['STKS','STKS']);assert(result.order.indexOf('Nbers')<result.order.indexOf('Selected_page'));assert.deepEqual(result.rows.map(r=>r.qty),['300','1']);
  });
  await t.test('explicit allocations, unknown totals and a pre-existing Numbers alias are handled without invented units',async()=>{
   const result=await page.evaluate(()=>{
    const doc=new DOMParser().parseFromString(referenceTemplates.IM7,'application/xml'),items=doc.querySelector('Items');while(items.children.length>2)items.lastElementChild.remove();
    SepsCustomsXML.applyPackageCounts(doc,3,[{packageCount:1},{packageCount:2}]);const explicit=[...doc.querySelectorAll('Packages > Number_of_packages')].map(n=>n.textContent);
    const nbers=doc.querySelector('Properties > Nbers'),numbers=doc.createElement('Numbers');numbers.setAttribute('keep','yes');while(nbers.firstChild)numbers.append(nbers.firstChild);nbers.replaceWith(numbers);
    SepsCustomsXML.applyPackageCounts(doc,null,[{qty:4},{qty:4}]);
    return {explicit,counts:[...doc.querySelectorAll('Packages > Number_of_packages')].map(n=>n.textContent),header:doc.querySelector('Properties > Nbers > Total_number_of_packages').textContent,attribute:doc.querySelector('Properties > Nbers').getAttribute('keep'),alias:doc.querySelectorAll('Properties > Numbers').length};
   });
   assert.deepEqual(result.explicit,['1','2']);assert.deepEqual(result.counts,['','']);assert.equal(result.header,'');assert.equal(result.attribute,'yes');assert.equal(result.alias,0);
  });
 }finally{await page.close();await browser.close();}
});
