import './product-identity.js';
/* Public USITC research supports chapter selection only. Local code suffix is owner's 999900 rule. */
const official='https://hts.usitc.gov/reststop/search?keyword=';
const rules=[
 {test:/fishing rod|surfcasting rod|spinning rod/i,heading:'9507',chapter:'95',label:'Fishing rods',marks:'Fishing Rod'},
 {test:/fishing swivel|fishing jig|fishing lure|jigging lure|artificial.*bait|fishing leader/i,heading:'9507',chapter:'95',label:'Prepared line-fishing tackle and lures',marks:'Fishing Tackle'},
 {test:/fishing line/i,when:t=>/braid|\b[4-8]X\b|strand/i.test(t),heading:'5607',chapter:'56',label:'Braided fishing line cordage',marks:'Braided Fishing Line',bestFit:true,assumption:'Multi-strand line treated as braided cordage, not a ready-fitted fishing leader.'},
 {test:/waterproof dry bag|storage backpack|\bbackpacks?\b|\bruckpacks?\b/i,heading:'4202',chapter:'42',label:'Travel backpack or personal-effects dry bag',marks:'Waterproof Dry Bag'},
 {test:/compression shorts|compression underwear/i,heading:'6107',chapter:'61',label:'Compression underwear shorts',marks:'Compression Shorts',bestFit:true,assumption:'Elastic compression underwear treated as knitted/stretch garments.'},
 {test:/\bmouse\b/i,when:t=>/\b(?:computer|laptop|USB|optical|wireless|bluetooth)\b/i.test(t),heading:'8471',chapter:'84',label:'Computer pointing/input device',marks:'Computer Mouse'},
 {test:/\blaptops?\b|notebook computers?|desktop computers?/i,when:t=>!(/\b(?:bags?|cases?|sleeves?|stands?|chargers?|adapters?|cooling pads?)\b/i.test(t)),heading:'8471',chapter:'84',label:'Automatic data-processing computer',marks:'Laptop Computer'},
 {test:/\b(?:knit(?:ted)?|crocheted)\b.*\b(?:swimwear|swim(?:ming)? trunks|swim shorts)\b/i,heading:'6112',chapter:'61',label:'Knitted swimwear',marks:'Swim Trunks'},
 {test:/swim(?:ming)? trunks|swim shorts|bathing suit shorts/i,heading:'6211',chapter:'62',label:'Swim trunks outer shorts',marks:'Swim Trunks',bestFit:true,assumption:'Outer shorts treated as woven; construction is not stated in the invoice. A knit compression liner does not determine the outer-shell chapter.'},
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
const tariffCache=new Map();
const stopWords=new Set('quick dry fast lightweight durable premium quality waterproof proof speed a an and the for with of to in on from by or at is are as this that new brand premium quality original compatible replacement include includes including featuring suitable red blue black white green gold silver gray grey large small medium size inch inches pcs pieces pack count model edition'.split(' '));
function tokens(text){return [...new Set(String(text).toLowerCase().replace(/[^a-z ]/g,' ').split(/\s+/).filter(w=>w.length>2&&!stopWords.has(w)).map(w=>w.length>4&&w.endsWith('s')?w.slice(0,-1):w))];}
async function tariffSearch(query,fetcher){const cache=tariffCache.get(query);if(cache&&Date.now()-cache.at<86400000)return cache.rows;let failure;for(let attempt=0;attempt<2;attempt++)try{const response=await fetcher(official+encodeURIComponent(query),{headers:{Accept:'application/json'},signal:AbortSignal.timeout(12000)});if(!response.ok)throw Error('Official tariff source returned '+response.status);const data=await response.json();if(!Array.isArray(data))throw Error('Unexpected tariff search response.');const rows=data.map(r=>({code:String(r.htsno||'').replace(/\D/g,''),description:strip(r.description)})).filter(r=>r.code.length>=4&&Number(r.code.slice(0,2))>=1&&Number(r.code.slice(0,2))<98&&r.code.slice(0,2)!=='77'&&r.description);if(tariffCache.size>500)tariffCache.clear();if(fetcher===fetch)tariffCache.set(query,{rows,at:Date.now()});return rows;}catch(error){failure=error;}throw failure;}
export async function researchItem(description,fetcher=fetch){const text=String(description||'').replace(/\s+/g,' ').slice(0,1000).trim();if(!text)return {description:text,chapter:null,issues:['Missing item description.'],sources:[]};const identity=globalThis.SepsGoods.identify(text),rule=identity?{...identity,label:identity.description,productIdentity:identity}:rules.find(r=>r.test.test(text)&&(!r.when||r.when(text)));
 if(rule){const source='https://hts.usitc.gov/search?query='+rule.heading;let rows;try{rows=await tariffSearch(rule.heading,fetcher);}catch(error){return {description:text,chapter:null,status:'lookup-unavailable',issues:['Official tariff lookup unavailable: '+error.message],sources:[source]};}const supporting=rows.find(r=>r.code===rule.heading||r.code===rule.heading+'00');if(!supporting)return {description:text,chapter:null,issues:['The official source did not confirm the expected heading; retry the lookup.'],sources:[source]};const assumed=rule.bestFit&&(rule.heading!=='6211'||!/\bwoven\b/i.test(text));return {description:text,chapter:rule.chapter,localCode:rule.chapter+'999900',precision:'00',marks:rule.marks,productIdentity:rule.productIdentity,reason:rule.label+'; official heading '+rule.heading+' checked.'+(assumed?' Best fit: '+rule.assumption:' Chapter selection; not a final customs ruling.'),sources:[source,...(rule.productSource?[rule.productSource]:[])],officialDescription:supporting.description,researchedAt:new Date().toISOString(),status:assumed?'best-fit-chapter':'researched-chapter',assumptions:assumed?[rule.assumption]:[]};}
 const words=tokens(text),subject=tokens(text.split(/\bfor\b|\bwith\b|\||,/i)[0]),queries=[...new Set(['"'+text.replace(/["<>]/g,'').split(/\s+/).slice(0,7).join(' ')+'"',subject.slice(-4).join(' '),subject.slice(-2).join(' '),words.slice(0,5).join(' ')].filter(q=>q.length>3))].slice(0,4),candidates=[],uniform=[];let unavailable=false;
 for(const query of queries){let rows;try{rows=await tariffSearch(query,fetcher);}catch{unavailable=true;continue;}const source='https://hts.usitc.gov/search?query='+encodeURIComponent(query);if(rows.length&&tokens(query).length>=2&&new Set(rows.map(r=>r.code.slice(0,2))).size===1)uniform.push({...rows.find(r=>r.description.toLowerCase()!=='other')||rows[0],source});for(const row of rows){const matched=tokens(row.description).filter(w=>words.includes(w)),functional=matched.filter(w=>!['steel','stainles','stainless','metal','iron','plastic','wood','wooden','rubber','cotton','polyester','aluminium','aluminum','synthetic','textile','fabric','material','other','part','accessorie'].includes(w));if(matched.length>=1&&functional.length)candidates.push({...row,source,matched,functional,score:matched.length,coverage:matched.length/Math.max(1,tokens(row.description).length)});}if(candidates.some(c=>c.score>=3))break;}
 candidates.sort((a,b)=>b.score-a.score||b.coverage-a.coverage||a.code.length-b.code.length);const best=candidates[0];if(best&&(best.score>=2||new Set(candidates.map(c=>c.code.slice(0,2))).size===1)){const chapter=best.code.slice(0,2);return {description:text,chapter,localCode:chapter+'999900',precision:'00',marks:best.functional.slice(0,3).map(w=>w[0].toUpperCase()+w.slice(1)).join(' '),reason:'Best-fit chapter from official tariff descriptions matching '+best.score+' product terms. Review material/function if the description is incomplete.',sources:[best.source],officialDescription:best.description,matchedHeading:best.code,researchedAt:new Date().toISOString(),status:'best-fit-chapter',assumptions:['Product matched by descriptive terms; material/function inferred from the invoice title.']};}
 if(uniform.length&&new Set(uniform.map(r=>r.code.slice(0,2))).size===1){const row=uniform[0],chapter=row.code.slice(0,2);return {description:text,chapter,localCode:chapter+'999900',precision:'00',marks:subject.slice(-2).map(w=>w[0].toUpperCase()+w.slice(1)).join(' '),reason:'Best-fit chapter: official product-term searches consistently return one chapter. Verify material/function if the title is incomplete.',sources:[...new Set(uniform.map(r=>r.source))],officialDescription:row.description,researchedAt:new Date().toISOString(),status:'best-fit-chapter',assumptions:['Official keyword matches agree at chapter level; finer classification is not established.']};}
 return {description:text,chapter:null,issues:[unavailable?'Tariff lookup was unavailable. Retry commodity lookup without uploading documents again.':'No supported chapter match for this product description. Add material or intended function and retry commodity lookup.'],sources:queries.map(q=>'https://hts.usitc.gov/search?query='+encodeURIComponent(q)),status:unavailable?'lookup-unavailable':'needs-review'};
}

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
