import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const context=vm.createContext({});
for(const name of ['product-identity','goods-review'])vm.runInContext(fs.readFileSync(new URL('../operations/customs/'+name+'.js',import.meta.url),'utf8'),context);
const {shortDescription,consolidate}=context.SepsGoodsReview;
const signal='Linkstyle 2PCS LED Motorcycle Turn Signals, 12V Handlebar End Lights | Amber turn signal and white running light, 12 LED Indicator aluminum housing for motorcycle scooter dirt bike ebike cruiser';
const grip='7/8" Handlebar Grips 22mm/24mm for CRF KLX Dirt Bike E-Bike - Purple A | Premium Rubber, Left 22mm/Right 24mm, Anti-Slip, 120mm Length, Fits Dirt Bike & E-Bike, Wrist Assist';
const row=(description,extra={})=>({include:true,description,marks:shortDescription(description).value,qty:'1',amount:'12.34',hs:'',origin:'',gross:'',net:'',sourceDocument:'source-a',evidence:'source-a item 1',...extra});

test('purchased lighting and grip components retain their function instead of the compatible vehicle',()=>{
 assert.equal(shortDescription(signal).value,'Turn Signal Lights');
 assert.equal(shortDescription(grip).value,'Rubber Handlebar Grips');
 assert.equal(context.SepsGoods.identify(signal).heading,'8512');
 assert.equal(context.SepsGoods.identify(signal).chapter,'85');
 assert.equal(context.SepsGoods.identify(grip).heading,'4016');
 assert.equal(context.SepsGoods.identify(grip).chapter,'40');
 assert(context.SepsGoods.identify(grip).bestFit);
 assert.match(context.SepsGoods.identify(grip).assumption,/thermoplastic|construction/i);
 for(const description of ['Motorcycle Turn Signal Cover','Motorcycle Turn Signal Switch','Motorcycle Turn Signal Aluminum Housing'])assert.notEqual(context.SepsGoods.identify(description)?.heading,'8512',description);
 for(const description of ['Hard Rubber Handlebar Grips','TPR Rubber Handlebar Grips','Heated Rubber Handlebar Grips'])assert.notEqual(context.SepsGoods.identify(description)?.heading,'4016',description);
});

test('fifty identical paid goods lines merge before classification or weight completion',()=>{
 const input=Array.from({length:50},(_,i)=>row(signal,{sourceDocument:'invoice-'+i,evidence:'invoice-'+i+' original row',quantitySource:'One purchased 2PCS pack'}));
 const original=JSON.stringify(input),result=consolidate(input);
 assert.equal(result.rows.length,1);assert.equal(result.rows[0].qty,'50');assert.equal(result.rows[0].amount,'617.00');
 assert.equal(result.rows[0].gross,'');assert.equal(result.rows[0].net,'');assert.equal(result.rows[0].hs,'');
 assert.equal(result.rows[0].sourceLines.length,50);assert.equal(result.rows[0].sourceDocuments.length,50);
 assert.equal(result.rows[0].sourceLines[0].quantitySource,'One purchased 2PCS pack');
 assert.equal(JSON.stringify(input),original,'input records must not be modified');
 const again=consolidate(result.rows);assert.equal(again.rows[0].qty,'50');assert.equal(again.rows[0].amount,'617.00');assert.equal(again.rows[0].sourceLines.length,50);
});

test('compatible classification metadata may fill missing siblings without merging conflicting codes or origins',()=>{
 const merged=consolidate([row(grip),row(grip,{hs:'40999900',origin:'US'})]);
 assert.equal(merged.rows.length,1);assert.equal(merged.rows[0].hs,'40999900');assert.equal(merged.rows[0].origin,'US');
 const conflict=consolidate([row(grip,{hs:'40999900',origin:'US'}),row(grip,{hs:'87999900',origin:'US'}),row(grip,{hs:'40999900',origin:'SX'})]);
 assert.equal(conflict.rows.length,3);
});

test('line amounts add once, pack contents do not multiply purchased quantities, and missing weights do not become zero',()=>{
 const r=consolidate([row('Chair Covers 4 Piece Pack',{qty:'2',amount:'30.00',unitPrice:'15.00',gross:'1.250',net:'.750'}),row('Chair Covers 4 Piece Pack',{amount:'17.49',unitPrice:'17.49'})]).rows[0];
 assert.equal(r.qty,'3');assert.equal(r.amount,'47.49');assert.equal(r.gross,'');assert.equal(r.net,'');assert.equal(r.unitPrice,undefined);
 assert.equal(r.sourceLines[0].unitPrice,'15.00');assert.equal(r.sourceLines[1].unitPrice,'17.49');
});

test('identity remains conservative about variants, unknown prices and unrelated supplier SKUs',()=>{
 assert.equal(consolidate([row(grip),row(grip.replace('Purple A','Blue A'))]).rows.length,2);
 assert.equal(consolidate([row('Chair Covers 4 Piece Pack'),row('Chair Covers 6 Piece Pack')]).rows.length,2);
 assert.equal(consolidate([row(signal,{amount:''}),row(signal)]).rows.length,2);
 assert.equal(consolidate([row('Cut-off Title...',{sourceTitleTruncated:true}),row('Cut-off Title...',{sourceTitleTruncated:true})]).rows.length,2);
 const scoped=consolidate([row('ACME USB Keyboard Model A',{sku:'K100',brand:'ACME'}),row('ACME Model A USB Computer Keyboard',{sku:'K100',brand:'ACME'})]);
 assert.equal(scoped.rows.length,1);assert.equal(scoped.rows[0].sourceLines.length,2);
 assert.equal(consolidate([row('USB Keyboard Model A',{sku:'K100',vendor:'Supplier A'}),row('USB Keyboard Model A',{sku:'K100',vendor:'Supplier B'})]).rows.length,2);
});

test('consolidation preserves review order and browser/server source parity',()=>{
 const r=consolidate([row(signal),row('Different Product',{amount:''}),row(signal,{hs:'85999900'}),row('Different Product',{amount:'2.00'})]);
 assert.deepEqual(Array.from(r.rows,x=>x.description),[signal,'Different Product','Different Product']);
 for(const file of ['product-identity.js','goods-review.js'])assert.equal(fs.readFileSync(new URL('../operations/customs/'+file,import.meta.url),'utf8'),fs.readFileSync(new URL('../supabase/functions/customs-api/'+file,import.meta.url),'utf8'));
});
