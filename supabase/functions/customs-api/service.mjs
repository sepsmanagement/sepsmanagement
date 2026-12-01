/* Public USITC research supports chapter selection only. Local code suffix is owner's 999900 rule. */
const official='https://hts.usitc.gov/reststop/search?keyword=';
const rules=[
 {test:/storage chest|wooden toy box/i,heading:'9403',chapter:'94',label:'Wooden storage furniture'},
 {test:/comforter set|bedspread.*quilt/i,heading:'9404',chapter:'94',label:'Bedding, quilts and comforters'},
 {test:/area rugs?|washable.*rugs?/i,heading:'5705',chapter:'57',label:'Textile floor coverings; chapter level'},
 {test:/watch batter|SR721SW/i,heading:'8506',chapter:'85',label:'Primary watch button cells'},
 {test:/SENSARTE.*14\s*(?:Pcs|Piece|Pc)/i,heading:'7615',chapter:'76',label:'SENSARTE 14-piece die-cast aluminium cookware; manufacturer material specification checked',productSource:'https://www.sensarte.com/products/sensarte-duramaxpots-and-pans-set-non-stick-non-toxic-healthy-induction-cookware-sets-14-pcs-non-stick-kitchen-cooking-set-with-frying-pans-set-saucepan-pfoa-pfos-free-black'},
 {test:/(?:alumin(?:um|ium)).*(?:cookware|pots|pans)|(?:cookware|pots|pans).*alumin(?:um|ium)/i,heading:'7615',chapter:'76',label:'Aluminium kitchenware'},
 {test:/brake (?:master cylinder|booster)|vacuum (?:power )?brake booster/i,heading:'8708',chapter:'87',label:'Motor vehicle brake parts'},
 {test:/curtains?\b/i,heading:'6303',chapter:'63',label:'Curtains and textile furnishings'},
 {test:/sheet set|bed sheets?|bed linen/i,heading:'6302',chapter:'63',label:'Bed linen'},
 {test:/polyester.*rugs?|rugs?.*polyester/i,heading:'5703',chapter:'57',label:'Textile floor coverings; chapter only'},
 {test:/(?:EPDM|rubber).*hose|hose.*(?:EPDM|rubber)/i,heading:'4009',chapter:'40',label:'Vulcanized rubber hoses'},
 {test:/candle lighter|plasma arc.*lighter/i,heading:'9613',chapter:'96',label:'Lighters, mechanical or electrical'},
 {test:/Christmas.*(?:tree skirt|tree topper)|(?:tree skirt|tree topper).*Christmas/i,heading:'9505',chapter:'95',label:'Christmas festive articles; verify decorative rather than general lighting function'},
 {test:/\brefrigerator\b|\bfridge\b/i,heading:'8418',chapter:'84',label:'Refrigerators and refrigerating equipment'},
 {test:/\bvacuum\s+cleaner/i,heading:'8508',chapter:'85',label:'Vacuum cleaners'},
 {test:/\bcompression\s+(?:socks?|stockings?|hosiery)/i,heading:'6115',chapter:'61',label:'Compression hosiery'},
 {test:/\b(?:thermal|receipt)\s+paper|paper\s+rolls?/i,heading:'4811',chapter:'48',label:'Paper and paperboard in rolls'},
 {test:/\b(?:electric|rechargeable|battery[- ]powered)\b.*\bfan\b|\bhandheld\s+fan\b/i,heading:'8414',chapter:'84',label:'Powered fans'},
 {test:/\bcarbureto?r\b/i,heading:'8409',chapter:'84',label:'Parts for internal combustion engines'},
 {test:/\b(?:plastic|polypropylene|polystyrene)\b.*\b(?:cups?|spoons?|cutlery|plates?)\b/i,heading:'3924',chapter:'39',label:'Plastic household articles'},
 {test:/\b(?:steel|metal|stainless)\b.*\b(?:spoons?|forks?|cutlery)\b/i,heading:'8215',chapter:'82',label:'Metal tableware'},
 {test:/\b(?:diapers?|nappies)\b/i,heading:'9619',chapter:'96',label:'Diapers and similar articles'},
 {test:/\b(?:shoes?|sneakers?|boots?|sandals?)\b/i,heading:'6403',chapter:'64',label:'Footwear — chapter level only'},
 {test:/\b(?:printed|paperback|hardcover|text)\s*books?\b/i,heading:'4901',chapter:'49',label:'Printed books'},
 {test:/\b(?:knitted?|cotton)\b.*\bt[- ]?shirts?\b|\bt[- ]?shirts?\b/i,heading:'6109',chapter:'61',label:'T-shirts'},
 {test:/\b(?:self[- ]adhesive|adhesive)\b.*\bplastic\b.*\btape\b|\bplastic\b.*\badhesive\b.*\btape\b/i,heading:'3919',chapter:'39',label:'Self-adhesive plastic tape'}
];
function strip(text){return String(text||'').replace(/<[^>]*>/g,' ').replace(/&[^;]+;/g,' ').replace(/\s+/g,' ').trim();}
export async function researchItem(description,fetcher=fetch){const text=String(description||'').slice(0,400).trim();if(!text)return {description:text,chapter:null,issues:['Missing item description.'],sources:[]};const rule=rules.find(r=>r.test.test(text));const query=rule?rule.heading:'"'+text.replace(/["<>]/g,'').split(/\s+/).slice(0,7).join(' ')+'"';let data;try{const response=await fetcher(official+encodeURIComponent(query),{headers:{Accept:'application/json'},signal:AbortSignal.timeout(20000)});if(!response.ok)throw Error('Official tariff source returned '+response.status);data=await response.json();if(!Array.isArray(data))throw Error('Unexpected tariff search response.');}catch(error){return {description:text,chapter:null,issues:['Tariff research unavailable: '+error.message],sources:[]};}const rows=data.map(r=>({code:String(r.htsno||'').replace(/\D/g,''),description:strip(r.description)})).filter(r=>r.code.length>=4&&r.description);const source='https://hts.usitc.gov/search?query='+encodeURIComponent(query);if(rule){const supporting=rows.find(r=>r.code===rule.heading||r.code===rule.heading+'00');if(!supporting)return {description:text,chapter:null,issues:['The official source did not confirm the expected heading; classification withheld.'],sources:[source]};return {description:text,chapter:rule.chapter,localCode:rule.chapter+'999900',precision:'00',reason:rule.label+'; official heading '+rule.heading+' checked. This supports the chapter, not a final customs ruling.',sources:[source,...(rule.productSource?[rule.productSource]:[])],officialDescription:supporting.description,researchedAt:new Date().toISOString(),status:'researched-chapter'};}
const eligible=rows.filter(r=>!/other than|excluding|except/i.test(r.description));const chapters=[...new Set(eligible.map(r=>r.code.slice(0,2)))];if(eligible.length&&chapters.length===1)return {description:text,chapter:chapters[0],localCode:chapters[0]+'999900',precision:'00',reason:'Exact-description tariff results fall in one chapter. Verify product material/function if the description is incomplete.',sources:[source],officialDescription:eligible[0].description,researchedAt:new Date().toISOString(),status:'researched-chapter'};
return {description:text,chapter:null,issues:[rows.length?'Multiple tariff chapters fit this description. Product material or intended use is needed.':'No exact official tariff match. A fuller product description is needed.'],sources:[source],status:'needs-review'};}
const calls=new Map();
function json(value,status=200){return new Response(JSON.stringify(value),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});}
const publicSiteOrigin='https://sepsmanagement.com';
function trustedPageRequest(request){
 const origin=request.headers.get('origin');
 if(origin&&origin!=='null')return origin===publicSiteOrigin||origin===new URL(request.url).origin;
 // Some privacy/sandbox policies omit Origin. Accept only browser-confirmed same-origin requests.
 return request.headers.get('sec-fetch-site')==='same-origin';
}
export async function carrierDocument(request,fetcher=fetch){
 if(!['POST','GET'].includes(request.method))return json({error:'GET or POST required'},405);
 if(!request.headers.get('oai-authenticated-user-id'))return json({error:'Sign in to read linked invoices.'},401);
 if(request.method==='POST'&&!trustedPageRequest(request))return json({error:'Invalid request origin'},403);
 try{const download=request.method==='GET',params=new URL(request.url).searchParams,raw=download?'':await request.text();if(raw.length>2000)throw Error('Invalid document link.');const target=new URL(download?params.get('url'):JSON.parse(raw).url);const filename=(params.get('filename')||'invoice.pdf').replace(/[^A-Za-z0-9_.-]/g,'_').slice(0,140).replace(/(?:\.pdf)?$/i,'.pdf');
 if(target.protocol!=='https:'||target.hostname!=='tlinkprod.s3.amazonaws.com'||target.port||target.username||target.password||target.search||target.hash||!/^\/eServices\/[A-Za-z0-9_.-]+\.pdf$/i.test(target.pathname))throw Error('Upload the PDF directly. This embedded document host is not supported.');
 const response=await fetcher(target.href,{redirect:'manual',signal:AbortSignal.timeout(30000)});if(response.status>=300&&response.status<400)throw Error('The carrier PDF link redirects. Upload the PDF directly.');if(!response.ok)throw Error('The linked carrier PDF is unavailable ('+response.status+'). Upload the PDF directly.');
 const limit=25*1024*1024;if(Number(response.headers.get('content-length'))>limit)throw Error('Linked PDF exceeds 25 MB.');
 const reader=response.body.getReader(),chunks=[];let size=0;try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>limit)throw Error('Linked PDF exceeds 25 MB.');chunks.push(value);}}finally{await reader.cancel();}
 const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}if(new TextDecoder().decode(bytes.slice(0,5))!=='%PDF-')throw Error('The carrier link did not return a PDF.');return new Response(bytes,{headers:{'Content-Type':'application/pdf','Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...(download?{'Content-Disposition':'attachment; filename="'+filename+'"'}:{})}});
 }catch(error){return json({error:error.message||'Could not read the linked PDF. Upload it directly.'},422);}
}
