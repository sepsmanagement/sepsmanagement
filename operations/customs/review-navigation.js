'use strict';
(function(root){
 function destination(message,{rows=[],selected=[],docs=[]}={}){
  const text=String(message||''),match=text.match(/^Line (\d+):\s*/i);
  if(match){const row=selected[Number(match[1])-1],index=rows.indexOf(row);let field='marks';if(/purchased item description|original.*wording/i.test(text))field='description';else if(/quantity/i.test(text))field='qty';else if(/USD line amount/i.test(text))field='amount';else if(/chapter|commodity|HS code|classification/i.test(text))field='hs';else if(/2-letter|country of origin/i.test(text))field='origin';else if(/net weight/i.test(text))field='net';else if(/source evidence|operator decision/i.test(text))field='evidence';return index>=0?{row:index,field}:{field:'rows'};}
  const doc=[...docs].sort((a,b)=>b.name.length-a.name.length).find(d=>text.includes(d.name));if(doc)return {document:doc.hash};
  for(const [pattern,field]of [
   [/extraction|Reading the current upload/i,'progress'],[/registered IM7|registered source|source XML|current IM7|upload its XML/i,'source-xml'],[/Customer name/i,'customer'],[/declarant reference/i,'reference'],[/Current manifest/i,'manifest'],[/Choose Gallows Bay|Airport\.$/i,'clearance-point'],[/entry-office|Office of entry/i,'entry-office'],[/goods-location|Location of goods/i,'goods-location'],[/requires office|Office code/i,'office'],[/Voyage \/ flight/i,'voyage'],[/Carrier B\/L|Conflicting B\/L bl|AWB|cargo receipt is required/i,'bl'],[/line values|goods total|invoice total/i,'invoice-total'],[/freight/i,'freight'],[/insurance/i,'insurance'],[/other in USD/i,'other'],[/gross|shipment weight/i,'gross'],[/Cargo pieces/i,'cartons'],[/transport mode/i,'mode-code'],[/at least one goods line|No invoice goods/i,'rows'],[/document type|readable text|upload|source evidence/i,'documents'],[/XML|download/i,'xml-preview']])if(pattern.test(text))return {field};
  return {field:'rows'};
 }
 root.SepsCustomsReview={destination};
})(typeof globalThis!=='undefined'?globalThis:window);
