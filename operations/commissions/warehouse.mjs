export function warehouseAvailability(charges,month,currentId=null){
 const records=charges.filter(r=>String(r.billing_month).slice(0,7)===month&&r.id!==currentId&&Number(r.warehouse_rent_cents)>0);
 return {occupied:records.length>0,records,totalCents:records.reduce((n,r)=>n+Number(r.warehouse_rent_cents),0),legacy:records.some(r=>r.legacy_weekly===true)};
}
