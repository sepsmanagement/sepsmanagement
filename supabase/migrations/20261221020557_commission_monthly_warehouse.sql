begin;
alter table public.seps_commission_invoices
 add column warehouse_billing_month date,
 add column warehouse_rent_cents bigint not null default 0,
 add column warehouse_policy_version smallint not null default 0;
-- Preserve issued figures and all immutable versions. Index older weekly bills
-- for duplicate detection; do not rewrite or combine those historic invoices.
alter table public.seps_commission_invoices disable trigger commission_invoice_stamp;
alter table public.seps_commission_invoices disable trigger commission_invoice_version;
update public.seps_commission_invoices i set
 warehouse_rent_cents=coalesce((select sum((l->>'cents')::bigint) from jsonb_array_elements(i.document->'lines') l where l->>'id'='warehouse'),0),
 warehouse_billing_month=case when coalesce((select sum((l->>'cents')::bigint) from jsonb_array_elements(i.document->'lines') l where l->>'id'='warehouse'),0)>0 then date_trunc('month',i.arrival_date)::date end;
-- Restore the existing protections before releasing this transaction lock.
alter table public.seps_commission_invoices enable trigger commission_invoice_stamp;
alter table public.seps_commission_invoices enable trigger commission_invoice_version;
alter table public.seps_commission_invoices add constraint commission_warehouse_month_consistent check (
 warehouse_rent_cents>=0 and (warehouse_billing_month is not null)=(warehouse_rent_cents>0)
 and (warehouse_billing_month is null or extract(day from warehouse_billing_month)=1)
 and warehouse_policy_version in (0,1)
 and (warehouse_policy_version=0 or warehouse_rent_cents in (0,60000)));
create index commission_warehouse_month_lookup on public.seps_commission_invoices(warehouse_billing_month) where warehouse_rent_cents>0;
create unique index seps_commission_one_warehouse_bill_per_month on public.seps_commission_invoices(warehouse_billing_month) where warehouse_policy_version=1 and warehouse_rent_cents>0;
create function seps_private.commission_monthly_guard() returns trigger language plpgsql security invoker set search_path='' as $$
declare rent bigint; billing date; old_billing date; lock_month date; other_invoice text; monthly boolean; base_sum bigint; abb_sum bigint; steve jsonb;
begin
 monthly:=coalesce(new.document->>'warehousePolicy','')='monthly-600-v1';
 if not monthly and (tg_op='INSERT' or new.document is distinct from old.document) then
  raise exception using errcode='22023',message='Reload Ocean Commissions to apply the current monthly warehouse and stevedoring ABB rules.';
 end if;
 select coalesce(sum((l->>'cents')::bigint),0) into rent from jsonb_array_elements(new.document->'lines') l where l->>'id'='warehouse';
 if monthly then
  if rent not in (0,60000) or (select count(*) from jsonb_array_elements(new.document->'lines') l where l->>'id'='warehouse')<>1 then
   raise exception using errcode='22023',message='Warehouse rent is fixed at $600 per month, on one invoice only.';
  end if;
  if (new.document->>'warehouseInclude')::boolean is distinct from (rent=60000) then raise exception using errcode='22023',message='Warehouse selection does not match its invoice amount.';end if;
  if rent>0 then
   if coalesce(new.document->>'warehouseMonth','')!~'^[1-9][0-9]{3}-(0[1-9]|1[0-2])$' then raise exception using errcode='22023',message='Choose a valid warehouse billing month.';end if;
   billing:=((new.document->>'warehouseMonth')||'-01')::date;
  end if;
  select l into steve from jsonb_array_elements(new.document->'lines') l where l->>'id'='stevedoring';
  if steve is null or (steve->>'cents')::bigint<>50000 or (steve->>'taxable')::boolean is distinct from true or (steve->>'abbCents')::bigint<>2000 then
   raise exception using errcode='22023',message='Stevedoring requires $20 ABB on its $500 base.';
  end if;
  if exists(select 1 from jsonb_array_elements(new.document->'lines') l where l->>'cents' is not null and ((l->>'abbCents')::bigint is distinct from case when (l->>'taxable')::boolean then (((l->>'cents')::bigint*4+50)/100) else 0 end)) then
   raise exception using errcode='22023',message='Invoice ABB must reconcile to 4% on each applicable line.';
  end if;
  select coalesce(sum((l->>'cents')::bigint),0),coalesce(sum((l->>'abbCents')::bigint),0) into base_sum,abb_sum from jsonb_array_elements(new.document->'lines') l;
  if (new.document#>>'{totals,subtotalCents}')::bigint is distinct from base_sum or (new.document#>>'{totals,abbCents}')::bigint is distinct from abb_sum
   or (new.total_cents is not null and new.total_cents<>base_sum+abb_sum) or (new.status='ready' and new.total_cents is null) then
   raise exception using errcode='22023',message='Invoice lines, ABB and final total do not reconcile.';
  end if;
 else billing:=case when rent>0 then date_trunc('month',new.arrival_date)::date end;
 end if;
 if tg_op='UPDATE' then old_billing:=old.warehouse_billing_month;end if;
 -- Lock both months in a stable order when a bill is moved or its charge removed.
 for lock_month in select distinct m from unnest(array[old_billing,billing]) m where m is not null order by m loop
  perform pg_advisory_xact_lock(1397051475,extract(year from lock_month)::integer*12+extract(month from lock_month)::integer);
 end loop;
 if monthly and rent>0 then
  select invoice_no into other_invoice from public.seps_commission_invoices where warehouse_billing_month=billing and warehouse_rent_cents>0 and id<>new.id order by created_at limit 1;
  if found then raise exception using errcode='23505',constraint='seps_commission_one_warehouse_bill_per_month',message='Warehouse rent for '||to_char(billing,'YYYY-MM')||' is already assigned to invoice '||other_invoice||'. Uncheck the warehouse charge or revise the existing invoice.';end if;
 end if;
 new.warehouse_rent_cents:=rent;new.warehouse_billing_month:=billing;new.warehouse_policy_version:=case when monthly then 1 else 0 end;
 return new;
end;$$;
revoke all on function seps_private.commission_monthly_guard() from public,anon,authenticated;
grant execute on function seps_private.commission_monthly_guard() to service_role;
create trigger commission_monthly_guard before insert or update on public.seps_commission_invoices for each row execute function seps_private.commission_monthly_guard();
create view public.seps_commission_warehouse_charges with(security_invoker=true,security_barrier=true) as
 select id,invoice_no,status,warehouse_billing_month as billing_month,warehouse_rent_cents,warehouse_policy_version=0 as legacy_weekly
 from public.seps_commission_invoices where warehouse_rent_cents>0;
revoke all on public.seps_commission_warehouse_charges from public,anon,authenticated,service_role;
grant select on public.seps_commission_warehouse_charges to authenticated,service_role;
commit;
