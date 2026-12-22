import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const context=vm.createContext({});
vm.runInContext(fs.readFileSync(new URL('../operations/customs/automation.js',import.meta.url),'utf8'),context);
const auto=context.SepsAuto;
const document=(name,text,extra={})=>({name,roleOverride:'bl',pages:[{page:1,text}],...extra});
const invoice={name:'synthetic-invoice',pages:[{text:'Invoice\nComputer Mouse 1 10.00 10.00\nSubtotal $10.00\nTotal $10.00'}]};
const bill=(ref,extra='')=>`BILL OF LADING\nB/L No: ${ref}\nCarrier: Tropical Shipping\nVoyage: TE1806\nGross Weight: 2 KG\nFreight: $10.00\nInsurance Premium: $0.00\nTOTAL USD 10.00\n${extra}`;

test('full Tropical references survive line breaks, digit spacing and spaced slash labels without colliding',()=>{
 const source1='BILL OF LADING\nB / L No.\nTSCW\n6 2 7 5 0 8 9 7\nCarrier Name\nTROPICAL SHIPPING\nARRIVING:\nTROPIC EXPRESS - TE 1806\nEDA 17 NOV\nGross Weight: 2 KG\nOCEAN FREIGHT - STT\nUSD 10.00\nINSURANCE PREMIUM\n$0.00\nTOTAL USD\n10.00';
 const source2=source1.replace('6 2 7 5 0 8 9 7','6 2 7 5 0 8 9 8');
 const a=auto.transport(source1);
 assert.equal(a.bl.value,'TSCW 62750897');assert.equal(a.voyage.value,'TE1806');assert.equal(a.vessel.value,'TROPIC EXPRESS');assert.equal(a.freight.value,'10.00');assert.equal(a.insurance.value,'0.00');assert.equal(a.carrierTotal.value,'10.00');
 const result=auto.analyze([document('first.pdf',source1),document('second.pdf',source2),invoice]);
 assert.equal(result.transportDocuments.length,2);assert.equal(result.shipment.bl,'TSCW 62750897; TSCW 62750898');assert.equal(result.shipment.freight,'20.00');assert.equal(result.issues.length,0);
});

test('wrapped carrier, voyage and exporter labels retain their source evidence',()=>{
 const result=auto.transport('Bill of Lading\nB/L No: WRAPPED-1234\nCARRIER NAME\nExample Carrier Ltd\nVOYAGE NO.\nTE\n1806\nSHIPPER / EXPORTER\nExample Goods Company\nPackages\n3\nGross Weight: 4 KG\nFreight:\nUSD\n25.00\nInsurance Premium:\n0.00\nTOTAL USD 25.00');
 assert.equal(result.carrier.value,'Example Carrier Ltd');assert.equal(result.voyage.value,'TE1806');assert.equal(result.exporter.value,'Example Goods Company');assert.equal(result.cartons.value,'3');assert.equal(result.freight.value,'25.00');assert.match(result.freight.quote,/Freight/);
});

test('a wrapped airway bill includes both the airline prefix and its complete number',()=>{
 const result=auto.transport('Air Waybill\nAWB No:\n176-\n12345678\nCarrier: Example Airline\nGross Weight: 3 KG\nFreight: $12.00');
 assert.equal(result.bl.value,'176-12345678');assert.equal(result.freight.value,'12.00');
});

test('comma-grouped printed total weights remain numeric and zero-rounded KG uses stated pounds',()=>{
 const a=auto.transport('Bill of Lading\nB/L No: WEIGHT-123\nTOTAL 2,721.60 1,234.50 12.00 2.00');
 assert.equal(a.gross.value,'1234.500');
 const b=auto.transport('Bill of Lading\nB/L No: WEIGHT-124\nGRAND TOTAL 3 2.20 0.00 1.00 1.00');
 assert.equal(b.gross.value,'0.998');assert.match(b.gross.method,/pounds/);
});

test('readings of the same B/L complement missing fields without duplicating charges',()=>{
 const partial=bill('TSCW 62750897').replace('Gross Weight: 2 KG\n','').replace('Freight: $10.00\n','').replace('TOTAL USD 10.00\n','');
 const result=auto.analyze([document('first-reading.pdf',partial),document('complete-reading.pdf',bill('TSCW62750897')),invoice]);
 assert.equal(result.transportDocuments.length,1);assert.equal(result.shipment.freight,'10.00');assert.equal(result.shipment.gross,'2');assert.equal(result.issues.length,0);
 assert.equal(result.transportDocuments[0].documents.length,2);assert.equal(result.evidence.freight.sources[0].document,'complete-reading.pdf');
 const changed=auto.analyze([document('original',bill('TSCW 62750897')),document('conflict',bill('TSCW62750897').replace('Freight: $10.00','Freight: $11.00')),invoice]);
 assert(changed.issues.some(message=>message.includes('same B/L')));assert.equal(changed.transportDocuments.length,1);
});

test('one unreadable B/L preserves known source totals as explicit partials, not complete freight',()=>{
 const bad=document('unreadable.pdf','BILL OF LADING\nB/L No: PARTIAL-222\nCarrier: TROPICAL SHIPPING\nVoyage: TE1806\nWeight unreadable\nFreight unreadable');
 const result=auto.analyze([document('readable.pdf',bill('PARTIAL-111')),bad,invoice]);
 assert.equal(result.shipment.freight,undefined);assert.equal(result.partialTransportTotals.freight.value,'10.00');assert.equal(result.evidence.freight.partialValue,'10.00');assert.equal(result.evidence.freight.complete,false);
 assert.deepEqual(Array.from(result.partialTransportTotals.freight.missingDocuments),['unreadable.pdf']);assert.equal(result.transportDocuments[0].fields.freight.value,'10.00');assert(result.issues.some(message=>message.includes('combined total cannot be verified')));
 assert.equal(result.shipment.bl,'PARTIAL-111; PARTIAL-222');assert(!result.issues.some(message=>message.includes('different carrier')));
});

test('a malformed source page cannot prevent good B/Ls and invoices from being parsed',()=>{
 const malformed={name:'bad.pdf',roleOverride:'bl',pages:[null,{page:2,text:null}]};
 const result=auto.analyze([malformed,document('good.pdf',bill('GOOD-1234')),invoice]);
 assert.equal(result.items.length,1);assert.equal(result.transportDocuments.find(b=>b.reference==='GOOD-1234').fields.freight.value,'10.00');assert.equal(result.partialTransportTotals.freight.value,'10.00');assert(result.issues.some(message=>message.includes('bad.pdf')));
 assert(!JSON.stringify(result).includes('NaN'));
});

test('an identical repeated whole charge table on a continuation page is counted once',()=>{
 const block='OCEAN FREIGHT 10.00\nDOCUMENTATION FEE 5.00\nTOTAL USD 15.00';
 const pages=[{page:1,text:'BILL OF LADING\nB/L No: REPEAT-1234\nPage 1 of 2\n'+block},{page:2,text:'BILL OF LADING\nB/L No: REPEAT-1234\nPage 2 of 2\n'+block}];
 const result=auto.transport(pages.map(p=>p.text).join('\n'),pages);
 assert.equal(result.freight.value,'10.00');assert.equal(result.other.value,'5.00');assert.equal(result.carrierTotal.value,'15.00');assert.match(result.other.method,/Repeated identical/);
 const legitimate=auto.transport('BILL OF LADING\nB/L No: FEES-123\nOCEAN FREIGHT 10.00\nDOCUMENTATION FEE 5.00\nDOCUMENTATION FEE 5.00\nTOTAL USD 20.00');
 assert.equal(legitimate.other.value,'10.00');
});

test('an explicitly printed zero freight is retained and does not become missing',()=>{
 const result=auto.analyze([document('free.pdf',bill('ZERO-123').replace('Freight: $10.00','Freight: $0.00').replace('TOTAL USD 10.00','TOTAL USD 0.00')),invoice]);
 assert.equal(result.shipment.freight,'0.00');assert.equal(result.transportDocuments[0].fields.freight.value,'0.00');assert.equal(result.issues.length,0);
});
