import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import{PGlite}from'@electric-sql/pglite';import{calculate}from'../operations/commissions/engine.mjs';
const actor='11111111-1111-4111-8111-111111111111';
const doc=(name,month='2027-01',include=true,extra={})=>calculate({invoiceNo:name,invoiceDate:'2027-01-05',voyage:'TE1820',warehouseInclude:include,warehouseMonth:month,rows:[{bl:'TSCW 12345678',consignee:'Example customer',kind:'lcl',cf:'1'}],extras:[],...extra});
async function insert(db,d){return(await db.query(`insert into public.seps_commission_invoices(invoice_no,voyage,arrival_date,invoice_date,status,total_cents,document,created_by,updated_by) values($1,$2,$3,$4,$5,$6,$7::jsonb,$8,$8) returning *`,[d.invoiceNo,d.voyage,d.arrivalDate,d.invoiceDate,d.status,d.totals.totalCents,JSON.stringify(d),actor])).rows[0];}
async function revise(db,row,d){return(await db.query(`update public.seps_commission_invoices set document=$2::jsonb,status=$3,total_cents=$4,revision=revision+1 where id=$1 returning *`,[row.id,JSON.stringify(d),d.status,d.totals.totalCents])).rows[0];}
function legacy(name){return {schemaVersion:1,policyVersion:'ocean-commission-2026-12-v4',invoiceNo:name,invoiceDate:'2026-11-17',voyage:'TE1806',arrivalDate:'2026-11-17',status:'ready',rows:[],lines:[{id:'stevedoring',category:'pass-through',taxable:false,cents:50000,abbCents:0},{id:'warehouse',category:'rental',taxable:true,cents:15000,abbCents:600}],totals:{subtotalCents:65000,abbCents:600,totalCents:65600},errors:[],pending:[]};}
test('warehouse guard preserves issued invoices, rejects double billing, releases charges and enforces exact amounts and ABB',async()=>{
 const db=new PGlite();try{
 await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;create table public.seps_staff(user_id uuid primary key,active boolean not null);create function public.seps_is_staff() returns boolean language sql stable security definer set search_path='' as $$select exists(select 1 from public.seps_staff where user_id=auth.uid() and active)$$;grant select on public.seps_staff to service_role;grant usage on schema auth to authenticated,service_role;insert into public.seps_staff values('${actor}',true);`);
 for(const n of ['20261210190141_ocean_commission_invoices.sql','20261210190345_commission_immutable_history.sql'])await db.exec(fs.readFileSync(new URL('../supabase/migrations/'+n,import.meta.url),'utf8'));
 await db.exec('set role service_role');const oldA=await insert(db,legacy('OLD-A')),oldB=await insert(db,legacy('OLD-B'));await db.exec('reset role');
 const migration=fs.readdirSync(new URL('../supabase/migrations/',import.meta.url)).find(n=>n.endsWith('_commission_monthly_warehouse.sql'));await db.exec(fs.readFileSync(new URL('../supabase/migrations/'+migration,import.meta.url),'utf8'));
 assert.equal((await db.query('select count(*)::int as n from public.seps_commission_versions')).rows[0].n,2);assert.deepEqual((await db.query('select document from public.seps_commission_invoices where id=$1',[oldA.id])).rows[0].document,legacy('OLD-A'));
 await db.exec('set role service_role');
 await assert.rejects(insert(db,doc('BLOCK-OLD','2026-11')),/already assigned/);
 await assert.rejects(insert(db,legacy('REJECT-OLD-CLIENT')),/Reload Ocean Commissions/);
 const first=await insert(db,doc('JAN-FIRST'));assert.equal(first.warehouse_rent_cents,60000);assert.equal(new Date(first.warehouse_billing_month).toISOString().slice(0,7),'2027-01');
 await assert.rejects(insert(db,doc('JAN-SECOND')),/already assigned/);
 const free=await insert(db,doc('JAN-NO-WAREHOUSE','2027-01',false));assert.equal(free.warehouse_rent_cents,0);assert.equal(free.warehouse_billing_month,null);
 await assert.rejects(revise(db,free,doc('JAN-NO-WAREHOUSE')),/already assigned/);
 const own=await revise(db,first,doc('JAN-FIRST'));assert.equal(own.revision,2);
 const released=await revise(db,own,doc('JAN-FIRST','2027-01',false));assert.equal(released.warehouse_rent_cents,0);
 const acquired=await revise(db,free,doc('JAN-NO-WAREHOUSE'));assert.equal(acquired.warehouse_rent_cents,60000);
 const moved=await revise(db,acquired,doc('JAN-NO-WAREHOUSE','2027-02'));assert.equal(new Date(moved.warehouse_billing_month).toISOString().slice(0,7),'2027-02');await insert(db,doc('JAN-NEW'));
 const draft=await insert(db,doc('MAR-DRAFT','2027-03',true,{rows:[{bl:'FCL',consignee:'Customer',kind:'fcl',fclFreight:''}]}));assert.equal(draft.status,'draft');await assert.rejects(insert(db,doc('MAR-SECOND','2027-03')),/already assigned/);
 const badAbb=doc('BAD-ABB','2027-04');badAbb.lines.find(l=>l.id==='stevedoring').abbCents=0;await assert.rejects(insert(db,badAbb),/Stevedoring/);
 const badRate=doc('BAD-RATE','2027-04');badRate.lines.find(l=>l.id==='warehouse').cents=120000;await assert.rejects(insert(db,badRate),/fixed at/);
 const badTotal=doc('BAD-TOTAL','2027-04');badTotal.totals.totalCents++;await assert.rejects(insert(db,badTotal),/do not reconcile/);
 const oldExcluded={...doc('OLD-A','2026-11',false),voyage:'TE1806',arrivalDate:'2026-11-17',invoiceDate:'2026-11-17'};await revise(db,oldA,oldExcluded);
 const oldUpdated={...doc('OLD-B','2026-11'),voyage:'TE1806',arrivalDate:'2026-11-17',invoiceDate:'2026-11-17'};const upgraded=await revise(db,oldB,oldUpdated);assert.equal(upgraded.warehouse_rent_cents,60000);
 await db.exec(`reset role;select set_config('request.jwt.claim.sub','${actor}',false);set role authenticated;`);assert((await db.query('select * from public.seps_commission_warehouse_charges')).rows.length>0);await assert.rejects(db.query('update public.seps_commission_warehouse_charges set warehouse_rent_cents=1'),/permission denied/);
 await db.exec("reset role;select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000000',false);set role authenticated;");assert.equal((await db.query('select * from public.seps_commission_warehouse_charges')).rows.length,0);await db.exec('reset role;set role anon');await assert.rejects(db.query('select * from public.seps_commission_warehouse_charges'),/permission denied/);
 }finally{await db.close();}
});
