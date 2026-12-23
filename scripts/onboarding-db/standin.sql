-- Lokale Stand-in-Datenbank für Onboarding-Tests. Keine echten Kundendaten.

create extension if not exists pgcrypto;

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then
    create role authenticated nologin;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'anon') then
    create role anon nologin;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then
    create role service_role nologin;
  end if;
end
$$;

create schema if not exists auth;
create table if not exists auth.users (
  id uuid primary key,
  email text
);

create or replace function auth.uid()
returns uuid
language sql
stable
as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid;
$$;

create schema if not exists storage;
create table if not exists storage.objects (
  id uuid primary key default gen_random_uuid(),
  bucket_id text,
  name text
);
alter table storage.objects enable row level security;

create or replace function storage.foldername(name text)
returns text[]
language sql
immutable
as $$
  select string_to_array(name, '/');
$$;

grant usage on schema public to authenticated, anon, service_role;
grant usage on schema auth to authenticated, anon, service_role;
grant usage on schema storage to authenticated, anon, service_role;
grant execute on function auth.uid() to authenticated, anon, service_role;
grant execute on function storage.foldername(text) to authenticated, anon, service_role;
grant select, insert, update, delete on storage.objects to authenticated, service_role;

create table if not exists public.companies (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  branche text,
  kundennummer text,
  created_at timestamptz not null default now()
);

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  service_type text not null,
  status text not null default 'onboarding',
  created_at timestamptz not null default now()
);

create table if not exists public.user_project_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  project_id uuid references public.projects(id) on delete cascade,
  role text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.invitations (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  company_id uuid references public.companies(id) on delete cascade,
  project_id uuid references public.projects(id) on delete cascade,
  role text not null,
  token uuid not null default gen_random_uuid(),
  status text not null default 'offen',
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '14 days')
);

alter table public.companies enable row level security;
alter table public.projects enable row level security;
alter table public.user_project_roles enable row level security;
alter table public.invitations enable row level security;

create or replace function public.is_awg_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.user_project_roles
    where user_id = auth.uid()
      and role in ('awg_team', 'awg_admin')
  );
$$;

create or replace function public.has_project_access(p_project_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.user_project_roles
    where project_id = p_project_id
      and user_id = auth.uid()
  );
$$;

drop policy if exists "Nutzer sehen nur eigene Firma" on public.companies;
create policy "Nutzer sehen nur eigene Firma" on public.companies
  for select using (
    exists (
      select 1 from public.projects
      where projects.company_id = companies.id
        and (has_project_access(projects.id) or is_awg_staff())
    )
  );

drop policy if exists "Staff bearbeitet Firmen" on public.companies;
create policy "Staff bearbeitet Firmen" on public.companies
  for update using (is_awg_staff()) with check (is_awg_staff());

drop policy if exists "Nutzer sehen nur eigene Projekte" on public.projects;
create policy "Nutzer sehen nur eigene Projekte" on public.projects
  for select using (has_project_access(id) or is_awg_staff());

drop policy if exists "Nutzer sehen eigene Rollen" on public.user_project_roles;
create policy "Nutzer sehen eigene Rollen" on public.user_project_roles
  for select using (user_id = auth.uid() or is_awg_staff());

drop policy if exists "Staff legt Einladungen an" on public.invitations;
create policy "Staff legt Einladungen an" on public.invitations
  for insert with check (is_awg_staff());

drop policy if exists "Staff sieht Einladungen" on public.invitations;
create policy "Staff sieht Einladungen" on public.invitations
  for select using (is_awg_staff());

grant select, insert, update, delete on public.companies to authenticated, service_role;
grant select, insert, update, delete on public.projects to authenticated, service_role;
grant select, insert, update, delete on public.user_project_roles to authenticated, service_role;
grant select, insert, update, delete on public.invitations to authenticated, service_role;
grant execute on function public.is_awg_staff() to authenticated, service_role;
grant execute on function public.has_project_access(uuid) to authenticated, service_role;
