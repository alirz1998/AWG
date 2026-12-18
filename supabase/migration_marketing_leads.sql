-- Migration: Leads aus der kostenlosen Marketinganalyse (/analyse)
-- Im Supabase SQL Editor ausführen (nach den bestehenden migration_*.sql).
--
-- Idempotent: erneutes Ausführen legt die Tabelle nicht doppelt an,
-- setzt Policies neu und zieht die Rechte erneut fest.
--
-- Öffentliche Einträge und die E-Mail-Bestätigung laufen ausschließlich
-- über die Next.js-Routen /api/analyse und /api/analyse/confirm mit dem
-- Service-Role-Client. anon hat keine Rechte. authenticated darf nicht
-- einfügen; SELECT/UPDATE/DELETE greifen nur, wenn public.is_awg_staff()
-- wahr ist (AWG-Team in der Admin-Ansicht /admin/leads).

create table if not exists public.marketing_leads (
  id uuid primary key default gen_random_uuid(),
  company_name text not null,
  contact_name text,
  email text not null,
  website text,
  website_check jsonb,
  newsletter_opt_in boolean not null default false,
  answers jsonb not null,
  score integer not null,
  category_label text not null,
  status text not null default 'neu',
  confirmation_token text not null,
  report_token text not null,
  email_confirmed_at timestamptz,
  newsletter_confirmed_at timestamptz,
  converted_company_id uuid,
  created_at timestamptz not null default now(),
  constraint marketing_leads_company_name_len check (char_length(company_name) between 1 and 160),
  constraint marketing_leads_contact_name_len check (contact_name is null or char_length(contact_name) between 1 and 120),
  constraint marketing_leads_email_len check (char_length(email) between 3 and 254 and position('@' in email) > 1),
  constraint marketing_leads_website_len check (website is null or char_length(website) between 1 and 300),
  constraint marketing_leads_category_label_len check (char_length(category_label) between 1 and 120),
  constraint marketing_leads_score_range check (score between 0 and 30),
  constraint marketing_leads_status_value check (status in ('neu', 'kontaktiert', 'kunde', 'archiviert')),
  constraint marketing_leads_confirmation_token_len check (char_length(confirmation_token) between 20 and 200),
  constraint marketing_leads_report_token_len check (char_length(report_token) between 20 and 200)
);

alter table public.marketing_leads add column if not exists website_check jsonb;

-- Score ist 0–30 (5 Säulen à 0–6). Ein früherer Stand mit 0–100 wird hier nachgezogen.
alter table public.marketing_leads drop constraint if exists marketing_leads_score_range;
alter table public.marketing_leads
  add constraint marketing_leads_score_range check (score between 0 and 30);

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'marketing_leads_converted_company_id_fkey'
      and conrelid = 'public.marketing_leads'::regclass
  ) then
    alter table public.marketing_leads
      add constraint marketing_leads_converted_company_id_fkey
      foreign key (converted_company_id) references public.companies (id) on delete set null;
  end if;
end $$;

create unique index if not exists marketing_leads_confirmation_token_idx
  on public.marketing_leads (confirmation_token);

create unique index if not exists marketing_leads_report_token_idx
  on public.marketing_leads (report_token);

create index if not exists marketing_leads_created_at_idx
  on public.marketing_leads (created_at desc);

create index if not exists marketing_leads_email_idx
  on public.marketing_leads (email);

create index if not exists marketing_leads_status_idx
  on public.marketing_leads (status);

create index if not exists marketing_leads_converted_company_id_idx
  on public.marketing_leads (converted_company_id);

alter table public.marketing_leads enable row level security;

drop policy if exists "Staff sieht Marketing-Leads" on public.marketing_leads;
create policy "Staff sieht Marketing-Leads" on public.marketing_leads
  for select
  to authenticated
  using ((select public.is_awg_staff()));

drop policy if exists "Staff bearbeitet Marketing-Leads" on public.marketing_leads;
create policy "Staff bearbeitet Marketing-Leads" on public.marketing_leads
  for update
  to authenticated
  using ((select public.is_awg_staff()))
  with check ((select public.is_awg_staff()));

drop policy if exists "Staff löscht Marketing-Leads" on public.marketing_leads;
create policy "Staff löscht Marketing-Leads" on public.marketing_leads
  for delete
  to authenticated
  using ((select public.is_awg_staff()));

-- Keine INSERT-Policy: anon und normale Clients können keine Leads schreiben.
revoke all on table public.marketing_leads from public;
revoke all on table public.marketing_leads from anon;
revoke all on table public.marketing_leads from authenticated;
grant select, update, delete on table public.marketing_leads to authenticated;
grant all on table public.marketing_leads to service_role;
