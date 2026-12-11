import {readManifest,summarize} from './parser.mjs';
import {makeWaybill,makeZip,csvIndex} from './engine.mjs';

const $=id=>document.getElementById(id);
const text=(tag,value,cls)=>{const el=document.createElement(tag);if(value!==undefined)el.textContent=value;if(cls)el.className=cls;return el;};
let rows=[],activeIndex=-1;
const str=x=>String(x??'').trim();
const value=x=>Number(x||0).toLocaleString('en-US',{maximumFractionDigits:2});
const announce=s=>{$('upload-status').textContent=s;};
function download(data,name,mime){
 const blob=new Blob([data],{type:mime}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
}
const safeName=s=>str(s).replace(/[^a-zA-Z0-9_-]+/g,'_').replace(/^_+|_+$/g,'').slice(0,65);
function currentSettings(){
 const voyage=str($('voyage').value),date=str($('departure').value);
 if(!/^\d{4}$/.test(voyage))throw Error('Voyage must have exactly four digits, for example 1814.');
 if(!/^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/.test(date))throw Error('Departure date must be MM/DD/YY, for example 12/14/26.');
 return {voyage,date};
}
function pendingWarnings(){
 const w=[];
 for(const row of rows){
  if(!row.shipper||!row.consignee)w.push(row.reference+': missing shipper or consignee');
  if(!row.container)w.push(row.reference+': missing container number');
  if(!row.packages)w.push(row.reference+': missing packages');
  if(!row.weightLb)w.push(row.reference+': zero weight; verify carrier figures');
  if(!row.volumeCf)w.push(row.reference+': zero volume; verify carrier figures');
 }
 return w;
}
function renderWarnings(extra=[]){
 const list=$('warnings'),notes=[...new Set([...extra,...pendingWarnings()])];
 $('warnings-box').hidden=!notes.length;list.replaceChildren(...notes.map(w=>text('li',w)));
}
function renderStats(){
 const summary=summarize(rows);
 $('stat-bols').textContent=value(summary.bols);$('stat-pieces').textContent=value(summary.packages);
 $('stat-weight').textContent=value(summary.weightLb);$('stat-volume').textContent=value(summary.volumeCf);
 $('stat-containers').textContent=value(summary.containers.length);
}
function renderTable(){
 const q=str($('filter').value).toLowerCase(),body=$('rows');body.replaceChildren();
 let count=0;
 rows.forEach((row,index)=>{
  if(q && ![row.reference,row.consignee,row.shipper,row.container].some(f=>str(f).toLowerCase().includes(q)))return;
  count++;const tr=text('tr');const cells=[index+1,row.reference,row.consignee,row.packages,row.weightLb,row.volumeCf,[row.container,row.containerType,row.loadStatus].filter(Boolean).join(' / ')];
  for(const c of cells)tr.append(text('td',String(c??'')));
  const last=text('td'),edit=text('button','Edit','edit');edit.type='button';edit.onclick=()=>editRow(index);last.append(edit);tr.append(last);body.append(tr);
 });
 $('table-status').textContent='Showing '+count+' of '+rows.length+' Bills of Lading.';
 renderStats();renderWarnings(window.__manifestWarnings||[]);
}
function editRow(index){
 activeIndex=index;const row=rows[index],f=$('edit-form');
 $('editing-label').textContent=row.reference+' · '+row.consignee;
 for(const name of ['reference','consignee','shipper','packages','weightLb','volumeCf','container','containerType','loadStatus','seal','shippingMarks','description']){
  if(f.elements.namedItem(name))f.elements.namedItem(name).value=row[name]??'';
 }
 $('editor').showModal();
}
$('edit-form').onsubmit=e=>{
 e.preventDefault();if(activeIndex<0)return;
 const form=e.currentTarget,old=rows[activeIndex],copy={...old};
 for(const name of ['reference','consignee','shipper','container','containerType','loadStatus','seal','shippingMarks','description'])copy[name]=str(form.elements.namedItem(name).value);
 for(const name of ['packages','weightLb','volumeCf'])copy[name]=Number(form.elements.namedItem(name).value);
 if(!Number.isInteger(copy.packages)||copy.packages<=0){alert('Enter a whole-number package count greater than zero.');return;}
 if(!copy.shipper||!copy.consignee||!copy.container||!copy.reference){alert('B/L reference, shipper, consignee and container cannot be blank.');return;}
 rows[activeIndex]=copy;activeIndex=-1;$('editor').close();renderTable();$('export-status').textContent='Changes saved in this browser tab. Download fresh XMLs to include corrections.';
};
$('close-editor').onclick=()=>{$('editor').close();};
$('cancel-edit').onclick=()=>{$('editor').close();};
$('filter').oninput=renderTable;
function generate(){
 const options=currentSettings(),filtered=[...rows].map((row)=>({...row,
  containerType: row.containerType || (/BEST BUY/i.test(row.consignee)?$('reefer-type').value:$('lcl-type').value),
  loadStatus:row.loadStatus||(/BEST BUY/i.test(row.consignee)?'FCL':'LCL')
 }));
 const identifiers=new Set(),files=[];
 for(let i=0;i<filtered.length;i++){
  const row=filtered[i],ref=row.reference.replace(/\s/g,'').toUpperCase();
  if(identifiers.has(ref))throw Error('Duplicate B/L '+row.reference+'. Resolve the duplicate before export.');
  identifiers.add(ref);
  const name=safeName(row.consignee)+'_TE'+options.voyage+'_'+ref+'.xml';
  files.push({name,content:makeWaybill(row,{voyage:options.voyage,date:options.date,lineNumber:i+1})});
 }
 return {options,files,filtered};
}
$('download-zip').onclick=()=>{
 const btn=$('download-zip');btn.disabled=true;
 try{
  const {options,files}=generate();
  if(!files.length)throw Error('Upload a manifest first.');
  const zip=makeZip(files);
  download(zip,'TE'+options.voyage+'_ASYCUDA_'+files.length+'_WAYBILLS.zip','application/zip');
  $('export-status').textContent='Downloaded '+files.length+' individually named XML files. Review in ASYCUDA before registration.';
 }catch(e){$('export-status').textContent='Export stopped: '+e.message;}finally{btn.disabled=false;}
};
$('download-csv').onclick=()=>{
 try{const opts=currentSettings();download(csvIndex(rows),'TE'+opts.voyage+'_BOL_RECONCILIATION.csv','text/csv;charset=utf-8');$('export-status').textContent='Reconciliation CSV downloaded.';}catch(e){$('export-status').textContent=e.message;}
};
async function importFile(file){
 if(!file)return;
 $('results').hidden=true;rows=[];$('filter').value='';$('export-status').textContent='';announce('Reading manifest…');
 try{
  if(!window.pdfjsLib)throw Error('PDF reader did not load. Reload and try again.');
  const result=await readManifest(file,announce);
  rows=result.rows;window.__manifestWarnings=result.warnings;
  $('voyage').value=result.voyage;$('departure').value=result.departure;
  $('source-badge').textContent=file.name;
  $('results').hidden=false;renderTable();
  announce('Imported '+rows.length+' B/Ls from '+file.name+'. Please review warnings and figures before export.');
 }catch(e){announce('Could not import PDF: '+e.message);$('results').hidden=true;}
}
$('pdf-file').onchange=e=>importFile(e.target.files?.[0]);
const dz=$('drop');for(const name of ['dragenter','dragover'])dz.addEventListener(name,e=>{e.preventDefault();dz.classList.add('drag');});
for(const name of ['dragleave','drop'])dz.addEventListener(name,e=>{e.preventDefault();dz.classList.remove('drag');});
dz.addEventListener('drop',e=>importFile(e.dataTransfer?.files?.[0]));
export function init(){
 $('results').hidden=true;announce('Upload a Tropical manifest to begin.');
}
