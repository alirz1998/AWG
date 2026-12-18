-- Migration: Kundenfreigabe für den Content-Kalender
-- Im Supabase SQL Editor ausführen (nach den bestehenden migration_*.sql).
--
-- Speichert nur die Entscheidung im Kundenportal. Es wird nichts an Metricool
-- geschrieben. Idempotent: erneutes Ausführen legt die Tabelle nicht doppelt an
-- und setzt die Policies neu.
-- Diese Datei wird nicht automatisch gegen die Live-Datenbank ausgeführt.

create table if not exists public.content_approvals (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  post_key text not null,
  status text not null,
  comment text,
  updated_by uuid references auth.users (id) on delete set null,
  updated_by_name text,
  updated_at timestamptz not null default now(),
  constraint content_approvals_company_post_key unique (company_id, post_key),
  constraint content_approvals_status_value check (status in ('pending', 'approved', 'changes_requested', 'rejected')),
  constraint content_approvals_comment_len check (comment is null or char_length(comment) <= 1000),
  constraint content_approvals_post_key_len check (char_length(post_key) between 1 and 200),
  constraint content_approvals_updated_by_name_len check (
    updated_by_name is null or char_length(updated_by_name) between 1 and 120
  )
);

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'content_approvals_company_post_key'
      and conrelid = 'public.content_approvals'::regclass
  ) then
    alter table public.content_approvals
      add constraint content_approvals_company_post_key unique (company_id, post_key);
  end if;
end $$;

alter table public.content_approvals drop constraint if exists content_approvals_status_value;
alter table public.content_approvals
  add constraint content_approvals_status_value
  check (status in ('pending', 'approved', 'changes_requested', 'rejected'));

alter table public.content_approvals drop constraint if exists content_approvals_comment_len;
alter table public.content_approvals
  add constraint content_approvals_comment_len
  check (comment is null or char_length(comment) <= 1000);

create index if not exists content_approvals_company_updated_idx
  on public.content_approvals (company_id, updated_at desc);

alter table public.content_approvals enable row level security;

-- Firmenzuordnung wie bei companies: ein Kunde sieht die Firma nur über ein
-- Projekt, für das public.has_project_access gilt. AWG-Team über public.is_awg_staff().
drop policy if exists "Freigaben lesen" on public.content_approvals;
create policy "Freigaben lesen" on public.content_approvals
  for select
  to authenticated
  using (
    (select public.is_awg_staff())
    or exists (
      select 1
      from public.projects
      where projects.company_id = content_approvals.company_id
        and public.has_project_access(projects.id)
    )
  );

drop policy if exists "Freigaben anlegen" on public.content_approvals;
create policy "Freigaben anlegen" on public.content_approvals
  for insert
  to authenticated
  with check (
    updated_by = (select auth.uid())
    and (
      (select public.is_awg_staff())
      or exists (
        select 1
        from public.projects
        where projects.company_id = content_approvals.company_id
          and public.has_project_access(projects.id)
      )
    )
  );

drop policy if exists "Freigaben aktualisieren" on public.content_approvals;
create policy "Freigaben aktualisieren" on public.content_approvals
  for update
  to authenticated
  using (
    (select public.is_awg_staff())
    or exists (
      select 1
      from public.projects
      where projects.company_id = content_approvals.company_id
        and public.has_project_access(projects.id)
    )
  )
  with check (
    updated_by = (select auth.uid())
    and (
      (select public.is_awg_staff())
      or exists (
        select 1
        from public.projects
        where projects.company_id = content_approvals.company_id
          and public.has_project_access(projects.id)
      )
    )
  );

revoke all on table public.content_approvals from public;
revoke all on table public.content_approvals from anon;
revoke all on table public.content_approvals from authenticated;
grant select, insert, update on table public.content_approvals to authenticated;
grant all on table public.content_approvals to service_role;

comment on table public.content_approvals is
  'Kundenfreigabe je Metricool-Beitrag. Nur Portal-Daten, kein Schreibzugriff auf Metricool.';
