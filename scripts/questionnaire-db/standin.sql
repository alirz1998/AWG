-- Lokale Stand-in-Datenbank für Fragebogen-Sperre. Keine echten Kundendaten.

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

grant usage on schema public to authenticated, anon, service_role;
grant usage on schema auth to authenticated, anon, service_role;
grant execute on function auth.uid() to authenticated, anon, service_role;

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  company_id uuid,
  service_type text not null default 'social_media',
  status text not null default 'aktiv',
  created_at timestamptz not null default now()
);

create table if not exists public.user_project_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  project_id uuid references public.projects(id) on delete cascade,
  role text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.questionnaire_responses (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  section text not null,
  question_key text not null,
  answer text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (project_id, question_key)
);

alter table public.projects enable row level security;
alter table public.user_project_roles enable row level security;
alter table public.questionnaire_responses enable row level security;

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

drop policy if exists "Nutzer sehen nur eigene Projekte" on public.projects;
create policy "Nutzer sehen nur eigene Projekte" on public.projects
  for select using (has_project_access(id) or is_awg_staff());

drop policy if exists "Nutzer sehen eigene Rollen" on public.user_project_roles;
create policy "Nutzer sehen eigene Rollen" on public.user_project_roles
  for select using (user_id = auth.uid() or is_awg_staff());

drop policy if exists "Nutzer sehen eigene Fragebogen-Antworten" on public.questionnaire_responses;
create policy "Nutzer sehen eigene Fragebogen-Antworten" on public.questionnaire_responses
  for select using (has_project_access(project_id) or is_awg_staff());

drop policy if exists "Nutzer schreiben eigene Fragebogen-Antworten" on public.questionnaire_responses;
create policy "Nutzer schreiben eigene Fragebogen-Antworten" on public.questionnaire_responses
  for insert with check (has_project_access(project_id) or is_awg_staff());

drop policy if exists "Nutzer aktualisieren eigene Fragebogen-Antworten" on public.questionnaire_responses;
create policy "Nutzer aktualisieren eigene Fragebogen-Antworten" on public.questionnaire_responses
  for update using (has_project_access(project_id) or is_awg_staff());

grant select, insert, update, delete on public.projects to authenticated, service_role;
grant select, insert, update, delete on public.user_project_roles to authenticated, service_role;
grant select, insert, update, delete on public.questionnaire_responses to authenticated, service_role;
grant execute on function public.is_awg_staff() to authenticated, service_role;
grant execute on function public.has_project_access(uuid) to authenticated, service_role;

insert into auth.users (id, email) values
  ('11111111-1111-4111-8111-111111111111', 'kunde@example.test'),
  ('22222222-2222-4222-8222-222222222222', 'staff@example.test'),
  ('33333333-3333-4333-8333-333333333333', 'fremd@example.test')
on conflict (id) do nothing;

insert into public.projects (id, service_type) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'social_media'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'webdesign')
on conflict (id) do nothing;

insert into public.user_project_roles (user_id, project_id, role) values
  ('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'inhaber'),
  ('22222222-2222-4222-8222-222222222222', null, 'awg_team'),
  ('33333333-3333-4333-8333-333333333333', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'inhaber');

insert into public.questionnaire_responses (project_id, section, question_key, answer)
select
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  'geschaeft_angebot',
  key,
  '{"choice":"x","zusatz":""}'
from unnest(array[
  'fokus_angebot',
  'auftragswert',
  'kundenquelle',
  'wunschkunde',
  'kaufausloeser',
  'einwaende',
  'wettbewerb_unterschied',
  'beweise',
  'tonalitaet_nogos',
  'kamera_gesicht',
  'material_kanaele',
  'ziel_90_tage'
]) as key
on conflict (project_id, question_key) do nothing;
