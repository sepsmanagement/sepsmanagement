import {periods,validDay} from './analytics.mjs?v=accountant-abb-1';
import {money,percent} from './engine.mjs?v=monthly-warehouse-1';

const fields=['incomeCents','passThroughCents','abbCents','totalCents'];
const zero=()=>({invoiceCount:0,incomeCents:0,passThroughCents:0,abbCents:0,totalCents:0});
const within=(day,range)=>day>=range.start&&day<=range.end;
const safeAdd=(a,b)=>{const n=a+b;if(!Number.isSafeInteger(n))throw Error('Accounting total exceeds the supported amount.');return n;};
const basis='Latest completed invoice revisions, by invoice date. Income excludes ABB and pass-through charges. ABB is tax billed; payments and tax credits are outside this sheet.';

/** Validate saved amounts before using them in an accountant report. No rates or
 * dates are estimated, and stored, individually rounded ABB amounts are summed. */
export function prepareAccounting(records){
 const latest=new Map(),issues=[];
 if(!Array.isArray(records))return {invoices:[],issues:[{invoiceId:'source',invoiceNo:'',date:null,code:'invalid',message:'Saved invoice records could not be read.'}],invalidCount:1,missingCount:0,sourceCount:0,complete:false};
 for(const [i,record]of records.entries()){
  if(!record||typeof record!=='object'){issues.push({invoiceId:'record-'+i,invoiceNo:'',date:null,code:'invalid',message:'A saved invoice record could not be read.'});continue;}
  const key=record.id||'missing-id-'+i,old=latest.get(key);
  if(!old||Number(record.revision)>Number(old.revision))latest.set(key,record);
 }
 const invoices=[];let sourceCount=0;
 for(const [id,r]of latest){
  if(r.status&&r.status!=='ready')continue;sourceCount++;
  const date=validDay(r.invoice_date)?r.invoice_date:null,invoiceNo=String(r.invoice_no??'').trim(),problems=[];
  const problem=(code,message)=>problems.push({invoiceId:String(id),invoiceNo,date,code,message});
  const cents=(value,label)=>{if(value===null||value===undefined){problem('missing',label+' is missing.');return false;}if(!Number.isSafeInteger(value)||value<0){problem('invalid',label+' must be a non-negative amount in whole cents.');return false;}return true;};
  if(!r.id)problem('missing','The saved invoice identifier is missing.');
  if(!invoiceNo)problem('missing','The invoice number is missing.');
  if(!date)problem(r.invoice_date?'invalid':'missing','A valid invoice date is required; arrival date cannot replace it.');
  if(!Number.isSafeInteger(r.revision)||r.revision<1)problem(r.revision===null||r.revision===undefined?'missing':'invalid','A valid saved invoice revision is required.');
  let subtotal=0,income=0,passThrough=0,abb=0,linesValid=true;
  if(!Array.isArray(r.charge_lines)){problem('missing','Saved invoice charge lines are missing.');linesValid=false;}
  else for(const [i,line]of r.charge_lines.entries()){
   if(!line||typeof line!=='object'){problem('invalid','Charge line '+(i+1)+' could not be read.');linesValid=false;continue;}
   const label='Charge line '+(i+1),baseValid=cents(line.cents,label+' base'),abbValid=cents(line.abbCents,label+' ABB');
   if(typeof line.taxable!=='boolean'){problem(line.taxable===null||line.taxable===undefined?'missing':'invalid',label+' needs a valid saved ABB applicability flag.');linesValid=false;}
   if(!baseValid||!abbValid||typeof line.taxable!=='boolean'){linesValid=false;continue;}
   const expected=line.taxable?percent(line.cents,4):0;
   if(line.abbCents!==expected){problem('invalid',label+(line.taxable?' ABB does not match its individually rounded 4% amount.':' is a pass-through and must not add ABB.'));linesValid=false;}
   try{subtotal=safeAdd(subtotal,line.cents);abb=safeAdd(abb,line.abbCents);if(line.taxable)income=safeAdd(income,line.cents);else passThrough=safeAdd(passThrough,line.cents);}
   catch(e){problem('invalid',e.message);linesValid=false;}
  }
  const totals=r.invoice_totals;let totalsValid=true;
  if(!totals||typeof totals!=='object'||Array.isArray(totals)){problem('missing','Saved invoice totals are missing.');totalsValid=false;}
  else for(const key of ['subtotalCents','abbCents','totalCents','taxableCents'])if(!cents(totals[key],'Invoice '+key))totalsValid=false;
  if(linesValid&&totalsValid){
   if(subtotal!==totals.subtotalCents)problem('invalid','Invoice subtotal does not match its saved charge lines.');
   if(abb!==totals.abbCents)problem('invalid','Invoice ABB total does not match its saved line ABB amounts.');
   if(income!==totals.taxableCents)problem('invalid','Invoice income does not match its ABB-applicable base charges.');
   try{if(safeAdd(subtotal,abb)!==totals.totalCents)problem('invalid','Invoice total does not equal base charges plus saved ABB.');}catch(e){problem('invalid',e.message);}
  }
  issues.push(...problems);
  if(problems.length)continue;
  invoices.push({id:String(id),invoiceNo,date,invoiceDate:date,arrivalDate:validDay(r.arrival_date)?r.arrival_date:'',voyage:String(r.voyage??''),revision:r.revision,
   invoiceCount:1,incomeCents:income,passThroughCents:passThrough,abbCents:abb,totalCents:totals.totalCents});
 }
 invoices.sort((a,b)=>a.date.localeCompare(b.date)||a.invoiceNo.localeCompare(b.invoiceNo)||a.id.localeCompare(b.id));
 const missingCount=new Set(issues.filter(i=>i.code==='missing').map(i=>i.invoiceId)).size,invalidCount=new Set(issues.filter(i=>i.code==='invalid').map(i=>i.invoiceId)).size;
 return {invoices,issues,missingCount,invalidCount,sourceCount,complete:issues.length===0};
}

const total=invoices=>invoices.reduce((sum,row)=>{sum.invoiceCount++;for(const key of fields)sum[key]=safeAdd(sum[key],row[key]);return sum;},zero());
function monthlyRows(invoices,range){
 const rows=new Map();let month=range.start.slice(0,7),last=range.end.slice(0,7);
 while(month<=last){rows.set(month,{month,...zero()});const year=Number(month.slice(0,4)),m=Number(month.slice(5));month=m===12?String(year+1).padStart(4,'0')+'-01':String(year).padStart(4,'0')+'-'+String(m+1).padStart(2,'0');}
 for(const invoice of invoices){const row=rows.get(invoice.date.slice(0,7));row.invoiceCount++;for(const key of fields)row[key]=safeAdd(row[key],invoice[key]);}
 return [...rows.values()];
}

export function buildAccountingReport(data,{kind='month',anchor}={}){
 const {current,previous}=periods(kind,anchor),invoices=data.invoices.filter(i=>within(i.date,current)),priorInvoices=data.invoices.filter(i=>within(i.date,previous));
 const issues=data.issues.filter(i=>!i.date||within(i.date,current)||within(i.date,previous));
 const months=monthlyRows(invoices,current),missingCount=new Set(issues.filter(i=>i.code==='missing').map(i=>i.invoiceId)).size,invalidCount=new Set(issues.filter(i=>i.code==='invalid').map(i=>i.invoiceId)).size;
 return {kind,anchor,current,previous,totals:total(invoices),prior:total(priorInvoices),months,monthly:months,invoices,priorInvoices,issues,missingCount,invalidCount,complete:issues.length===0,basis};
}

function assertComplete(report){if(!report?.complete)throw Error('The accountant sheet is incomplete. Correct the missing or inconsistent saved invoice amounts before downloading.');}
function csvCell(value){if(typeof value==='number')return String(value);let text=String(value??'');if(/^[\s]*[=+\-@\t\r]/.test(text))text="'"+text;return '"'+text.replace(/"/g,'""')+'"';}
const values=row=>[row.invoiceCount,...fields.map(key=>row[key]/100)];
export function accountantFilename(report,ext){return 'SEPS_ACCOUNTANT_'+report.current.start+'_'+report.current.end+'.'+ext;}
export function accountantCSV(report){
 assertComplete(report);
 const headings=['Invoice count','SEPS income USD (before ABB)','Pass-through charges USD','Billed ABB USD','Invoice total USD'];
 const rows=[['SEPS MANAGEMENT - ACCOUNTANT SHEET'],['Period',report.current.start,report.current.end],['Comparison',report.previous.start,report.previous.end],['Scope','All customers'],['Basis',report.basis],[],['Period totals',...headings],['Current',...values(report.totals)],['Previous',...values(report.prior)],[],['Month (invoice date)',...headings],...report.months.map(row=>[row.month,...values(row)]),[],['Invoice ledger - current period'],['Invoice','Invoice date','Arrival date','Voyage','Revision',...headings.slice(1)]];
 for(const row of report.invoices)rows.push([row.invoiceNo,row.date,row.arrivalDate,row.voyage,row.revision,...fields.map(key=>row[key]/100)]);
 if(!report.invoices.length)rows.push(['No completed invoices dated in this period.']);
 return '\ufeff'+rows.map(row=>row.map(csvCell).join(',')).join('\r\n');
}

export function accountantPDF(report){
 assertComplete(report);const {jsPDF}=globalThis.jspdf||{};if(!jsPDF)throw Error('The PDF writer has not loaded. Reload and try again.');
 const pdf=new jsPDF({unit:'mm',format:'a4',compress:true}),left=14,width=182,navy=[6,34,58];let y=18,header=null;
 const text=(value,size=9,bold=false)=>{header=null;pdf.setFont('helvetica',bold?'bold':'normal');pdf.setFontSize(size);pdf.setTextColor(...navy);const lines=pdf.splitTextToSize(String(value),width);if(y+lines.length*4>277){pdf.addPage();y=18;}pdf.text(lines,left,y,{lineHeightFactor:1.2});y+=lines.length*size*.4+3;};
 const row=(cells,widths,bold=false)=>{
  pdf.setFont('helvetica',bold?'bold':'normal');pdf.setFontSize(8);const content=cells.map((v,i)=>pdf.splitTextToSize(String(v),widths[i]-3)),height=Math.max(8,...content.map(lines=>lines.length*3.5+3));
  if(y+height>277){pdf.addPage();y=18;if(!bold&&header)row(header.cells,header.widths,true);}
  if(bold){header={cells,widths};pdf.setFillColor(235,241,245);pdf.rect(left,y-4,width,height,'F');}
  let x=left;for(const [i,lines]of content.entries()){pdf.text(lines,x+1,y,{lineHeightFactor:1.15});x+=widths[i];}y+=height;
 };
 const amounts=r=>[r.invoiceCount,...fields.map(key=>'$'+money(r[key]))];
 text('SEPS MANAGEMENT | ACCOUNTANT SHEET',16,true);text(report.current.start+' to '+report.current.end,11,true);text('All customers | USD | Invoice date basis');text(report.basis,8);
 const totalsHead=['Period','Invoices','SEPS income','Pass-through','Billed ABB','Total'],totalsWidths=[34,17,35,32,30,34];
 row(totalsHead,totalsWidths,true);row(['Current',...amounts(report.totals)],totalsWidths);row(['Previous',...amounts(report.prior)],totalsWidths);text('Comparison: '+report.previous.start+' to '+report.previous.end,8);
 text('Monthly totals by invoice date',12,true);row(['Month',...totalsHead.slice(1)],totalsWidths,true);for(const item of report.months)row([item.month,...amounts(item)],totalsWidths);
 text('Invoice ledger - current period',12,true);const invoiceWidths=[50,22,28,28,25,29];
 row(['Invoice / voyage / revision','Invoice date','SEPS income','Pass-through','Billed ABB','Total'],invoiceWidths,true);
 for(const item of report.invoices)row([item.invoiceNo+' | '+item.voyage+' | v'+item.revision,item.date,...fields.map(key=>'$'+money(item[key]))],invoiceWidths);
 if(!report.invoices.length)text('No completed invoices dated in this period.');
 const pages=pdf.getNumberOfPages();for(let page=1;page<=pages;page++){pdf.setPage(page);pdf.setFontSize(7);pdf.setTextColor(100,115,125);pdf.text('SEPS Management | Billed ABB | '+report.current.start+' - '+report.current.end,left,289);pdf.text('Page '+page+' of '+pages,left+width,289,{align:'right'});}
 pdf.setProperties({title:'SEPS Accountant Sheet '+report.current.start+' to '+report.current.end,author:'SEPS Management B.V.'});return pdf;
}
