/* Image evidence is bound to an invoice row before any model request. */
(function(root){
 'use strict';
 const MAX_BYTES=1024*1024,allowedKinds=new Set(['invoice-page','product-crop']);let serial=0;
 const text=value=>String(value??'').normalize('NFKC').replace(/([a-z])([A-Z])/g,'$1 $2').replace(/\s+/g,' ').trim();
 const normalized=value=>text(value).toLocaleLowerCase('en-US').replace(/[^\p{L}\p{N}]+/gu,' ').replace(/\s+/g,' ').trim();
 const identifier=value=>typeof value==='string'&&/^[A-Za-z0-9_.:-]{1,180}$/.test(value);
 function imageInfo(value){
  if(!value||typeof value!=='object'||!identifier(value.imageId)||!allowedKinds.has(value.kind))return null;
  const dataUrl=String(value.dataUrl??''),match=dataUrl.match(/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/);
  if(!match||match[2].length%4||Math.floor(match[2].length*3/4)-(match[2].endsWith('==')?2:match[2].endsWith('=')?1:0)>MAX_BYTES)return null;
  return {imageId:value.imageId,kind:value.kind,dataUrl,context:text(value.context),page:value.page,width:value.width,height:value.height};
 }
 function imageMetadata(image){return {imageId:image.imageId,kind:image.kind,page:image.page,width:image.width,height:image.height};}
 function auditImageMetadata(pageOrImages){
  const images=Array.isArray(pageOrImages)?pageOrImages:Array.isArray(pageOrImages?.visuals)?pageOrImages.visuals:[];
  return images.filter(image=>image&&identifier(image.imageId)).map(imageMetadata);
 }
 function references(row,docs){
  const refs=new Set([row.sourceDocument,row.sourceName,row.sourceId,...(Array.isArray(row.sourceDocuments)?row.sourceDocuments:[])].filter(Boolean).map(String));
  const evidence=String(row.evidence??'');
  return docs.filter(doc=>doc&&typeof doc==='object'&&(refs.has(String(doc.hash))||refs.has(doc.name)||refs.has(doc.originalName)||[doc.name,doc.originalName].filter(Boolean).some(name=>evidence.startsWith(name+' ·')||evidence.includes('\n'+name+' ·'))));
 }
 function anchors(row){
  const description=normalized(row.description),sku=normalized(row.sku||row.productId||'');
  return {description:description.length>=6?description:'',sku:sku.length>=3&&(/[\p{L}]/u.test(sku)||sku.replace(/\s/g,'').length>=6)?sku:''};
 }
 function anchorMatch(context,row){
  const body=' '+normalized(context)+' ',a=anchors(row);
  return !!(a.description&&body.includes(' '+a.description+' ')||a.sku&&body.includes(' '+a.sku+' '));
 }
 function sourceProof(row,docs,allRows){
  const candidates=references(row,docs);if(candidates.length!==1)return null;const doc=candidates[0],pageMatches=[];
  for(const page of Array.isArray(doc.pages)?doc.pages:[]){
   if(!page||typeof page!=='object')continue;const visuals=(Array.isArray(page.visuals)?page.visuals:[]).map(imageInfo).filter(Boolean);if(!visuals.length)continue;
   const cropMatches=visuals.filter(image=>image.kind==='product-crop'&&anchorMatch(image.context||page.text,row));
   const fullMatches=visuals.filter(image=>image.kind==='invoice-page'&&anchorMatch(image.context||page.text,row));
   const matching=[...cropMatches,...fullMatches];if(matching.length)pageMatches.push({page,images:matching});
  }
  if(pageMatches.length===1)return {doc,...pageMatches[0],association:'Exact invoice wording or SKU matches one source page'};
  if(pageMatches.length>1)return null;
  const pages=(Array.isArray(doc.pages)?doc.pages:[]).filter(page=>page&&Array.isArray(page.visuals)&&page.visuals.some(image=>imageInfo(image)));
  const rowCount=allRows.filter(other=>{if(!other||other.include===false)return false;const refs=references(other,docs);return !refs.length||refs.includes(doc);}).length;
  if((doc.pages||[]).length===1&&pages.length===1&&rowCount===1){const full=pages[0].visuals.map(imageInfo).filter(image=>image&&image.kind==='invoice-page');if(full.length)return {doc,page:pages[0],images:full,association:'The source has one page and one included goods line'};}
  return null;
 }
 function plan(rows,docs,{force=false}={}){
  const items=[],bindings=new Map(),skipped=[];if(!Array.isArray(rows)||!Array.isArray(docs))return {items,bindings,skipped:[{reason:'Goods and source documents must be lists.'}]};
  rows.forEach((row,index)=>{
   const rowId=identifier(row?._visualRowId)?row._visualRowId:'row-'+index;
   if(!row||row.include===false)return;
   if(!force&&row.shortDescriptionEdited){skipped.push({row,rowId,reason:'The operator has edited this item name.'});return;}
   if(!force&&row.visualIdentification?.status==='identified'){skipped.push({row,rowId,reason:'A visual identification is already available for commodity research.'});return;}
   if(!force&&text(row.marks)&&/^\d{2}999900$/.test(row.hs||'')){skipped.push({row,rowId,reason:'The item already has a name and commodity code.'});return;}
   let proof,images=(Array.isArray(row.visualImages)?row.visualImages:[]).map(imageInfo).filter(Boolean),sourceId,association;
   if(images.length){sourceId=identifier(row._visualSourceId)?row._visualSourceId:'attached:'+rowId;association='The operator attached these images to this goods line';}
   else{
    proof=sourceProof(row,docs,rows);
    if(!proof&&Array.isArray(row.sourceLines)){
     const title=normalized(row.description),contributors=row.sourceLines.filter(line=>line&&normalized(line.description)===title);
     for(const contributor of contributors){const found=sourceProof(contributor,docs,rows);if(found){proof=found;break;}}
    }
    if(!proof){skipped.push({row,rowId,reason:'No unambiguous product image could be associated with this invoice line.'});return;}
    sourceId=String(proof.doc.hash||'');if(!identifier(sourceId)){skipped.push({row,rowId,reason:'The source document identifier is missing.'});return;}
    images=proof.images;association=proof.association;
   }
   images=images.slice(0,2);const unique=new Set(images.map(image=>image.imageId));if(unique.size!==images.length){skipped.push({row,rowId,reason:'The image evidence contains duplicate identifiers.'});return;}
   if(bindings.has(rowId)){skipped.push({row,rowId,reason:'Two goods lines have the same image request identifier.'});return;}
   const item={rowId,sourceId,description:text(row.description||row.marks),images:images.map(({imageId,dataUrl,kind})=>({imageId,dataUrl,kind}))};
   items.push(item);bindings.set(rowId,{row,rowId,sourceId,images,source:proof?.doc.name||'Attached product photo',page:proof?.page.page,association,force,originalDescription:String(row.description??''),originalMarks:String(row.marks??''),originalShortDescriptionEdited:row.shortDescriptionEdited===true});
  });return {items,bindings,skipped};
 }
 const financial=/amount|price|quantity|\bqty\b|total|currency|gross|\bnet\b|weight|origin|\bhs\b|hsCode|commodityCode/i;
 const resultKeys=new Set(['rowId','sourceId','status','shortName','description','confidence','uncertainties','imageIds','evidence','associationEvidence']);
 function applyResult(row,result,binding){
  const reject=reason=>({applied:false,reason});
  if(!row||!binding||binding.row!==row||!result||typeof result!=='object')return reject('The image result is not bound to this goods line.');
  if(result.rowId!==binding.rowId||result.sourceId!==binding.sourceId)return reject('The image result refers to another invoice line or source.');
  if(String(row.description??'')!==binding.originalDescription)return reject('The invoice wording changed while the image was being read.');
  if(String(row.marks??'')!==binding.originalMarks||(row.shortDescriptionEdited===true)!==binding.originalShortDescriptionEdited)return reject('The item name was edited while the image was being read.');
  if(row.include===false||row.shortDescriptionEdited&&!binding.force)return reject('This line was excluded or edited during the image read.');
  if(Object.keys(result).some(key=>financial.test(key)||!resultKeys.has(key)))return reject('Image identification must not supply financial, quantity, tariff or unexpected fields.');
  if(result.status!=='identified'||!Number.isFinite(result.confidence)||result.confidence<.8||result.confidence>1)return reject('The image did not establish a confident product identity.');
  if(!Array.isArray(result.uncertainties)||result.uncertainties.length)return reject('The image identification still has unresolved uncertainties.');
  const shortName=text(result.shortName),description=text(result.description);
  if(!shortName||shortName.split(' ').length>3||shortName.length>120||description.length<3||description.length>1000||!/\p{L}/u.test(shortName))return reject('The image reader did not return a factual short item name and description.');
  const allowed=new Set(binding.images.map(image=>image.imageId));
  if(!Array.isArray(result.imageIds)||!result.imageIds.length||new Set(result.imageIds).size!==result.imageIds.length||result.imageIds.some(id=>!allowed.has(id)))return reject('The image result lacks matching source-image evidence.');
  row.visualIdentification={status:'identified',shortName,description,confidence:result.confidence,uncertainties:[],imageIds:[...result.imageIds],sourceId:binding.sourceId,rowId:binding.rowId,source:binding.source,page:binding.page,association:binding.association,associationEvidence:typeof result.associationEvidence==='string'?result.associationEvidence:binding.association,originalDescription:binding.originalDescription,evidence:'Vision-derived identification; verify against source'};
  row.visionDescription=description;row.marks=row.goodsDescription=shortName;
  return {applied:true,reason:'The associated product image supplied the item identity.'};
 }
 const bytesOf=dataUrl=>{const encoded=dataUrl.slice(dataUrl.indexOf(',')+1);return Math.floor(encoded.length*3/4)-(encoded.endsWith('==')?2:encoded.endsWith('=')?1:0);};
 function canvas(width,height){if(root.document?.createElement){const result=root.document.createElement('canvas');result.width=width;result.height=height;return result;}if(typeof root.OffscreenCanvas==='function')return new root.OffscreenCanvas(width,height);throw Error('This browser cannot prepare image evidence.');}
 async function toDataUrl(surface,quality){
  if(typeof surface.toDataURL==='function')return surface.toDataURL('image/jpeg',quality);
  const blob=await surface.convertToBlob({type:'image/jpeg',quality}),bytes=new Uint8Array(await blob.arrayBuffer());let binary='';for(let start=0;start<bytes.length;start+=32768)binary+=String.fromCharCode(...bytes.subarray(start,start+32768));return 'data:image/jpeg;base64,'+root.btoa(binary);
 }
 async function captureCanvas(source,meta={}){
  const width=Number(source?.naturalWidth||source?.width),height=Number(source?.naturalHeight||source?.height),kind=meta.kind||'invoice-page';
  if(!allowedKinds.has(kind)||!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0)throw Error('The source image has no readable pixels.');
  const limit=kind==='product-crop'?1024:1600,scale=Math.min(1,limit/Math.max(width,height));let target=canvas(Math.max(1,Math.round(width*scale)),Math.max(1,Math.round(height*scale))),dataUrl;
  try{
   for(let attempt=0;attempt<3;attempt++){
    const context=target.getContext('2d');if(!context)throw Error('The browser could not prepare the product image.');context.fillStyle='#fff';context.fillRect(0,0,target.width,target.height);context.drawImage(source,0,0,width,height,0,0,target.width,target.height);
    dataUrl=await toDataUrl(target,attempt===0?.82:.65);if(bytesOf(dataUrl)<=MAX_BYTES)break;
    const previous=target;target=canvas(Math.max(1,Math.round(previous.width*.72)),Math.max(1,Math.round(previous.height*.72)));previous.width=previous.height=0;
   }
   if(!dataUrl?.startsWith('data:image/jpeg;base64,')||bytesOf(dataUrl)>MAX_BYTES)throw Error('The product image is too large to send safely.');
   return {imageId:identifier(meta.imageId)?meta.imageId:'visual-'+(++serial),kind,dataUrl,context:text(meta.context),page:meta.page,width:target.width,height:target.height};
  }finally{target.width=target.height=0;}
 }
 async function captureBlob(blob,meta={}){
  if(!blob||typeof blob.arrayBuffer!=='function'||!/^image\/(?:jpeg|png|webp)$/i.test(blob.type)||blob.size>25*1024*1024)throw Error('Use a JPG, PNG or WEBP image up to 25 MB.');
  if(typeof root.createImageBitmap==='function'){const bitmap=await root.createImageBitmap(blob);try{return await captureCanvas(bitmap,{kind:'product-crop',...meta});}finally{bitmap.close();}}
  if(typeof root.Image!=='function'||!root.URL?.createObjectURL)throw Error('This browser cannot read that product image.');
  const url=root.URL.createObjectURL(blob);try{const image=new root.Image();await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=()=>reject(Error('The product image could not be decoded.'));image.src=url;});return await captureCanvas(image,{kind:'product-crop',...meta});}finally{root.URL.revokeObjectURL(url);}
 }
 root.SepsVisualProducts={captureCanvas,captureBlob,plan,applyResult,auditImageMetadata};
})(typeof globalThis!=='undefined'?globalThis:window);
