import test from 'node:test';
import assert from 'node:assert/strict';
import {parseTropicalPages,summarize} from '../operations/waybills/parser.mjs';
import {makeWaybill,makeZip,csvIndex} from '../operations/waybills/engine.mjs';

function line(...pairs){
 const words=pairs.map(([x,text])=>({x,text})).sort((a,b)=>a.x-b.x);
 return {text:words.map(w=>w.text).join(' '),words,y:10};
}
const page1={page:1,width:1009,lines:[
 line([20,'TROPIC EXPRESS VOYAGE TE1814']),
 line([20,'Dec-14-2026 18:00:00']),
 line([20,'(SH)GO FO EXPRESS'],[220,'TSCW 19157394'],[302,'(MN)SHIPMENT NO 14935509']),
 line([302,'(CN)BSIU3305741']),
 line([418,'1'],[437,'BAG(S)'],[667,'2.00'],[705,'LBS'],[735,'0.10'],[775,'CF']),
 line([20,'(CO)ROUSE, LARISSA'],[418,'CLOTHES'],[667,'0.91'],[705,'KG']),
 line([20,'(SH)AMAZON.COM'],[220,'TSCW 19231244'],[302,'(MN)SHIPMENT NO 15015189']),
 line([302,'(CN)BSIU3305741']),
 line([418,'1'],[437,'CARTON(S)'],[667,'20.00'],[705,'LBS'],[735,'1.80'],[775,'CF']),
 line([20,'(CO)MITCHELL, HADAKI'],[418,'CABINETS'])
]};
const page2={page:2,width:1009,lines:[
 line([20,'TROPIC EXPRESS VOYAGE TE1814']),
 line([20,'Dec-14-2026 18:00:00']),
 line([302,'(MN)SHIPMENT NO 15019221']),
 line([302,'(CN)BSIU3305741']),
 line([418,'1'],[437,'CARTON(S)'],[667,'26.00'],[705,'LBS'],[735,'3.60'],[775,'CF']),
 line([418,'BEDDING SET'])
]};

test('extracts B/L records from multi-page Tropical shipment lines',()=>{
 const parsed=parseTropicalPages([page1,page2]);
 assert.equal(parsed.voyage,'1814');
 assert.equal(parsed.departure,'12/14/26');
 assert.equal(parsed.rows.length,2);
 assert.equal(parsed.summary.packages,3);
 assert.equal(parsed.summary.weightLb,48);
 assert.equal(parsed.summary.volumeCf,5.5);
 assert.equal(parsed.rows[0].reference,'TSCW 19157394');
 assert.equal(parsed.rows[0].consignee,'ROUSE, LARISSA');
 assert.equal(parsed.rows[0].container,'BSIU3305741');
 assert.equal(parsed.rows[1].packages,2);
 assert.equal(parsed.rows[1].weightLb,46);
 assert.deepEqual(parsed.rows[1].shipments,['15015189','15019221']);
});

test('native waybill retains proven ASYCUDA field names and empty Information',()=>{
 const rows=parseTropicalPages([page1,page2]).rows;
 const xml=makeWaybill(rows[0],{voyage:'1814',date:'12/14/26',lineNumber:1});
 assert.match(xml,/<Voyage_number>1814<\/Voyage_number>/);
 assert.match(xml,/<Date_of_departure>12\/14\/26<\/Date_of_departure>/);
 assert.match(xml,/<Bol_reference>TSCW 19157394<\/Bol_reference>/);
 assert.match(xml,/<Status>MST<\/Status>/);
 assert.match(xml,/<Bol_Nature>23<\/Bol_Nature>/);
 assert.match(xml,/<Package_type_code>LSGS<\/Package_type_code>/);
 assert.match(xml,/<Information_part_a><null\/><\/Information_part_a>/);
 assert.match(xml,/<IDT>BSIU3305741<\/IDT>/);
 assert.match(xml,/<Type>20RG<\/Type>/);
 assert.match(xml,/<Full>LCL<\/Full>/);
 assert.match(xml,/<Total_number_of_containers>1<\/Total_number_of_containers>/);
 assert.match(xml,/<Previous_document_reference><null\/><\/Previous_document_reference>/);
 assert.doesNotMatch(xml,/<Voyage_number>01814<\/Voyage_number>/);
 assert.doesNotMatch(xml,/<Information_part_a>CONTAINER/);
 assert.match(xml,/<Total_gross_mass_manifested>2\.0<\/Total_gross_mass_manifested>/);
});

test('rejects erroneous dates and preserves XML escaping',()=>{
 const item={...parseTropicalPages([page1,page2]).rows[0],consignee:'ROUSE & SONS'};
 assert.match(makeWaybill(item,{voyage:'1814',date:'12/14/26',lineNumber:1}),/ROUSE &amp; SONS/);
 assert.throws(()=>makeWaybill(item,{voyage:'01814',date:'12/14/26',lineNumber:1}),/Voyage/);
 assert.throws(()=>makeWaybill(item,{voyage:'1814',date:'14\/12\/2026',lineNumber:1}),/Invalid departure date/);
 assert.throws(()=>makeWaybill(item,{voyage:'1814',date:'02\/30\/26',lineNumber:1}),/Invalid departure date/);
});

test('creates valid stored UTF-8 ZIP entries, separate customer names and CSV',()=>{
 const rows=parseTropicalPages([page1,page2]).rows;
 const files=rows.map((row,i)=>({name:'WAYBILL_'+(i+1)+'.xml',content:makeWaybill(row,{voyage:'1814',date:'12/14/26',lineNumber:i+1})}));
 const zip=makeZip(files);
 const bytes=Buffer.from(zip);
 assert.equal(bytes.readUInt32LE(0),0x04034b50);
 assert.equal(bytes.readUInt32LE(bytes.length-22),0x06054b50);
 assert.equal(bytes.readUInt16LE(bytes.length-12),2);
 assert.equal((Buffer.from(zip).toString('utf8').match(/AsycudaWorld_Manifest/g)||[]).length,4);
 const csv=csvIndex(rows);
 assert.match(csv,/TSCW 19157394/);
 assert.match(csv,/TSCW 19231244/);
 assert.equal(summarize(rows).containers.length,1);
});