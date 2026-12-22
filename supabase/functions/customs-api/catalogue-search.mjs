import {catalogue,catalogueSource,chapterTitles} from './tariff-catalogue.mjs';

const headingByCode=new Map(catalogue.map(([heading,description])=>[heading,description]));
export function catalogueHeading(heading){const code=String(heading??'').replace(/\D/g,'').slice(0,4),description=headingByCode.get(code);return description?{heading:code,description}:null;}
export function chapterExplanation(chapter,heading,product,officialDescription){
 const chapterTitle=chapterTitles[chapter]||'',label=String(product||'The described product').replace(/\s+/g,' ').trim().slice(0,140),text=String(officialDescription||catalogueHeading(heading)?.description||'').replace(/\s+/g,' ').trim();
 const fitExplanation='HS heading '+String(heading).slice(0,4)+(text?' covers '+text.replace(/[.]+$/,''):'')+'. Invoice evidence: '+label+'.';
 return {chapterTitle,fitExplanation,reason:'Chapter '+chapter+(chapterTitle?' — '+chapterTitle:'')+'. '+fitExplanation};
}
// Context must establish what the purchased article does, rather than letting
// a shared word such as keyboard select a different class of goods.
export function contextualHeading(description){
 const text=String(description||'').replace(/\s+/g,' ').trim(),primary=text.split(/\bfor\b|\bwith\b|\|/i)[0];
 // Explicit purchased lighting and grips take precedence over the vehicle
 // mentioned in compatibility text. Materials printed later in the title remain
 // relevant even when the primary article precedes a vertical bar.
 const vehicle=/\b(?:motorcycles?|motorbikes?|scooters?|bicycles?|cycles?|vehicles?|cars?|dirt\s*bikes?|e[- ]?bikes?)\b/i.test(text);
 const signal=/\bturn[- ]?signals?\b|\b(?:signal|signalling|signaling|running)\s+lights?\b|\b(?:LED\s+)?indicators?(?:\s+lights?|\s+lamps?)?\b/i.test(primary);
 if(vehicle&&signal){
  if(/\brelays?\b/i.test(primary))return {heading:'8536',marks:'Turn Signal Relay',label:'An electrical turn-signal relay, not the complete lighting equipment or vehicle'};
  if(/\bswitch(?:es)?\b/i.test(primary))return {heading:'8536',marks:'Turn Signal Switch',label:'An electrical turn-signal switch, not a complete motorcycle'};
  if(/\b(?:brackets?|mounts?|lenses|lens|covers?|housings?)\b/i.test(primary))return {review:'Identify the purchased turn-signal component (for example a relay, lens or complete lamp); compatibility with a motorcycle does not establish the component heading.',chapters:['70','85','87']};
  return {heading:'8512',marks:'Turn Signal Lights',label:'Electrical lighting or signalling equipment for cycles or motor vehicles, not a complete motorcycle'};
 }
 if(/\bhandlebar\s+(?:end\s+)?grips?\b/i.test(primary)&&!/\b(?:tape|adhesive|glue|brackets?|mounts?|clamps?)\b/i.test(primary)){
  if(/\b(?:thermoplastic|TPR|TPE|TPV|silicone)\b/i.test(text))return {review:'The handlebar grips state a thermoplastic elastomer or silicone material. Confirm polymer composition and whether it is vulcanized before selecting the plastic or rubber chapter.',chapters:['39','40']};
  if(/\bhard\s+rubber\b/i.test(text))return {heading:'4017',marks:'Hard Rubber Grips',label:'Handlebar grips explicitly made of hard rubber'};
  if(/\brubber\b/i.test(text))return {heading:'4016',marks:'Rubber Handlebar Grips',label:'Handlebar grips made of the rubber stated on the invoice; material-specific rubber articles rather than a complete vehicle',bestFit:true,assumption:'The stated rubber is treated as vulcanized rubber other than hard rubber. Confirm composition if the product is hard rubber, thermoplastic or another material.'};
  return {review:'Handlebar grips are the purchased article. Specify their material so rubber articles can be distinguished from other vehicle-part materials.',chapters:['39','40','87']};
 }
 const accessory=/\b(?:covers?|cases?|stands?|trays?|bags?|guards?|caps?|brackets?|holders?|housings?|pads?|sleeves?|cartridges?|cables?)\b/i.test(primary);
 if(/\bkeyboard\b/i.test(text)){
  if(accessory)return {review:'The purchased article is a keyboard accessory. Its material and function must establish its own chapter; it cannot inherit the keyboard code.',chapters:['39','84','92','94']};
  if(/\b(?:piano|musical|synthesi[sz]er|MIDI)\b/i.test(primary)||/\b(?:61|76|88)[- ]key\b/i.test(primary))return {heading:/electronic|digital|synthesi[sz]er|MIDI/i.test(primary)?'9207':'9201',marks:'Musical Keyboard',label:'Musical keyboard instrument identified by the invoice'};
  if(/\b(?:computer|USB|Bluetooth|wireless|gaming|mechanical|desktop|laptop|PC)\b/i.test(primary))return {heading:'8471',marks:'Computer Keyboard',label:'Computer keyboard input device, identified by its computer connection or stated use'};
  return {review:'Keyboard can mean a computer input device or a musical instrument. Specify its function rather than choosing a chapter from that word alone.',chapters:['84','92']};
 }
 if(/\b(?:ink|toner)\s+cartridges?\b/i.test(primary)||/\bprinter\s+(?:ink\s+|toner\s+)?cartridges?\b/i.test(primary)){
  if(/(?:with|integrated|built[- ]in)\s+(?:an?\s+)?(?:integrated\s+|built[- ]in\s+)?print\s*head/i.test(text))return {heading:'8443',marks:'Printer Cartridge',label:'Printer cartridge with an explicitly stated integrated printhead'};
  return {review:'Printer cartridges require their construction: ink or toner alone, or a cartridge with an integrated printhead. The compatible printer does not establish that distinction.',chapters:['32','84']};
 }
 if(/\bchargers?\b|\b(?:AC|DC|power)\s+adapters?\b/i.test(primary)&&!accessory)return {heading:'8504',marks:'Power Charger',label:'Electrical charger or static power converter; not the computer it supplies'};
 const domain=articleContext(text);
 if(domain.review)return {...domain,chapters:[...new Set((domain.headings||[]).map(h=>h.slice(0,2)))]};
 if(domain.heading)return {...domain,marks:domain.label.split(/\s+/).slice(0,3).join(' ')};
 return null;
}
const stop=new Set('the and for with from this that other product products item items parts part accessories accessory replacement compatible new brand hybrid garden home commercial universal portable heavy duty inch inches pack piece pieces set kit size black white blue red grey gray green sold adjustable high quality lightweight unisex men women overall use used made contains including full after before styling style premium replacement bundle bundles grade inch inches without not whether than either neither any all both each every such like example except excluding containing include includes limited therefore however rather'.split(' '));
const material=new Set('steel stainless metal plastic rubber wood wooden cotton textile fabric aluminium aluminum silver gold brass copper synthetic polyester'.split(' '));
function stem(s){const irregular={knives:'knife',tyres:'tire',tyre:'tire',tires:'tire',jewelry:'jewellery',batteries:'battery',children:'child',feet:'foot',watches:'watch',glasses:'glass'};return irregular[s]|| (s.endsWith('ies')?s.slice(0,-3)+'y':s.endsWith('s')&&!s.endsWith('ss')?s.slice(0,-1):s);}
function words(text){return [...new Set(String(text).toLowerCase().normalize('NFKD').replace(/[^a-z ]/g,' ').split(/\s+/).filter(s=>s.length>2&&!stop.has(s)).map(stem))];}

const ambiguousTerms=new Set('extension instrument accessory part article product item unit device holder stand cover case pad block piece bundle human connector swivel'.split(' '));
function positiveTariffText(value){return String(value??'').replace(/\b(?:without|excluding|except(?:ing)?|other than|(?:but )?not (?:including|containing))\s+[^,;().]+/gi,' ').replace(/\b(?:whether|with)\s+or\s+not\b/gi,' ');}
export function meaningfulTariffTerms(value){return words(positiveTariffText(value));}
function articleContext(value){
 const text=positiveTariffText(value).toLowerCase(),primary=text.split(/\bfor\b|\bwith\b|\|/i)[0].trim();
 const accessory=/\b(?:covers?|cases?|stands?|bags?|sleeves?|skins?|protectors?|holders?|brackets?|caps?|straps?)\s*$/i.test(primary);
 if(/\bkeyboards?\b/.test(primary)){
  if(accessory)return {review:'This is a keyboard accessory, not the keyboard itself. Specify its material and intended use.',headings:[]};
  const musical=/\b(?:music(?:al)?|piano|organ|synthesi[sz]er|melody|instrument)\b/.test(text),computer=/\b(?:usb|computer|pc|desktop|laptop|typing|gaming|qwerty|wireless|bluetooth)\b/.test(primary);
  if(musical){if(/\b(?:digital|electronic|electric|synthesi[sz]er)\b/.test(text))return {chapter:'92',heading:'9207',label:'Electronic musical keyboard'};return {chapter:'92',headings:['9201','9205','9207'],label:'Musical keyboard instrument'};}
  if(computer)return {chapter:'84',heading:'8471',label:'Computer keyboard'};
  return {review:'Keyboard can mean a computer input unit or a musical instrument. Specify its function.',headings:['8471','9201','9207']};
 }
 if(/\bhair\b/.test(primary)&&!/\b(?:clips?|caps?|tapes?|glue|adhesive|brushes?|combs?|stands?|covers?|cases?)\s*$/i.test(primary)&&!/\b(?:shampoo|conditioner|serum|spray|oil|dye|bleach(?:ing)?|brush|comb|dryer|straightener|curler|scissors)\b/.test(primary)){
  const finished=/\b(?:bundles?|extensions?|wefts?|wigs?|hairpieces?|ponytails?)\b/.test(primary),raw=/\b(?:raw|unworked|unprocessed|waste)\b/.test(primary),prepared=/\b(?:dressed|thinned|bleached|prepared|processed)\b/.test(primary);
  if(raw&&/\b(?:human|remy|virgin)\b/.test(primary)&&!finished)return {chapter:'05',heading:'0501',label:'Unworked human hair'};
  if(prepared&&/\b(?:human|remy|virgin)\b/.test(primary)&&(!finished||/for (?:making|manufactur(?:e|ing)) wigs?/.test(text)))return {chapter:'67',heading:'6703',label:'Prepared human hair material'};
  if(!prepared&&!raw&&/\b(?:human|remy|virgin)\b/.test(primary)&&/for (?:making|manufactur(?:e|ing)) wigs?|for wig[- ]?making/.test(text))return {review:'The intended use for making wigs does not establish whether the human hair is unworked or already prepared. Specify its processing state.',headings:['0501','6703']};
  if(finished&&!/for (?:making|manufactur(?:e|ing)) wigs?/.test(text))return {chapter:'67',heading:'6704',label:'Human hair extensions or articles',assumption:raw?'Retail bundles or extensions are treated as finished hair articles; virgin or unprocessed marketing alone does not establish raw unworked material.':undefined};
 }
 if(!accessory&&/\b(?:chargers?|(?:power|ac|dc) adapters?)\b/.test(primary)&&/\b(?:laptop|computer|notebook|usb|phone|ac|dc|power)\b/.test(text)&&!/\b(?:cables?|cords?)\s*$/.test(primary))return {chapter:'85',heading:'8504',label:'Electrical power converter or charger'};
 if(/\b(?:ink|toner)\b/.test(primary)&&/\bcartridges?\b/.test(primary)&&!/\b(?:ribbon|typewriter)\b/.test(text))return {review:'Printer cartridges depend on their contents and whether they incorporate a print head or mechanical parts. Specify the cartridge type; it is not a typewriter ribbon.',headings:/\btoner\b/.test(primary)?['3707','8443']:['3215','8443']};
 if(!accessory&&/\bterminal block\b/.test(primary))return {chapter:'85',heading:'8536',label:'Electrical terminal connector'};
 return {};
}
export function supportedHeadingEvidence(description,headingDescription,{heading='',terms=[]}={}){
 let expanded=positiveTariffText(description);for(const [test,terms]of aliases)if(test.test(expanded))expanded+=' '+terms;
 const context=contextualHeading(description)||{},contextChapter=context.chapter||context.heading?.slice(0,2),chapter=String(heading).replace(/\D/g,'').slice(0,2),query=meaningfulTariffTerms(expanded),positive=new Set(meaningfulTariffTerms(headingDescription)),all=new Set(words(headingDescription)),excludedMatches=query.filter(t=>all.has(t)&&!positive.has(t));
 if(context.review)return {supported:false,matchedTerms:[],functionalTerms:[],excludedMatches,reason:context.review};
 if(contextChapter&&chapter&&contextChapter!==chapter)return {supported:false,matchedTerms:[],functionalTerms:[],excludedMatches,reason:'The product function does not match this tariff chapter.'};
 if(context.heading&&heading&&context.heading!==String(heading).replace(/\D/g,'').slice(0,4))return {supported:false,matchedTerms:[],functionalTerms:[],excludedMatches,reason:'The supporting heading describes a different article or function.'};
 const extra=new Set(Array.from(terms||[]).flatMap(t=>words(t)).filter(t=>!excludedMatches.includes(t))),matchedTerms=query.filter(t=>positive.has(t)||extra.has(t)),functionalTerms=matchedTerms.filter(t=>!material.has(t)&&!ambiguousTerms.has(t));
 const supported=functionalTerms.length>0&&!/^(?:other|parts|accessories|parts and accessories)$/i.test(String(headingDescription).trim());
 return {supported,matchedTerms,functionalTerms,excludedMatches,reason:supported?'The heading has positive product or function evidence.':'Only excluded, material, marketing or ambiguous accessory words matched.'};
}
const aliases=[[/\b(?:couch|sofa|armchair)\b/i,'seat seating'],[/\b(?:sneaker|trainer|shoe|shoes|sandal|boot)s?\b/i,'footwear'],[/\b(?:smartphone|cellphone|mobile phone)s?\b/i,'telephone cellular'],[/\b(?:fridge|refrigerator)s?\b/i,'refrigerator'],[/\b(?:laptop|computer)s?\b/i,'automatic data processing machine'],[/\b(?:stroller|pushchair|pram)s?\b/i,'baby carriage'],[/\b(?:dog food|cat food|pet food)\b/i,'dog cat feed'],[/\b(?:solar panel|photovoltaic)\b/i,'photovoltaic cells module'],[/\b(?:power bank|powerbank)\b/i,'electric accumulator lithium ion battery'],[/\b(?:bracelet|necklace|earring)s?\b/i,'jewellery'],[/\b(?:canopy|tent)s?\b/i,'tent'],[/\b(?:fertilizer|fertiliser)s?\b/i,'fertiliser'],[/\b(?:bicycle|bike)s?\b/i,'bicycle cycle'],[/\b(?:pressure switch)\b/i,'automatic regulating controlling manostat'],[/\b(?:drawer slide|cabinet glide)s?\b/i,'furniture mounting fitting'],[/\b(?:air conditioner|air conditioning)\b/i,'air conditioning machine']];
const entries=catalogue.map(([heading,description,terms])=>({heading,description,labelTerms:new Set(meaningfulTariffTerms(description)),terms:new Set(words(positiveTariffText(description)+' '+terms))}));const df=new Map();for(const row of entries)for(const term of row.terms)df.set(term,(df.get(term)||0)+1);
export function catalogueResearch(description){const context=contextualHeading(description);if(context){if(context.review){return {chapter:null,status:'needs-review',requiresProductContext:true,issues:[context.review],candidates:context.chapters.map(chapter=>({chapter,chapterTitle:chapterTitles[chapter],localCode:chapter+'999900',description:chapterTitles[chapter]})),sources:[]};}const heading=catalogueHeading(context.heading);if(heading){const chapter=context.heading.slice(0,2);return {chapter,localCode:chapter+'999900',precision:'00',marks:context.marks,matchedHeading:context.heading,officialDescription:heading.description,...chapterExplanation(chapter,context.heading,context.label,heading.description),status:'best-fit-chapter',sourceMode:'catalogue-snapshot',catalogueCoverage:{headings:catalogue.length,chapters:96,fetched:'2026-12-06',source:catalogueSource},assumptions:context.assumption?[context.assumption]:[],sources:['https://hts.usitc.gov/search?query='+context.heading],candidates:[]};}}const original=String(description),explicit=original.match(/^\s*(\d{2}|\d{4}|\d{6,10})\s*$/)?.[1],primary=original.split(/\bfor\b|\bwith\b|\|/i)[0];const accessory=/\b(?:cases?|covers?|stands?|bags?|guards?|caps?|brackets?|adapters?|chargers?|holders?|housings?|organizers?|pads?|sharpeners?|cartridges?|sleeves?|cables?|straps?|mounts?|sheaths?)\b/i.test(primary),head=accessory?words(primary).at(-1):null;let expanded=positiveTariffText(primary);for(const [test,terms]of aliases)if(!accessory&&test.test(primary))expanded+=' '+terms;const query=words(expanded),core=query.filter(t=>!material.has(t)),ranked=[];
 for(const row of entries){if(head&&!row.terms.has(head))continue;if(/bracelet|necklace|earring/i.test(primary)&&!/watch|smart|electronic|fitness/i.test(primary)&&row.heading.slice(0,2)!=='71')continue;if(/power ?bank/i.test(primary)&&row.heading.slice(0,2)!=='85')continue;if(/\b(?:tires?|tyres?)\b/i.test(primary)&&row.heading.slice(0,2)!=='40')continue;if(/^rice$/i.test(primary.trim())&&row.heading.slice(0,2)!=='10')continue;if(row.heading==='9113'&&!/watch|clock/i.test(original))continue;if(row.heading==='7302'&&!/rail|track|tram|train/i.test(original))continue;if(explicit&&!row.heading.startsWith(explicit.slice(0,4)))continue;const proof=supportedHeadingEvidence(expanded,row.description,{heading:row.heading,terms:row.terms}),matched=proof.matchedTerms,functional=proof.functionalTerms;if(!explicit&&!proof.supported)continue;let score=explicit?100:matched.reduce((sum,t)=>sum+Math.log(1+entries.length/(df.get(t)||1))*(material.has(t)?.15:row.labelTerms.has(t)?4:1),0);if(!explicit&&functional.length===1&&core.length>2)score*=.65;if(row.heading.startsWith('72')&&!/\b(?:stock|ingot|billet|slab|bar|rod|sheet|coil|wire|scrap|flat[- ]rolled|unwrought)\b/i.test(original))continue;if(/precious metal/i.test(row.description)&&!/\b(?:gold|silver|platinum|precious|925|14k|18k)\b/i.test(original))score*=.6;ranked.push({...row,score,matched:functional});}
 ranked.sort((a,b)=>b.score-a.score);const top=ranked[0],close=top?ranked.filter(r=>r.score>=top.score*.88).slice(0,8):[],chapterSet=new Set(close.map(r=>r.heading.slice(0,2))),candidates=ranked.filter(r=>!top||r.score>=top.score*.6).slice(0,6).map(r=>({chapter:r.heading.slice(0,2),chapterTitle:chapterTitles[r.heading.slice(0,2)],localCode:r.heading.slice(0,2)+'999900',heading:r.heading,description:r.description,matchedTerms:r.matched,source:'https://hts.usitc.gov/search?query='+r.heading}));
 const evidence={catalogueCoverage:{headings:entries.length,chapters:96,fetched:'2026-12-06',source:catalogueSource},candidates};
 if(top&&(explicit||chapterSet.size===1&&top.score>=3)){const chapter=top.heading.slice(0,2),marks=(words(primary).filter(t=>top.matched.includes(t)).slice(-3).join(' ')||top.matched.slice(0,3).join(' '));return {...evidence,chapter,localCode:chapter+'999900',precision:'00',matchedHeading:top.heading,officialDescription:top.description,marks:marks.replace(/\b\w/g,c=>c.toUpperCase()),status:'best-fit-chapter',...chapterExplanation(chapter,top.heading,'Invoice terms '+top.matched.map(t=>'“'+t+'”').join(', '),top.description),sourceMode:'catalogue-snapshot',assumptions:['Catalogue keyword matching supports this chapter; detailed local classification is not certified.'],sources:[candidates[0].source],researchedAt:new Date().toISOString()};}
 return {...evidence,chapter:null,status:'needs-review',requiresProductContext:!query.some(t=>!material.has(t)&&!ambiguousTerms.has(t)),issues:[top?'Several tariff chapters match. Specify the item’s material, function, and whether it is a complete article or a part.':'No meaningful product terms matched. Try the generic item name, material and intended use, or an HS heading.'],sources:candidates.map(r=>r.source)};
}
