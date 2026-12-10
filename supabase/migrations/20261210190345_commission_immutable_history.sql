begin;
-- Supabase default privileges are broad for service_role. Narrow the new billing
-- tables and prevent saved financial versions from being rewritten or deleted.
revoke all on public.seps_commission_settings,public.seps_commission_invoices,public.seps_commission_versions from service_role;
grant select on public.seps_commission_settings to service_role;
grant select,insert,update on public.seps_commission_invoices to service_role;
grant select,insert on public.seps_commission_versions to service_role;
create function seps_private.commission_version_immutable() returns trigger language plpgsql security invoker set search_path='' as $$
begin raise exception 'Saved invoice versions are immutable'; end; $$;
revoke all on function seps_private.commission_version_immutable() from public,anon,authenticated;
grant execute on function seps_private.commission_version_immutable() to service_role;
create trigger commission_version_immutable before update or delete on public.seps_commission_versions for each row execute function seps_private.commission_version_immutable();
commit;
