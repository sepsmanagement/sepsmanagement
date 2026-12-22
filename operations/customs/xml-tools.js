'use strict';
(function(root){
 const elements=node=>Array.from(node?.children||[]);
 const matches=(node,name,parent)=>node.localName===name&&node.namespaceURI===parent.namespaceURI;
 function child(parent,name,{optional=false}={}){
  const found=elements(parent).filter(node=>matches(node,name,parent));
  if(found.length>1)throw Error('The XML contains more than one '+name+' element.');
  if(!found.length&&!optional)throw Error('The XML is missing '+name+'.');
  return found[0]||null;
 }
 const at=(node,path)=>path.split('/').reduce((current,name)=>child(current,name),node);
 function documentCopy(source){
  let doc;
  if(typeof source==='string'){
   if(!source.trim())throw Error('Upload an IM7 XML file first.');
   if(/<!DOCTYPE|<!ENTITY/i.test(source))throw Error('XML document types and entities are not supported.');
   doc=new DOMParser().parseFromString(source,'application/xml');
  }else if(source?.nodeType===9)doc=source.cloneNode(true);
  else throw Error('Use an IM7 XML file or XML document.');
  if(doc.doctype||doc.getElementsByTagName('parsererror').length||doc.documentElement?.localName!=='ASYCUDA')throw Error('The file must be a well-formed ASYCUDA XML document.');
  return doc;
 }
 function leafText(node){
  if(elements(node).length)throw Error('A procedure code cannot contain nested XML elements.');
  return Array.from(node.childNodes).filter(n=>n.nodeType===3||n.nodeType===4);
 }
 // The replacement codes have the same length. Preserve comments, CDATA,
 // whitespace and processing instructions even inside a code element.
 function replaceCode(node,from,to){
  const nodes=leafText(node),value=nodes.map(n=>n.data).join('');
  if(value.trim()!==from)throw Error('The source must be IM7 with procedure 7100 on every item.');
  const start=value.length-value.trimStart().length,end=start+from.length;let offset=0;
  for(const text of nodes){const length=text.data.length,a=Math.max(start,offset),b=Math.min(end,offset+length);
   if(a<b)text.data=text.data.slice(0,a-offset)+to.slice(a-start,b-start)+text.data.slice(b-offset);
   offset+=length;
  }
 }
 function serialize(doc,source){
  const serializer=new XMLSerializer(),xml=serializer.serializeToString(doc).replace(/^<\?xml\s[^?]*\?>/i,''),original=typeof source==='string'?source:serializer.serializeToString(source),declaration=original.match(/^\uFEFF?(<\?xml\s[^?]*\?>)/i)?.[1];
  return declaration?declaration+'\n'+xml:typeof source==='string'?xml:'<?xml version="1.0" encoding="UTF-8"?>\n'+xml;
 }
 function convertIM7ToIM4(source){
  const doc=documentCopy(source),asycuda=doc.documentElement,sad=child(asycuda,'SAD'),type=at(sad,'Identification/Type'),declaration=child(type,'Type_of_declaration');
  if(declaration.textContent.trim()!=='IM')throw Error('The source must be an IM7 import declaration.');
  const general=child(type,'General_procedure_code'),items=elements(child(asycuda,'Items')).filter(node=>matches(node,'Item',node.parentNode));
  if(!items.length)throw Error('The IM7 XML must contain at least one item.');
  const procedures=items.map(item=>at(item,'Tariff/Extended_customs_procedure'));
  if(general.textContent.trim()!=='7'||procedures.some(node=>node.textContent.trim()!=='7100'))throw Error('The source must be IM7 with procedure 7100 on every item.');
  replaceCode(general,'7','4');procedures.forEach(node=>replaceCode(node,'7100','4071'));
  return {xml:serialize(doc,source),document:doc,itemCount:items.length,changes:[
   {path:'SAD/Identification/Type/General_procedure_code',from:'7',to:'4'},
   ...items.map((_,i)=>({path:'Items/Item['+(i+1)+']/Tariff/Extended_customs_procedure',from:'7100',to:'4071'}))
  ]};
 }
 function whole(value,{positive=false}={}){
  if(typeof value==='number')return Number.isSafeInteger(value)&&value>=(positive?1:0)?value:null;
  const text=String(value??'').trim();if(!/^\d+$/.test(text))return null;
  const n=Number(text);return Number.isSafeInteger(n)&&n>=(positive?1:0)?n:null;
 }
 function allocatePackages(total,rows,{allowUnknown=false}={}){
  if(!Array.isArray(rows))throw Error('Goods lines must be a list.');
  if(total===null||total===undefined||String(total).trim()==='')return {total:null,counts:rows.map(()=>null),source:'missing'};
  const count=whole(total,{positive:true});
  if(count===null){if(allowUnknown)return {total:null,counts:rows.map(()=>null),source:'invalid'};throw Error('Cargo pieces must be a positive whole number.');}
  if(!rows.length){if(allowUnknown)return {total:null,counts:[],source:'missing-goods'};throw Error('Add a goods line before assigning shipment packages.');}
  const explicit=rows.some(row=>row?.packageCount!==null&&row?.packageCount!==undefined&&String(row.packageCount).trim()!=='');
  if(explicit){
   const counts=rows.map(row=>whole(row?.packageCount));
   if(counts.some(n=>n===null))throw Error('Enter a non-negative package count for every goods line, including 0 for shared packages.');
   const sum=counts.reduce((a,b)=>a+b,0);if(!Number.isSafeInteger(sum)||sum!==count)throw Error('Item package counts must equal the carrier shipment package total.');
   return {total:count,counts,source:'explicit'};
  }
  return {total:count,counts:rows.map((_,i)=>i===0?count:0),source:'shared-shipment'};
 }
 function createChild(parent,name,before=null){
  const doc=parent.ownerDocument,prefix=parent.prefix?parent.prefix+':':'',node=doc.createElementNS(parent.namespaceURI,prefix+name);
  parent.insertBefore(node,before);return node;
 }
 const ensure=(parent,name,before=null)=>child(parent,name,{optional:true})||createChild(parent,name,before);
 function includedGoods(rows){if(!Array.isArray(rows))throw Error('Goods lines must be a list.');return rows.filter(row=>row?.include!==false);}
 function goodsPackageCounts(rows,{allowUnknown=false}={}){
  const included=includedGoods(rows),counts=included.map((row,index)=>{
   const value=row?.qty,text=typeof value==='string'?value.trim():value;
   const count=typeof text==='string'&&/^\d+(?:\.0+)?$/.test(text)?whole(Number(text),{positive:true}):whole(text,{positive:true});
   if(count===null&&!allowUnknown)throw Error('Line '+(index+1)+': quantity must be a positive whole number for package totals.');
   return count;
  });
  const unknown=counts.some(count=>count===null),sum=counts.reduce((total,count)=>total+(count??0),0);
  if(!Number.isSafeInteger(sum))throw Error('The goods-line package total exceeds supported whole-number precision.');
  return {total:unknown?null:sum,counts,source:unknown?'unresolved-goods-quantities':'goods-quantities'};
 }
 function writePackageCounts(doc,rows,allocation,options={}){
  if(doc?.nodeType!==9||doc.documentElement?.localName!=='ASYCUDA')throw Error('Use an ASYCUDA XML document for package counts.');
  if(options.kind&&(options.kind.verified!==true||!options.kind.code||!options.kind.name))throw Error('A verified carrier package kind is required.');
  const asycuda=doc.documentElement,sad=child(asycuda,'SAD'),items=elements(child(asycuda,'Items')).filter(node=>matches(node,'Item',node.parentNode));
  if(!Array.isArray(rows)||items.length!==rows.length)throw Error('Package allocation must match every generated goods line.');
  const properties=child(sad,'Properties');
  let nbers=child(properties,'Nbers',{optional:true});const numbers=child(properties,'Numbers',{optional:true});
  if(nbers&&numbers)throw Error('The XML contains two conflicting package totals sections.');
  if(!nbers&&numbers){nbers=createChild(properties,'Nbers',numbers);for(const attr of Array.from(numbers.attributes))nbers.setAttributeNS(attr.namespaceURI,attr.name,attr.value);while(numbers.firstChild)nbers.appendChild(numbers.firstChild);numbers.remove();}
  if(!nbers)nbers=createChild(properties,'Nbers',child(properties,'Selected_page',{optional:true}));
  const packageTotal=ensure(nbers,'Total_number_of_packages'),itemTotal=ensure(nbers,'Total_number_of_items',packageTotal);
  itemTotal.textContent=String(items.length);packageTotal.textContent=allocation.total===null?'':String(allocation.total);
  const identification=child(sad,'Identification');
  for(const legacy of elements(identification).filter(node=>matches(node,'Total_number_of_packages',identification)))legacy.remove();
  items.forEach((item,i)=>{const packages=child(item,'Packages'),value=ensure(packages,'Number_of_packages');value.textContent=allocation.counts[i]===null?'':String(allocation.counts[i]);
   if(options.kind){ensure(packages,'Kind_of_packages_code').textContent=String(options.kind.code);ensure(packages,'Kind_of_packages_name').textContent=String(options.kind.name);}
  });
  return allocation;
 }
 function applyPackageCounts(doc,total,rows,options={}){
  return writePackageCounts(doc,rows,allocatePackages(total,rows,options),options);
 }
 function applyGoodsPackageCounts(doc,rows,options={}){
  return writePackageCounts(doc,includedGoods(rows),goodsPackageCounts(rows,options),options);
 }
 root.SepsCustomsXML={convertIM7ToIM4,allocatePackages,applyPackageCounts,goodsPackageCounts,applyGoodsPackageCounts};
})(typeof globalThis!=='undefined'?globalThis:window);
