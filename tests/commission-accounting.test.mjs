import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {inflateSync} from 'node:zlib';
import {calculate} from '../operations/commissions/engine.mjs';
import {prepareAccounting,buildAccountingReport,accountantCSV,accountantPDF,accountantFilename} from '../operations/commissions/accounting.mjs';

const projection=(document,id,revision=2)=>({id,status:document.status,invoice_no:document.invoiceNo,invoice_date:document.invoiceDate,
 arrival_date:document.arrivalDate,voyage:document.voyage,revision,charge_lines:structuredClone(document.lines),invoice_totals:structuredClone(document.totals)});
const tiny=(id='tiny',date='2026-12-10')=>({id,status:'ready',invoice_no:'INV-'+id,invoice_date:date,arrival_date:'2026-11-17',voyage:'TE1806',revision:2,
 charge_lines:[{id:'a',cents:13,taxable:true,abbCents:1},{id:'b',cents:13,taxable:true,abbCents:1},
  {id:'zero-tax',cents:1,taxable:true,abbCents:0},{id:'pass-through',cents:100,taxable:false,abbCents:0}],
 invoice_totals:{subtotalCents:127,taxableCents:27,abbCents:2,totalCents:129}});
const report=(records,options={})=>buildAccountingReport(prepareAccounting(records),{kind:'month',anchor:'2026-12-15',...options});

test('accounting uses corrected latest invoices, stored ABB and invoice dates rather than arrival dates',()=>{
 const documents=[
  calculate({invoiceNo:'SYNTHETIC-A',invoiceDate:'2026-12-10',voyage:'TE1806',warehouseMonth:'2026-11',warehouseInclude:true,
   rows:[{id:'lcl',bl:'SYNTHETIC-LCL',consignee:'LCL Customer',kind:'lcl',cf:'40'}],extras:[{id:'a',company:'Supplier A',description:'Trucking',amount:'100.00'}]}),
  calculate({invoiceNo:'SYNTHETIC-B',invoiceDate:'2026-12-11',voyage:'TE1808',warehouseMonth:'2026-11',warehouseInclude:false,
   rows:[{id:'fcl',bl:'SYNTHETIC-FCL',consignee:'FCL Customer',kind:'fcl',fclFreight:'1000.00'}],extras:[{id:'b',company:'Supplier B',description:'Handling',amount:'300.00'}]})
 ];
 const current=documents.map((d,i)=>projection(d,'synthetic-'+i)),legacy=current.map(r=>{
  const old=structuredClone(r);old.revision=1;
  for(const line of old.charge_lines){if(line.id==='warehouse')Object.assign(line,{cents:15000,abbCents:600});if(line.id==='stevedoring')Object.assign(line,{taxable:false,abbCents:0});}
  const subtotalCents=old.charge_lines.reduce((n,l)=>n+l.cents,0),abbCents=old.charge_lines.reduce((n,l)=>n+l.abbCents,0),taxableCents=old.charge_lines.filter(l=>l.taxable).reduce((n,l)=>n+l.cents,0);
  old.invoice_totals={subtotalCents,abbCents,taxableCents,totalCents:subtotalCents+abbCents};return old;
 });
 const r=report([current[0],legacy[1],legacy[0],current[1]]);
 assert.equal(r.complete,true);
 assert.deepEqual(r.totals,{invoiceCount:2,incomeCents:664900,passThroughCents:40000,abbCents:26596,totalCents:731496});
 assert.deepEqual(r.prior,{invoiceCount:0,incomeCents:0,passThroughCents:0,abbCents:0,totalCents:0});
 assert.equal(r.months.length,1);assert.deepEqual(r.months[0],{month:'2026-12',...r.totals});
 assert.equal(r.monthly,r.months);
 assert.deepEqual(r.invoices.map(i=>[i.invoiceNo,i.date,i.arrivalDate,i.revision]),[
  ['SYNTHETIC-A','2026-12-10','2026-11-17',2],['SYNTHETIC-B','2026-12-11','2026-11-24',2]
 ]);
 assert.equal(report(current,{anchor:'2026-11-17'}).totals.abbCents,0);
 const csv=accountantCSV(r);
 assert(csv.includes('"Current",2,6649,400,265.96,7314.96'));
 assert(csv.includes('"2026-12",2,6649,400,265.96,7314.96'));
 assert(csv.includes('"SYNTHETIC-A","2026-12-10","2026-11-17","TE1806",2,'));
 assert(csv.includes('"Scope","All customers"'));
 assert.match(r.basis,/tax billed/i);
 assert.equal(accountantFilename(r,'csv'),'SEPS_ACCOUNTANT_2026-12-01_2026-12-31.csv');
});

test('ABB sums individually rounded saved line amounts, including genuine zero-tax lines',()=>{
 const r=report([tiny()]);
 assert.equal(r.complete,true);
 assert.equal(r.totals.incomeCents,27);
 assert.equal(r.totals.abbCents,2);
 assert.notEqual(r.totals.abbCents,Math.round(r.totals.incomeCents*.04));
 assert.equal(r.totals.passThroughCents,100);
 assert.equal(r.totals.totalCents,129);
 assert.equal(r.totals.totalCents,r.totals.incomeCents+r.totals.passThroughCents+r.totals.abbCents);
});

test('weekly, quarterly and yearly reports separate calendar months and include empty months',()=>{
 const records=[tiny('march','2026-03-31'),tiny('april','2026-04-01')];
 const week=report(records,{kind:'week',anchor:'2026-04-01'});
 assert.equal(week.totals.invoiceCount,2);
 assert.deepEqual(week.months.map(m=>[m.month,m.invoiceCount,m.abbCents]),[['2026-03',1,2],['2026-04',1,2]]);
 const quarter=report(records,{kind:'quarter',anchor:'2026-04-01'});
 assert.equal(quarter.totals.invoiceCount,1);assert.equal(quarter.prior.invoiceCount,1);
 assert.deepEqual(quarter.months.map(m=>[m.month,m.abbCents]),[['2026-04',2],['2026-05',0],['2026-06',0]]);
 const year=report(records,{kind:'year',anchor:'2026-04-01'});
 assert.equal(year.months.length,12);assert.equal(year.totals.abbCents,4);
 const empty=report([],{kind:'year',anchor:'2027-01-01'});
 assert.equal(empty.complete,true);assert.equal(empty.months.length,12);assert.equal(empty.totals.totalCents,0);
 assert(accountantCSV(empty).includes('No completed invoices dated in this period.'));
});

test('a latest draft never revives its older ready accounting revision',()=>{
 const ready=tiny(),draft={...structuredClone(ready),status:'draft',revision:3};
 for(const records of [[ready,draft],[draft,ready]]){const r=report(records);assert.equal(r.complete,true);assert.equal(r.invoices.length,0);assert.equal(r.totals.totalCents,0);}
 const viewProjection=tiny();delete viewProjection.status;
 assert.equal(report([viewProjection]).totals.invoiceCount,1);
});

test('missing amounts or invoice dates are visible and never replaced by estimates',()=>{
 const mutations=[
  r=>delete r.invoice_date,
  r=>delete r.charge_lines[0].abbCents,
  r=>r.charge_lines[0].cents=null,
  r=>delete r.invoice_totals,
  r=>delete r.invoice_totals.taxableCents,
  r=>delete r.charge_lines
 ];
 for(const mutate of mutations){const bad=tiny();mutate(bad);const r=report([bad]);assert.equal(r.complete,false);assert.equal(r.missingCount,1);assert.equal(r.invoices.length,0);assert(r.issues.length);assert.throws(()=>accountantCSV(r),/incomplete/);assert.throws(()=>accountantPDF(r),/incomplete/);}
 const dateMissing=tiny();delete dateMissing.invoice_date;
 assert.equal(report([dateMissing],{anchor:'2030-01-01'}).complete,false);
});

test('invalid amounts, pass-through ABB and inconsistent saved totals block export',()=>{
 const mutations=[
  r=>r.invoice_date='2026-02-31',
  r=>r.charge_lines[0].cents='13',
  r=>r.charge_lines[0].cents=-13,
  r=>r.charge_lines[0].cents=13.5,
  r=>r.charge_lines[0].taxable='true',
  r=>r.charge_lines[0].abbCents=0,
  r=>r.charge_lines[3].abbCents=4,
  r=>r.invoice_totals.subtotalCents++,
  r=>r.invoice_totals.abbCents++,
  r=>r.invoice_totals.taxableCents++,
  r=>r.invoice_totals.totalCents++,
  r=>r.revision=0
 ];
 for(const mutate of mutations){const bad=tiny();mutate(bad);const r=report([bad]);assert.equal(r.complete,false);assert.equal(r.invalidCount,1);assert.throws(()=>accountantCSV(r),/incomplete/);}
 const datedElsewhere=tiny('old','2026-08-12');datedElsewhere.invoice_totals.abbCents++;
 assert.equal(report([datedElsewhere,tiny('current')]).complete,true);
 const datedPrior=tiny('prior','2026-11-12');datedPrior.invoice_totals.abbCents++;
 assert.equal(report([datedPrior]).complete,false);
 assert.equal(report(null).complete,false);
});

test('CSV escapes formula-like invoice fields and contains no bank data',()=>{
 const dangerous=tiny();dangerous.invoice_no=' =HYPERLINK("bad")';dangerous.voyage='+DANGEROUS';dangerous.paymentDetails='SECRET BANK ACCOUNT';
 const csv=accountantCSV(report([dangerous]));
 assert(csv.startsWith('\ufeff'));
 assert(csv.includes('"\'=HYPERLINK(""bad"")"'));
 assert(csv.includes('"\'+DANGEROUS"'));
 assert(!csv.includes('SECRET BANK ACCOUNT'));
});

test('accountant PDF is a real multipage document with complete invoice ledger and repeated ABB headings',()=>{
 const exports={},context={exports,module:{exports},atob,btoa,TextEncoder,TextDecoder};
 vm.runInNewContext(fs.readFileSync(new URL('../operations/commissions/vendor/jspdf.umd.min.js',import.meta.url),'utf8'),context);
 const previous=globalThis.jspdf;globalThis.jspdf=exports;
 try{
  const r=report(Array.from({length:120},(_,i)=>{const item=tiny(String(i).padStart(3,'0'));item.paymentDetails='SECRET BANK ACCOUNT';return item;}));
  const pdf=accountantPDF(r),bytes=pdf.output();assert.equal(bytes.slice(0,4),'%PDF');assert(pdf.getNumberOfPages()>1);
  const text=[...bytes.matchAll(/stream\r?\n([\s\S]*?)\r?\nendstream/g)].map(m=>inflateSync(Buffer.from(m[1],'binary')).toString('latin1')).join('\n');
  assert(text.includes('INV-000'));assert(text.includes('INV-119'));assert(text.includes('Billed ABB'));
  assert((text.match(/Billed ABB/g)||[]).length>=pdf.getNumberOfPages());
  assert(!text.includes('SECRET BANK ACCOUNT'));
 }finally{if(previous===undefined)delete globalThis.jspdf;else globalThis.jspdf=previous;}
});
