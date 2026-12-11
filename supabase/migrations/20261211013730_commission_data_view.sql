begin;
-- Read-only, compact reporting projection. SECURITY INVOKER keeps the underlying
-- active-staff RLS checks. Bank details, attachment text and immutable versions
-- are deliberately absent; every row represents the invoice's current revision.
create view public.seps_commission_analytics
with (security_invoker=true,security_barrier=true) as
select i.id,i.invoice_no,i.voyage,i.arrival_date,i.updated_at,i.revision,
 coalesce((select jsonb_agg(jsonb_build_object(
  'id',r->'id','include',r->'include','bl',r->'bl','consignee',r->'consignee',
  'kind',r->'kind','cf',r->'cf','containers',r->'containers'))
  from jsonb_array_elements(case when jsonb_typeof(i.document->'rows')='array' then i.document->'rows' else '[]'::jsonb end) r),'[]'::jsonb) as shipment_rows,
 coalesce((select jsonb_agg(jsonb_build_object(
  'id',l->'id','category',l->'category','taxable',l->'taxable','cents',l->'cents','bl',l->'bl'))
  from jsonb_array_elements(case when jsonb_typeof(i.document->'lines')='array' then i.document->'lines' else '[]'::jsonb end) l),'[]'::jsonb) as charge_lines
from public.seps_commission_invoices i where i.status='ready';
revoke all on public.seps_commission_analytics from public,anon,authenticated,service_role;
grant select on public.seps_commission_analytics to authenticated,service_role;
comment on view public.seps_commission_analytics is 'Current completed invoices only; caller RLS applies. Reporting uses base taxable cents and never ABB.';
commit;
