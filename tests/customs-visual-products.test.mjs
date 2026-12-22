import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const context=vm.createContext({});vm.runInContext(fs.readFileSync(new URL('../operations/customs/visual-products.js',import.meta.url),'utf8'),context);
const visual=context.SepsVisualProducts;
const dataUrl='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jB1cAAAAASUVORK5CYII=';
const image=(id,context='',kind='invoice-page')=>({imageId:id,dataUrl,context,kind,width:1,height:1});
const row=(description='Brand 100% Viscose Made',source='invoice.html')=>({description,marks:'',hs:'',include:true,qty:'2',amount:'19.98',gross:'1.200',net:'1.000',origin:'US',sourceDocument:source,evidence:source+' · text line 4 · '+description});
const doc=(name='invoice.html',pages=[{page:1,text:'Brand 100% Viscose Made $19.98',visuals:[image('photo-1')]}])=>({name,hash:'hash-'+name.replace(/[^a-z0-9]/gi,'-'),pages});
const clean=value=>JSON.parse(JSON.stringify(value));

test('automatic evidence binds complete original wording to one source page, not other products',()=>{
 const item=row(),other=row('Different Product'),source=doc('invoice.html',[
  {page:1,text:'Brand 100% Viscose Made $19.98',visuals:[image('matching-page')]},
  {page:2,text:'Different Product $5.00',visuals:[image('other-page')]}
 ]);
 const plan=visual.plan([item,other],[source]);assert.equal(plan.items.length,2);
 assert.equal(plan.items[0].sourceId,source.hash);assert.deepEqual(clean(plan.items[0].images.map(i=>i.imageId)),['matching-page']);
 assert.equal(plan.bindings.get('row-0').row,item);assert.equal(plan.bindings.get('row-0').page,1);
});

test('unknown documents and repeated page anchors do not produce guessed associations',()=>{
 const item=row(),source=doc();source.pages.push({page:2,text:source.pages[0].text,visuals:[image('repeated-page')]});
 assert.equal(visual.plan([item],[source]).items.length,0);
 assert.equal(visual.plan([row('Unknown Product','other.html')],[doc()]).items.length,0);
 assert.equal(visual.plan([row()],[doc(),{...doc(),hash:'another-document'}]).items.length,0);
});

test('whole-page fallback requires exactly one included line and one source page',()=>{
 const source=doc('invoice.html',[{page:1,text:'Unreadable header',visuals:[image('single-page')]}]);
 assert.equal(visual.plan([row()],[source]).items.length,1);
 assert.equal(visual.plan([row(),row('Another Unknown Product')],[source]).items.length,0);
 assert.equal(visual.plan([row(),{...row('Unknown elsewhere'),sourceDocument:'',evidence:''}],[source]).items.length,0);
 assert.equal(visual.plan([row(),{...row('Excluded product'),include:false}],[source]).items.length,1);
});

test('SKU anchors and explicit product crops retain their own row association',()=>{
 const item={...row(''),sku:'SKU-ABC-987'},source=doc('invoice.html',[
  {page:1,text:'SKU-ABC-987 $19.98',visuals:[image('sku-page')]},
  {page:2,text:'Another product $5.00',visuals:[image('other-page')]}
 ]);
 assert.equal(visual.plan([item],[source]).items[0].images[0].imageId,'sku-page');
 const explicit={...row(),visualImages:[image('attached','', 'product-crop')]};
 const plan=visual.plan([explicit],[]);assert.equal(plan.items.length,1);assert.equal(plan.items[0].sourceId,'attached:row-0');
});

test('consolidated identical contributors may use one proven original source',()=>{
 const first=row(),second=row(first.description,'second.html'),group={...first,sourceDocument:undefined,evidence:'Consolidated source',sourceDocuments:['invoice.html','second.html'],sourceLines:[first,second]};
 const plan=visual.plan([group],[doc(),doc('second.html')]);assert.equal(plan.items.length,1);
 assert.equal(plan.items[0].sourceId,doc().hash);assert.equal(plan.bindings.get('row-0').row,group);
});

test('confident identified results update names without changing original facts or tariff fields',()=>{
 const item=row(),plan=visual.plan([item],[doc()]),binding=plan.bindings.get('row-0'),before=clean(item);
 const result={rowId:'row-0',sourceId:binding.sourceId,status:'identified',shortName:'Foam Pillow',description:'A rectangular sleeping pillow visible beside the matched invoice wording.',confidence:.94,uncertainties:[],imageIds:['photo-1']};
 assert.equal(visual.applyResult(item,result,binding).applied,true);assert.equal(item.marks,'Foam Pillow');assert.equal(item.visionDescription,result.description);
 for(const key of ['description','qty','amount','gross','net','origin','hs','evidence'])assert.deepEqual(item[key],before[key],key);
 assert.equal(item.visualIdentification.originalDescription,before.description);assert.equal(item.visualIdentification.sourceId,binding.sourceId);
});

test('cross-row, financial, uncertain and edited results cannot mutate an invoice line',()=>{
 const mutations=[r=>r.rowId='another-row',r=>r.sourceId='another-source',r=>r.imageIds=['other-image'],r=>r.amount='0.00',r=>r.totals={amount:0},r=>r.hsCode='85999900',r=>r.confidence=.79,r=>r.uncertainties=['Could be an advertisement'],r=>r.shortName='A Very Long Product Name',r=>r.description='',r=>r.status='needs-review'];
 for(const mutate of mutations){const item=row(),binding=visual.plan([item],[doc()]).bindings.get('row-0'),before=clean(item),r={rowId:'row-0',sourceId:binding.sourceId,status:'identified',shortName:'Pillow',description:'Sleeping pillow',confidence:.9,uncertainties:[],imageIds:['photo-1']};mutate(r);assert.equal(visual.applyResult(item,r,binding).applied,false);assert.deepEqual(clean(item),before);}
 const item=row(),binding=visual.plan([item],[doc()]).bindings.get('row-0');item.description='Changed wording';
 assert.equal(visual.applyResult(item,{rowId:'row-0',sourceId:binding.sourceId,status:'identified',shortName:'Pillow',description:'Sleeping pillow',confidence:.9,uncertainties:[],imageIds:['photo-1']},binding).applied,false);
});

test('operator edits and previously identified names are not automatically overwritten',()=>{
 const item={...row(),shortDescriptionEdited:true};assert.equal(visual.plan([item],[doc()]).items.length,0);assert.equal(visual.plan([item],[doc()],{force:true}).items.length,1);
 item.shortDescriptionEdited=false;item.visualIdentification={status:'identified'};assert.equal(visual.plan([item],[doc()]).items.length,0);
 const complete={...row(),marks:'Pillow',hs:'94999900'};assert.equal(visual.plan([complete],[doc()]).items.length,0);
});

test('forced photo reads respect names or edit-state changes made after the request starts',()=>{
 const changes=[item=>{item.marks='Manual Updated Name';},item=>{item.shortDescriptionEdited=false;},item=>{item.marks='Manual Updated Name';item.shortDescriptionEdited=true;}];
 for(const change of changes){
  const item={...row(),marks:'Existing Manual Name',shortDescriptionEdited:true},binding=visual.plan([item],[doc()],{force:true}).bindings.get('row-0');
  change(item);const before=clean(item),result={rowId:'row-0',sourceId:binding.sourceId,status:'identified',shortName:'Pillow',description:'Sleeping pillow',confidence:.95,uncertainties:[],imageIds:['photo-1']};
  assert.equal(visual.applyResult(item,result,binding).applied,false);assert.deepEqual(clean(item),before);
 }
 const item=row(),binding=visual.plan([item],[doc()],{force:true}).bindings.get('row-0');item.shortDescriptionEdited=true;
 assert.equal(visual.applyResult(item,{rowId:'row-0',sourceId:binding.sourceId,status:'identified',shortName:'Pillow',description:'Sleeping pillow',confidence:.95,uncertainties:[],imageIds:['photo-1']},binding).applied,false);
});

test('a forced photo read can replace an already edited name when that original selection remains unchanged',()=>{
 const item={...row(),marks:'Existing Manual Name',shortDescriptionEdited:true},binding=visual.plan([item],[doc()],{force:true}).bindings.get('row-0');
 const result={rowId:'row-0',sourceId:binding.sourceId,status:'identified',shortName:'Foam Pillow',description:'Sleeping foam pillow',confidence:.95,uncertainties:[],imageIds:['photo-1']};
 assert.equal(visual.applyResult(item,result,binding).applied,true);assert.equal(item.marks,'Foam Pillow');assert.equal(item.amount,'19.98');
});

test('audit records contain image identifiers and dimensions without raw images or invoice text',()=>{
 const source={visuals:[image('private-image','Private recipient and address')],text:'Private invoice text'};
 const result=visual.auditImageMetadata(source);assert.equal(result.length,1);assert.equal(result[0].imageId,'private-image');
 assert(!JSON.stringify(result).includes('base64'));assert(!JSON.stringify(result).includes('Private'));
});

test('malformed or oversized image evidence is never sent upstream',()=>{
 for(const bad of [{...image('bad'),dataUrl:'data:image/svg+xml;base64,PHN2Zz4='},{...image('bad'),dataUrl:'data:image/png;base64,'+'A'.repeat(1400000)},image('bad id')]){
  const item={...row(),visualImages:[bad],sourceDocument:'',evidence:''};assert.equal(visual.plan([item],[]).items.length,0);
 }
});
