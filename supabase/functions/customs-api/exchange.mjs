// Printed transaction rates take precedence in the browser. This is the historical fallback.
export async function exchangeRate(body,fetcher=fetch){
 const base=String(body.currency||'').toUpperCase(),date=String(body.date||'');
 if(!/^[A-Z]{3}$/.test(base)||base==='USD')throw Error('Provide a foreign ISO currency code.');
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date+'T00:00:00Z'))||new Date(date+'T00:00:00Z').toISOString().slice(0,10)!==date)throw Error('A readable invoice date is required for automatic currency conversion.');
 if(date>new Date().toISOString().slice(0,10))throw Error('The invoice date is in the future; verify it before currency conversion.');
 const preferredECB=['EUR','GBP','CAD'].includes(base),endpoint='https://api.frankfurter.dev'+(preferredECB?'/v2/providers/ecb/rate/':'/v2/rate/')+base.toLowerCase()+'/usd?date='+date+'&expand=providers';
 const response=await fetcher(endpoint,{headers:{Accept:'application/json'},signal:AbortSignal.timeout(20000)});if(!response.ok)throw Error('Historical exchange rate is unavailable for '+base+' on '+date+'.');
 const data=await response.json();if(data.base!==base||data.quote!=='USD'||!/^\d{4}-\d{2}-\d{2}$/.test(data.date)||data.date>date||dateDiff(date,data.date)>7||!Number.isFinite(data.rate)||data.rate<=0||!/^\d+(?:\.\d{1,12})?$/.test(String(data.rate)))throw Error('The exchange-rate source returned an invalid or stale rate.');
 return {base,quote:'USD',rate:String(data.rate),date:data.date,requestedDate:date,method:preferredECB?'Historical ECB reference rate via Frankfurter':'Historical reference rate via Frankfurter',source:endpoint,providers:data.providers||[],retrievedAt:new Date().toISOString(),customsRateVerified:false};
}
function dateDiff(a,b){return (Date.parse(a)-Date.parse(b))/86400000;}
