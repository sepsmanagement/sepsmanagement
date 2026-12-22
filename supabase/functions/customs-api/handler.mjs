import {exchangeRate} from './exchange.mjs';
import {researchItem,carrierDocument} from './service.mjs';
import {identifyImages,visionStatus,readLimitedText,VISION_REQUEST_LIMIT} from './vision.mjs';
const origins=new Set(['https://sepsmanagement.com','https://www.sepsmanagement.com']),rates=new Map();
export function createHandler(authorize,fetcher=fetch,{visionConfig={}}={}){return async request=>{
 const origin=request.headers.get('origin')||'',headers={'Cache-Control':'no-store','Vary':'Origin','Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info',...(origins.has(origin)?{'Access-Control-Allow-Origin':origin}:{})};
 const respond=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{...headers,'Content-Type':'application/json'}});
 if(origin&&!origins.has(origin))return respond({error:'Origin is not allowed.'},403);
 if(request.method==='OPTIONS')return new Response(null,{status:204,headers});
 if(request.method!=='POST')return respond({error:'Use POST.'},405);
 const token=request.headers.get('authorization')?.match(/^Bearer (.+)$/i)?.[1];if(!token)return respond({error:'Sign in first.'},401);
 let identity;try{identity=await authorize(token);}catch{return respond({error:'Could not verify staff access. Sign in again.'},401);}
 if(!identity?.userId)return respond({error:'Session expired. Sign in again.'},401);
 if(!identity.active)return respond({error:'Active staff access is required.'},403);
 const now=Date.now(),recent=(rates.get(identity.userId)||[]).filter(t=>now-t<60000);if(recent.length>=30)return respond({error:'Please wait a minute before trying again.'},429);if(rates.size>1000)rates.clear();rates.set(identity.userId,[...recent,now]);
 const action=new URL(request.url).pathname.split('/').pop();
 try{
 if(action==='vision-status')return respond(visionStatus(visionConfig));
 const raw=await readLimitedText(request,action==='identify-images'?VISION_REQUEST_LIMIT:50000);
 if(action==='identify-images')return respond(await identifyImages(JSON.parse(raw),visionConfig,fetcher,{signal:request.signal}));
 if(action==='carrier-document'){const trusted=new Request('https://sepsmanagement.com/api/carrier-document',{method:'POST',headers:{'oai-authenticated-user-id':identity.userId,'origin':'https://sepsmanagement.com','content-type':'application/json'},body:raw}),result=await carrierDocument(trusted,fetcher),out=new Headers(result.headers);for(const [k,v] of Object.entries(headers))out.set(k,v);return new Response(result.body,{status:result.status,headers:out});}
 if(action==='exchange-rate')return respond(await exchangeRate(JSON.parse(raw),fetcher));
 if(action!=='research')return respond({error:'Not found.'},404);
 const body=JSON.parse(raw);if(!Array.isArray(body.items)||!body.items.length||body.items.length>100)return respond({error:'Provide 1–100 product descriptions.'},422);
 const items=body.items.map((r,index)=>{if(typeof r.description!=='string'||!r.description.trim())throw Error('Invalid product description.');return {index,description:r.description.slice(0,1000)};}),results=new Array(items.length);let next=0;async function worker(){while(next<items.length){const item=items[next++];results[item.index]={itemIndex:item.index,...await researchItem(item.description,fetcher)};}}await Promise.all(Array.from({length:Math.min(3,items.length)},worker));return respond({results});
 }catch(error){return respond({error:error.message||'Request failed.',...(error.configured===false?{configured:false,missing:error.missing}: {})},error.status||422);}
};}
