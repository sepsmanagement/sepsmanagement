const esc = s=>String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;');
function cleanDate(date) {
 const match=String(date).trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/);
 if(!match)throw Error('Use departure date MM/DD/YY (for example 12/14/26).');
 const [_,m,d,y]=match, year=y.length===2?2000+Number(y):Number(y);
 const parsed=new Date(Date.UTC(year,Number(m)-1,Number(d)));
 if(parsed.getUTCFullYear()!==year||parsed.getUTCMonth()+1!==Number(m)||parsed.getUTCDate()!==Number(d))throw Error('Invalid departure date.');
 return m.padStart(2,'0')+'/'+d.padStart(2,'0')+'/'+String(year).slice(-2);
}
export function makeWaybill(row,{voyage,date,lineNumber}){
 const v=String(voyage).replace(/^TE/i,'').trim();
 if(!/^\d{4}$/.test(v))throw Error('Voyage must be four digits (e.g. 1814).');
 if(!/^TSCW\s*\d{7,12}$/i.test(row.reference||''))throw Error('B/L reference missing: '+(row.reference||'?'));
 if(!row.shipper||!row.consignee||!row.container||!Number.isInteger(Number(row.packages))||Number(row.packages)<=0||!Number.isFinite(Number(row.weightLb))||!Number.isFinite(Number(row.volumeCf)))throw Error('Complete shipper, consignee, container, packages, weight and volume for '+row.reference+'.');
 const c=row.container.toUpperCase().trim();
 if(!/^[A-Z]{4}\d{7}$/.test(c))throw Error('Container reference invalid on '+row.reference);
 const type=row.containerType||'20RG';
 const load=row.loadStatus||'LCL';
 const qty=Number(row.packages);
 const description=String(row.description||'GOODS AS PER TROPICAL MANIFEST').trim();
 const volume=(Number(row.volumeCf)*.028316846592).toFixed(4);
 const weight=Number(row.weightLb).toFixed(1);
 const containerCode=row.reference.trim().replace(/\s+/g,' ');
 const mark=row.shippingMarks||'';
 const seal=String(row.seal||'').trim();
 const number=Number(lineNumber);
 const id=String(number);
 if(!Number.isInteger(number)||number<1)throw Error('Line number must be positive.');
 const tag=(name,value)=>'<'+name+'>'+esc(value)+'</'+name+'>';
 const blank=name=>'<'+name+'><null/></'+name+'>';
 const choice=(code,label)=>'<Code>'+esc(code)+'</Code><Name>'+esc(label)+'</Name>';
 return '<?xml version="1.0" encoding="UTF-8" standalone="no"?>\r\n'+[
 '<AsycudaWorld_Manifest>',
 '<Identification_segment>',
 tag('Voyage_number',v),tag('Date_of_departure',cleanDate(date)),tag('Bol_reference',containerCode),
 '<Customs_office_segment>'+choice('ST01','Gallows Bay')+'</Customs_office_segment>','</Identification_segment>',
 '<Bol_specific_segment>',tag('Line_number',id),'<Sub_line_number/>',tag('Status','MST'),
 '<Previous_document_reference>'+blank('null')+'</Previous_document_reference>',tag('Bol_Nature','23'),
 '<Unique_carrier_reference>'+blank('null')+'</Unique_carrier_reference>',
 tag('Total_number_of_containers','1'),tag('Total_gross_mass_manifested',weight),tag('Volume_in_cubic_meters',volume),tag('Number_of_sub_bols','0'),
 '<Bol_type_segment>'+choice('002','Vrachtbrief (master bill of lading)')+'</Bol_type_segment>',
 '<Exporter_segment>'+blank('Code')+tag('Name',row.shipper)+'<Address><null/></Address></Exporter_segment>',
 '<Consignee_segment>'+blank('Code')+tag('Name',row.consignee)+'<Address><null/></Address></Consignee_segment>',
 '<Notify_segment>'+blank('Code')+blank('Name')+blank('Address')+'</Notify_segment>',
 '<Place_of_loading_segment>'+choice('VISTT','CHARLOTTE AMELIE, ST THOMAS')+'</Place_of_loading_segment>',
 '<Place_of_unloading_segment>'+choice('BQGAL','GALLOWS BAY')+'</Place_of_unloading_segment>',
 '<Packages_segment>'+tag('Package_type_code','LSGS')+tag('Package_type_name','Los gestort')+tag('Number_of_packages',qty)+'</Packages_segment>',
 '<Shipping_segment>'+tag('Shipping_marks',mark)+'</Shipping_segment>',
 '<Goods_segment>'+tag('Goods_description',description)+'</Goods_segment>',
 '<Freight_segment><Value/><Currency><null/></Currency><Indicator_segment>'+blank('Code')+blank('Name')+'</Indicator_segment></Freight_segment>',
 '<Customs_segment><Value/><Currency><null/></Currency></Customs_segment>',
 '<Transport_segment><Value/><Currency><null/></Currency></Transport_segment>',
 '<Insurance_segment><Value/><Currency><null/></Currency></Insurance_segment>',
 '<Seals_segment>'+tag('Number_of_seals',seal?seal.split(',').filter(Boolean).length:'')+'<Marks_of_seals>'+(seal?esc(seal):'<null/>')+'</Marks_of_seals>'+blank('Sealing_party_code')+blank('Sealing_party_name')+'</Seals_segment>',
 '<Information_segment><Information_part_a><null/></Information_part_a></Information_segment>',
 '<Operations_segment><Packages_remaining/><Gross_mass_remaining/><Location_segment>'+blank('Code')+blank('Name')+blank('Information')+'</Location_segment>',
 '<Onward_transport_segment><Transit_segment>'+blank('Customs_office_code')+blank('Customs_office_name')+blank('Document_reference')+'</Transit_segment><Transhipment_segment>'+blank('Transipment_location_code')+blank('Transhipment_location_name')+blank('Document_reference')+'</Transhipment_segment><Onward_carrier_segment>'+blank('Code')+blank('Name')+'</Onward_carrier_segment></Onward_transport_segment></Operations_segment>',
 '</Bol_specific_segment>',
 '<Containers>'+tag('IDT',c)+'<Container_Data>'+tag('Number',qty)+tag('Type',type)+tag('Identification',c)+tag('Full',load)+'<Empty_weight/><Goods_weight/></Container_Data></Containers>',
 '</AsycudaWorld_Manifest>'
 ].join('\r\n')+'\r\n';
}
export const filename = row => (String(row.consignee||'CUSTOMER').replace(/[^a-z0-9_-]+/ig,'_').replace(/^_+|_+$/g,'').slice(0,70)+'_TE'+String(row.voyage||'')+'_'+String(row.reference||'').replace(/\s+/g,'')+'.xml');
export function csvIndex(rows){
 const cells=[['B/L','Consignee','Shipper','Packages','Gross lb','Volume CF','Container','Type','E/F','Seal','Source pages']];
 for(const r of rows)cells.push([r.reference,r.consignee,r.shipper,r.packages,r.weightLb,r.volumeCf,r.container,r.containerType,r.loadStatus,r.seal,(r.sourcePages||[]).join('/')]);
 return cells.map(row=>row.map(x=>'"'+String(x??'').replace(/"/g,'""')+'"').join(',')).join('\r\n')+'\r\n';
}
// Minimal ZIP32 writer, stored (uncompressed) entries, no external services or dependencies.
const crcTable=Array.from({length:256},(_,n)=>{let c=n;for(let j=0;j<8;j++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0;});
function crc32(bytes){let c=0xffffffff;for(const b of bytes)c=crcTable[(c^b)&255]^(c>>>8);return(c^0xffffffff)>>>0;}
const u16=(dv,at,x)=>dv.setUint16(at,x,true),u32=(dv,at,x)=>dv.setUint32(at,x,true);
export function makeZip(files){
 if(!files.length||files.length>65000)throw Error('Invalid ZIP entry count.');
 const encoder=new TextEncoder(),chunks=[],directory=[];let offset=0;
 for(const {name,content} of files){
  const path=encoder.encode(name),bytes=encoder.encode(content);
  if(path.length>65535)throw Error('Filename is too long.');
  const crc=crc32(bytes),local=new Uint8Array(30+path.length),h=new DataView(local.buffer);
  u32(h,0,0x04034b50);u16(h,4,20);u16(h,6,0x0800);u16(h,8,0);u32(h,14,crc);u32(h,18,bytes.length);u32(h,22,bytes.length);u16(h,26,path.length);local.set(path,30);
  chunks.push(local,bytes);
  const cd=new Uint8Array(46+path.length),d=new DataView(cd.buffer);
  u32(d,0,0x02014b50);u16(d,4,20);u16(d,6,20);u16(d,8,0x0800);u32(d,16,crc);u32(d,20,bytes.length);u32(d,24,bytes.length);u16(d,28,path.length);u32(d,42,offset);cd.set(path,46);
  directory.push(cd);offset+=local.length+bytes.length;
 }
 const start=offset;for(const cd of directory){chunks.push(cd);offset+=cd.length;}
 const end=new Uint8Array(22),e=new DataView(end.buffer);
 u32(e,0,0x06054b50);u16(e,8,files.length);u16(e,10,files.length);u32(e,12,offset-start);u32(e,16,start);chunks.push(end);offset+=22;
 const out=new Uint8Array(offset);let at=0;for(const c of chunks){out.set(c,at);at+=c.length;}return out;
}
