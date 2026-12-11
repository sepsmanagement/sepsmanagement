import {spatialLines} from '../commissions/manifest.mjs';

const tidy = value => String(value ?? '').replace(/\s+/g,' ').trim();
const money = value => Number(String(value ?? '').replace(/,/g,'')) || 0;
const round = (n, places=2) => Number(n.toFixed(places));
const ntext = (line, lo, hi, width) => line.words.filter(w=>w.x>=lo*width && w.x<hi*width).map(w=>w.text).join(' ');

function pkgLine(line,width) {
  const middle=ntext(line,.405,.65,width);
  const match=middle.match(/(?:^|\s)(\d{1,4})\s+([A-Z][A-Z0-9\/\-\s]{0,45}\(S\))/i);
  return match ? {count:Number(match[1]),kind:tidy(match[2]).slice(0,60)} : null;
}
function measures(line,width) {
  const right=ntext(line,.642,.84,width);
  const pounds=right.match(/([\d,]+(?:\.\d+)?)\s*LBS\b/i);
  const cf=right.match(/([\d,]+(?:\.\d+)?)\s*CF\b/i);
  return {lb:pounds?money(pounds[1]):null,cf:cf?money(cf[1]):null};
}
function shippingDate(s){
 const m=String(s).match(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*-(\d{1,2})-(\d{4})\b/i);
 if(!m)return '';
 const months=['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'];
 return String(months.indexOf(m[1].toLowerCase().slice(0,3))+1).padStart(2,'0')+'/'+String(Number(m[2])).padStart(2,'0')+'/'+m[3].slice(-2);
}
function mergeNearLines(lines){
 const merged=[];
 for(const line of lines){
  const prev=merged[merged.length-1];
  if(prev && Math.abs(prev.y-line.y)<=3.6){
   prev.words.push(...line.words);prev.words.sort((a,b)=>a.x-b.x);
   prev.text=prev.words.map(w=>w.text).join(' ');
  }else merged.push({y:line.y,words:[...line.words],text:line.text});
 }
 return merged;
}
const fresh = (reference,page) => ({
 reference,shipper:'',consignee:'',container:'',seals:[],shipments:[],descriptions:[],lines:[],
 sourcePages:[page],notes:[]
});
function finish(row) {
 const lines=row.lines;
 row.packages=lines.reduce((n,l)=>n+l.count,0);
 row.weightLb=round(lines.reduce((n,l)=>n+(l.lb||0),0));
 row.volumeCf=round(lines.reduce((n,l)=>n+(l.cf||0),0));
 row.volumeCbm=round(row.volumeCf*.028316846592,4);
 row.description=[...new Set(row.descriptions)].join('; ').slice(0,480);
 row.containerType=row.container && row.container!==''?'20RG':'';
 row.loadStatus='LCL';
 if(/BEST BUY SUPERMARKET/i.test(row.consignee) && /REEFER|40HC/i.test(row.notes.join(' '))) {
  row.containerType='40RH';row.loadStatus='FCL';
 }
 row.seal=row.seals.join(',');
 row.shippingMarks=row.shipments.length?'SHIPMENT NO '+row.shipments.join(', '):'';
 row.cargoLines=lines.length;
 return row;
}
export function parseTropicalPages(pages) {
 const records=new Map(), warnings=[];
 let current=null, voyage='', departure='';
 for(const page of pages) {
  const all=page.lines.map(l=>l.text).join('\n');
  if(/\bINCOMPLETE\b/i.test(all) && !warnings.includes('Carrier document is marked INCOMPLETE; confirm that this is the final manifest.'))warnings.push('Carrier document is marked INCOMPLETE; confirm that this is the final manifest.');
  const v=all.match(/\bVOYAGE\s+TE\s*(\d{4})\b/i)?.[1];
  if(v){if(voyage && voyage!==v)throw Error('Multiple voyages detected. Use one voyage per upload.');voyage=v;}
  const dep=shippingDate(all);
  if(dep){if(departure && departure!==dep)throw Error('Conflicting sailing dates appear in the PDF.');departure=dep;}
  let cargo=null;
  for(const line of page.lines) {
   const text=line.text;
   const bol=text.match(/\bTSCW\s*(\d{7,12})\b/i);
   if(bol) {
    const ref='TSCW '+bol[1];
    if(!records.has(ref))records.set(ref,fresh(ref,page.page));
    current=records.get(ref);
    if(!current.sourcePages.includes(page.page))current.sourcePages.push(page.page);
    const sh=ntext(line,0,.21,page.width).match(/^\(SH\)\s*(.*)/i);
    if(sh && !current.shipper)current.shipper=tidy(sh[1]);
    cargo=null;
   }
   if(!current)continue;
   const ship=ntext(line,0,.21,page.width).match(/^\(SH\)\s*(.*)/i);
   if(ship && !current.shipper)current.shipper=tidy(ship[1]);
   const consignee=ntext(line,0,.21,page.width).match(/^\(CO\)\s*(.*)/i);
   if(consignee && !current.consignee)current.consignee=tidy(consignee[1]);
   for(const m of text.matchAll(/\(CN\)\s*([A-Z]{4}\d{7})/gi)) {
    const cn=m[1].toUpperCase();
    if(current.container && current.container!==cn)current.notes.push('Different container numbers found on one B/L: '+current.container+', '+cn);
    current.container=cn;
   }
   for(const m of text.matchAll(/\(SN\)\s*([\d,\s]+)/gi))for(const s of m[1].split(/[\s,]+/).filter(Boolean))if(!current.seals.includes(s))current.seals.push(s);
   for(const m of text.matchAll(/SHIPMENT\s+NO\s+(\d{7,10})/gi))if(!current.shipments.includes(m[1]))current.shipments.push(m[1]);
   if(/\bREEFER\b|\b40HC\b/i.test(text)&&!current.notes.includes('REEFER 40HC'))current.notes.push('REEFER 40HC');

   const found=pkgLine(line,page.width);
   if(found) {cargo={...found,lb:null,cf:null,page:page.page};current.lines.push(cargo);if(!current.sourcePages.includes(page.page))current.sourcePages.push(page.page);}
   const meas=measures(line,page.width);
   if((meas.lb!==null||meas.cf!==null) && cargo) {
    if(meas.lb!==null&&cargo.lb===null)cargo.lb=meas.lb;
    if(meas.cf!==null&&cargo.cf===null)cargo.cf=meas.cf;
   }
   const goods=ntext(line,.412,.654,page.width);
   if(goods && !found && !/^(NOEEI|AES\b|REF:|THIS COLUMN|NUMBER AND KIND|Answer col|THESE|CARGO DECLARATION)/i.test(goods) && !/^(\d+(?:\.\d+)?|KG|CuM)$/i.test(goods) && !/^\(?CN\)?|^\(?SN\)?/i.test(goods)) {
    const description=tidy(goods).replace(/^\s*-\s*/,'');
    if(description.length>3 && !current.descriptions.includes(description) && current.descriptions.length<30)current.descriptions.push(description.slice(0,150));
   }
  }
 }
 const rows=[...records.values()].map(finish);
 if(!rows.length)throw Error('No TSCW Bill of Lading numbers found. Please upload a text-readable Tropical Shipping manifest.');
 for(const r of rows){
  if(!r.shipper)warnings.push(r.reference+': shipper missing.');
  if(!r.consignee)warnings.push(r.reference+': consignee missing.');
  if(!r.container)warnings.push(r.reference+': container (CN) missing.');
  if(r.lines.some(l=>l.lb===null||l.cf===null))warnings.push(r.reference+': one or more cargo lines have missing weight or volume.');
  if(!r.packages)warnings.push(r.reference+': package quantity not found.');
 }
 return {voyage,departure,rows,warnings,summary:summarize(rows)};
}
export function summarize(rows){
 return {bols:rows.length,packages:rows.reduce((n,r)=>n+(Number(r.packages)||0),0),weightLb:round(rows.reduce((n,r)=>n+(Number(r.weightLb)||0),0)),volumeCf:round(rows.reduce((n,r)=>n+(Number(r.volumeCf)||0),0)),containers:[...new Set(rows.map(r=>r.container).filter(Boolean))]};
}
export async function readManifest(file,onProgress=()=>{}) {
 if(!/\.pdf$/i.test(file.name))throw Error('Select a PDF manifest.');
 if(file.size>30*1024*1024)throw Error('Use a manifest PDF smaller than 30 MB.');
 const pdf=await globalThis.pdfjsLib.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false}).promise;
 const pages=[];
 try {
  if(pdf.numPages>150)throw Error('Manifest exceeds 150 pages.');
  for(let index=1;index<=pdf.numPages;index++){
   onProgress('Reading page '+index+' / '+pdf.numPages);
   const page=await pdf.getPage(index);
   const spatial=spatialLines((await page.getTextContent()).items,page.getViewport({scale:1}),index);
   pages.push({...spatial,lines:mergeNearLines(spatial.lines)});
   page.cleanup();
  }
  return parseTropicalPages(pages);
 }finally{await pdf.destroy();}
}
