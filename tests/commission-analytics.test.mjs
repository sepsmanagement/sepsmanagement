import test from 'node:test';import assert from 'node:assert/strict';import {prepareData,buildReport,periods,rangeFor,movePeriod,change,comparisonHistory,reportCSV,pieParts} from '../operations/commissions/analytics.mjs';
import {calculate} from '../operations/commissions/engine.mjs';
const shipment=(name,kind,cf,bl,containers='')=>({id:bl,bl,include:true,consignee:name,kind,cf,containers});
const record=(id,arrival,rows,extra={})=>({id,arrival_date:arrival,voyage:'TE'+id,invoice_no:'TR-'+id,revision:1,updated_at:arrival+'T12:00:00Z',shipment_rows:rows,charge_lines:[{id:'agency-inward',category:'agency',taxable:true,cents:10000},...rows.filter(r=>r.include).map(r=>({id:'commission-'+r.id,category:r.kind,bl:r.bl,taxable:true,cents:r.kind==='lcl'?100:5000})),{id:'extra',category:'extra',taxable:false,cents:999999},{id:'stevedoring',category:'pass-through',taxable:false,cents:50000}],...extra});
const history=()=>[record('1800','2026-10-20',[shipment('Alice','lcl','5','O-A'),shipment('Dave','lcl','3','O-D')]),record('1804','2026-11-10',[shipment('Alice','lcl','10','P-A'),shipment('Bob','fcl','1000','P-B','1x40HC')]),record('1806','2026-11-17',[shipment('ALICE','lcl','20','C-A'),shipment('Carol','fcl','2000','C-C','2x40HC'),shipment('Dave','lcl','5','C-D')])];
test('calendar periods cover Mondays, leap months, quarters and year changes without timezone drift',()=>{assert.deepEqual(periods('week','2027-01-01'),{current:{kind:'week',start:'2026-12-28',end:'2027-01-03'},previous:{kind:'week',start:'2026-12-21',end:'2026-12-27'}});assert.equal(rangeFor('month','2028-02-20').end,'2028-02-29');assert.equal(rangeFor('quarter','2027-01-01').end,'2027-03-31');assert.equal(periods('quarter','2027-01-01').previous.start,'2026-10-01');assert.equal(periods('year','2027-12-31').previous.start,'2026-01-01');assert.equal(movePeriod('month','2026-12-31',1),'2027-01-01');assert.throws(()=>rangeFor('month','2026-02-31'));});
test('earnings sum taxable base cents only, excluding ABB, pass-throughs and draft documents',()=>{const r=history()[2];r.charge_lines.push({id:'chassis',category:'rental',taxable:true,cents:24750,abbCents:990},{id:'unstuffing',category:'service',taxable:true,cents:25000,abbCents:1000},{id:'warehouse',category:'rental',taxable:true,cents:15000,abbCents:600});r.charge_lines[0].abbCents=400;const data=prepareData([r,{...r,id:'draft',status:'draft'}]);const report=buildReport(data,{kind:'week',anchor:'2026-11-17'});assert.equal(report.metrics.earnings,79950);assert.equal(report.invoiceCount,1);assert(report.breakdown.some(p=>p.name==='Chassis rental'&&p.value===24750));assert.equal(report.metrics.lclCF,2500);assert.equal(report.metrics.fclBL,1);assert.equal(report.metrics.fclContainers,2);});
test('weekly gains distinguish first-seen and returning customers, and inactivity is period-specific',()=>{const r=buildReport(prepareData(history()),{kind:'week',anchor:'2026-11-17'});assert.equal(r.gained,2);assert.equal(r.firstSeen,1);assert.equal(r.returning,1);assert.equal(r.inactive,1);assert.equal(r.metrics.customers,3);assert.equal(r.prior.customers,2);assert.equal(r.customers.find(c=>c.name==='Bob').status,'Inactive');assert.equal(r.customers.find(c=>c.name==='Dave').status,'Returning');assert.equal(r.customers.find(c=>c.name==='Carol').status,'First seen');assert.equal(r.customers.find(c=>c.key==='alice').current.lclCF,2000);assert.equal(r.customers.find(c=>c.key==='alice').previous.lclCF,1000);assert.equal(pieParts(r,'customers').reduce((n,p)=>n+p.value,0),3);});
test('customer drill-down attributes commissions rather than distributing voyage-wide fees',()=>{const r=buildReport(prepareData(history()),{kind:'week',anchor:'2026-11-17',customer:'alice'});assert.equal(r.metrics.earnings,100);assert.equal(r.prior.earnings,100);assert.equal(r.metrics.lclCF,2000);assert.equal(r.metrics.fclBL,0);assert.equal(r.customerName,'Alice');assert.equal(r.customers.length,1);assert.equal(r.series.reduce((n,s)=>n+(s.current?.earnings||0),0),100);});
test('only latest revisions count, and repeated voyage/B/Ls count once for volume while bills retain their earnings',()=>{const r=history()[2],duplicate={...r,id:'another-invoice',updated_at:'2026-11-18T12:00:00Z'},old={...r,revision:0,charge_lines:[]};const data=prepareData([old,r,duplicate]);const report=buildReport(data,{kind:'week',anchor:'2026-11-17'});assert.equal(data.invoices.length,2);assert.equal(report.duplicates,3);assert.equal(report.metrics.lclBL,2);assert.equal(report.metrics.fclBL,1);assert.equal(report.metrics.earnings,30400);});
test('missing manual CF and container counts remain visible instead of fabricated volume',()=>{const rows=[shipment('Manual LCL','lcl','','M-L'),shipment('Manual FCL','fcl','','M-F')];const r=buildReport(prepareData([record('1806','2026-11-17',rows)]),{kind:'month',anchor:'2026-11-17'});assert.equal(r.metrics.lclBL,1);assert.equal(r.metrics.fclBL,1);assert.equal(r.metrics.missingLclCF,1);assert.equal(r.metrics.missingFclContainers,1);assert.equal(r.metrics.fclContainers,0);assert.equal(r.metrics.lclCF,0);});
test('month comparisons preserve extra days from the previous calendar month and zero denominators are clear',()=>{const r=buildReport(prepareData([]),{kind:'month',anchor:'2027-02-15'});assert.equal(r.series.length,31);assert.equal(r.series[30].current,null);assert.equal(r.series[30].previousDate,'2027-01-31');assert.equal(change(100,0).percent,null);assert.equal(change(100,0).label,'New activity');assert.equal(change(0,100).label,'-100.0%');assert.equal(change(0,0).label,'No change');});
test('weekly and monthly histories use separate units and CSV contains source dates and safe customer text',()=>{const data=prepareData(history()),r=buildReport(data,{kind:'month',anchor:'2026-11-17'}),weekly=comparisonHistory(data,'week',r.anchor),monthly=comparisonHistory(data,'month',r.anchor);assert.equal(weekly.length,8);assert.equal(monthly.length,6);assert.equal(weekly.at(-1).metrics.lclCF,2500);assert.equal(monthly.at(-1).metrics.lclCF,3500);r.customers.push({name:'=HYPERLINK("bad")',status:'Inactive',current:{lclCF:0,fclBL:0,lclBL:0,commission:0},previous:{lclCF:0,fclBL:0,lclBL:0,commission:0}});const csv=reportCSV(r,{weekly,monthly});assert(csv.includes('Weekly comparison'));assert(csv.includes('Monthly comparison'));assert(csv.includes("'=HYPERLINK"));assert(csv.includes('2026-11-17'));assert(!csv.includes('999999'));});

test('corrected monthly invoices replace legacy earnings everywhere without ABB or supplier charges',()=>{
 const documents=[
  calculate({invoiceNo:'SYNTHETIC-A',invoiceDate:'2026-11-17',voyage:'TE1806',warehouseMonth:'2026-11',warehouseInclude:true,
   rows:[{id:'lcl',bl:'SYNTHETIC-LCL',consignee:'LCL Customer',kind:'lcl',cf:'40'}],
   extras:[{id:'supplier-a',company:'Supplier A',description:'Trucking',amount:'100.00'}]}),
  calculate({invoiceNo:'SYNTHETIC-B',invoiceDate:'2026-11-24',voyage:'TE1808',warehouseMonth:'2026-11',warehouseInclude:false,
   rows:[{id:'fcl',bl:'SYNTHETIC-FCL',consignee:'FCL Customer',kind:'fcl',fclFreight:'1000.00',containers:'1x40HC'}],
   extras:[{id:'supplier-b',company:'Supplier B',description:'Handling',amount:'300.00'}]})
 ];
 const current=documents.map((d,i)=>({id:'synthetic-'+i,invoice_no:d.invoiceNo,voyage:d.voyage,arrival_date:d.arrivalDate,
  status:d.status,revision:2,updated_at:'2026-12-21T12:00:00Z',shipment_rows:d.rows,charge_lines:d.lines}));
 // These older view projections reflect the previous $150 weekly rent and
 // untaxed stevedoring. They must never be added to the corrected revisions.
 const legacy=current.map(r=>({...structuredClone(r),revision:1,updated_at:'2026-12-01T12:00:00Z',
  charge_lines:r.charge_lines.map(l=>l.id==='warehouse'?{...l,cents:15000,abbCents:600}:
   l.id==='stevedoring'?{...l,taxable:false,abbCents:0,category:'pass-through'}:l)}));
 const data=prepareData([current[0],legacy[1],legacy[0],current[1]]);
 const report=buildReport(data,{kind:'month',anchor:'2026-11-24'});
 assert.equal(report.invoiceCount,2);
 assert.equal(report.sourceCount,2);
 assert.equal(report.metrics.earnings,664900);
 assert.equal(report.metrics.earnings,documents.reduce((n,d)=>n+d.totals.taxableCents,0));
 assert.equal(documents.reduce((n,d)=>n+d.totals.abbCents,0),26596);
 assert.equal(documents.reduce((n,d)=>n+d.totals.totalCents,0)-report.metrics.earnings,26596+40000);
 assert.equal(report.metrics.commission,5400);
 assert.deepEqual(Object.fromEntries(report.breakdown.map(p=>[p.name,p.value])),{
  'Agency fees':400000,'Stevedoring fees':100000,'Chassis rental':49500,
  'LCL unstuffing':50000,'Warehouse rental':60000,'LCL commissions':400,'FCL commissions':5000
 });
 assert.equal(pieParts(report,'earnings').reduce((n,p)=>n+p.value,0),664900);
 assert.equal(report.series.reduce((n,s)=>n+(s.current?.earnings||0),0),664900);
 const weekly=comparisonHistory(data,'week',report.anchor),monthly=comparisonHistory(data,'month',report.anchor);
 assert.equal(weekly.at(-2).metrics.earnings,360150);
 assert.equal(weekly.at(-1).metrics.earnings,304750);
 assert.equal(monthly.at(-1).metrics.earnings,664900);
 assert.equal(monthly.at(-2).metrics.earnings,0);
 for(const [customer,commission]of [['lcl customer',400],['fcl customer',5000]]){
  const focus=buildReport(data,{kind:'month',anchor:report.anchor,customer});
  assert.equal(focus.metrics.earnings,commission);
  assert.equal(focus.metrics.commission,commission);
  assert.equal(focus.series.reduce((n,s)=>n+(s.current?.earnings||0),0),commission);
 }
 const csv=reportCSV(report,{weekly,monthly});
 assert(csv.includes('"SEPS earnings before ABB",6649,0,"New activity"'));
 assert(csv.includes('"2026-11-16",3601.5,'));
 assert(csv.includes('"2026-11-23",3047.5,'));
 assert(csv.includes('"2026-11-01",6649,'));
 assert(!csv.includes('265.96'));
 assert(!csv.includes('7314.96'));
});

test('a latest draft revision cannot resurrect its older completed invoice',()=>{
 const ready={...history()[2],status:'ready',revision:1};
 const draft={...ready,status:'draft',revision:2,updated_at:'2026-12-21T12:00:00Z'};
 for(const records of [[ready,draft],[draft,ready]]){
  const data=prepareData(records),report=buildReport(data,{kind:'month',anchor:'2026-11-17'});
  assert.equal(report.invoiceCount,0);
  assert.equal(report.sourceCount,0);
  assert.equal(report.metrics.earnings,0);
  assert.equal(report.metrics.shipments,0);
 }
});
