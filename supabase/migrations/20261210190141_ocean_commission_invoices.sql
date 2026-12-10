begin;
create schema if not exists seps_private;
revoke all on schema seps_private from public,anon,authenticated;
grant usage on schema seps_private to service_role;
create table public.seps_commission_settings (
 singleton boolean primary key default true check(singleton),
 config jsonb not null default '{}'::jsonb check(jsonb_typeof(config)='object')
);
create table public.seps_commission_invoices (
 id uuid primary key default gen_random_uuid(),
 invoice_no text not null check(length(trim(invoice_no)) between 1 and 50),
 voyage text not null check(voyage ~ '^TE[0-9]{4}$'),
 arrival_date date not null,
 invoice_date date not null,
 status text not null check(status in ('draft','ready')),
 total_cents bigint check(total_cents>=0),
 revision integer not null default 1 check(revision>0),
 document jsonb not null check(jsonb_typeof(document)='object' and octet_length(document::text)<=2097152),
 created_by uuid not null references public.seps_staff(user_id),
 updated_by uuid not null references public.seps_staff(user_id),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 check(document->>'invoiceNo'=invoice_no),
 check(document->>'voyage'=voyage),
 check(document->>'arrivalDate'=arrival_date::text),
 check(document->>'invoiceDate'=invoice_date::text),
 check(document->>'status'=status),
 check((document#>>'{totals,totalCents}')::bigint is not distinct from total_cents)
);
create unique index seps_commission_invoice_number_ci on public.seps_commission_invoices(lower(invoice_no));
create index seps_commission_invoice_arrival on public.seps_commission_invoices(arrival_date desc,updated_at desc);
create table public.seps_commission_versions (
 invoice_id uuid not null references public.seps_commission_invoices(id) on delete restrict,
 revision integer not null check(revision>0),
 document jsonb not null,
 actor_id uuid not null references public.seps_staff(user_id),
 saved_at timestamptz not null default now(),
 primary key(invoice_id,revision)
);
alter table public.seps_commission_settings enable row level security;
alter table public.seps_commission_invoices enable row level security;
alter table public.seps_commission_versions enable row level security;
create policy commission_settings_staff_read on public.seps_commission_settings for select to authenticated using((select public.seps_is_staff()));
create policy commission_invoices_staff_read on public.seps_commission_invoices for select to authenticated using((select public.seps_is_staff()));
create policy commission_versions_staff_read on public.seps_commission_versions for select to authenticated using((select public.seps_is_staff()));
revoke all on public.seps_commission_settings,public.seps_commission_invoices,public.seps_commission_versions from anon,authenticated;
grant select on public.seps_commission_settings,public.seps_commission_invoices,public.seps_commission_versions to authenticated;
-- Only the authenticated Edge Function writes. It verifies active staff, ownership,
-- expected revision and recalculates all rates/taxes using the shared financial engine.
grant select on public.seps_commission_settings to service_role;
grant select,insert,update on public.seps_commission_invoices to service_role;
grant select,insert on public.seps_commission_versions to service_role;
create function seps_private.commission_stamp() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if not exists(select 1 from public.seps_staff where user_id=new.updated_by and active) then raise exception 'Active staff author required'; end if;
 if tg_op='INSERT' then new.created_by=new.updated_by;new.revision=1;new.created_at=now();
 else
  if new.created_by is distinct from old.created_by then raise exception 'Invoice ownership cannot change'; end if;
  if new.revision<>old.revision+1 then raise exception 'Invoice revision conflict'; end if;
  new.created_at=old.created_at;
 end if;
 new.updated_at=now();return new;
end; $$;
create function seps_private.commission_version() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 insert into public.seps_commission_versions(invoice_id,revision,document,actor_id) values(new.id,new.revision,new.document,new.updated_by);
 return new;
end; $$;
revoke all on function seps_private.commission_stamp(),seps_private.commission_version() from public,anon,authenticated;
grant execute on function seps_private.commission_stamp(),seps_private.commission_version() to service_role;
create trigger commission_invoice_stamp before insert or update on public.seps_commission_invoices for each row execute function seps_private.commission_stamp();
create trigger commission_invoice_version after insert or update on public.seps_commission_invoices for each row execute function seps_private.commission_version();
insert into public.seps_commission_settings(singleton,config) values(true,jsonb_build_object('sender',E'SEPS MANAGEMENT B.V.\nSt. Eustatius, Caribbean Netherlands\nTel: +599-319-1609\nEmail: ryan@sepsmanagement.com\nCRIB: 510241992','billTo',E'TROPICAL SHIPPING & CONSTRUCTION COMPANY LLC.\n501 AVENUE P\nRIVIERA BEACH, FLORIDA 33404\nUNITED STATES OF AMERICA','paymentDetails',''));
commit;
