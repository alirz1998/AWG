-- Migration: Kunden-Onboarding und Team-Tour
-- Im Supabase SQL Editor ausführen.
-- Additiv und wiederholbar: keine Tabellen, Spalten oder bestehenden Daten werden gelöscht.
-- Bestehende Firmen bekommen keine Kundennummer durch diese Datei.
-- Die App bleibt ohne diese Migration lauffähig.
-- Diese Datei wird nicht automatisch gegen eine gehostete Datenbank ausgeführt.

alter table public.invitations
  add column if not exists contracts_confirmed_at timestamptz;
alter table public.invitations
  add column if not exists contracts_confirmed_by uuid references auth.users (id) on delete set null;

alter table public.companies
  add column if not exists logo_path text;

create table if not exists public.company_onboarding (
  company_id uuid primary key references public.companies (id) on delete cascade,
  contact_first_name text,
  contact_last_name text,
  logo_path text,
  profile_completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint company_onboarding_contact_first_len
    check (contact_first_name is null or char_length(contact_first_name) between 1 and 80),
  constraint company_onboarding_contact_last_len
    check (contact_last_name is null or char_length(contact_last_name) between 1 and 80)
);

create table if not exists public.user_onboarding (
  user_id uuid primary key references auth.users (id) on delete cascade,
  kind text not null,
  company_id uuid references public.companies (id) on delete cascade,
  status text not null default 'pending',
  step text not null default 'profile',
  tour_index integer not null default 0,
  started_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  finished_at timestamptz,
  constraint user_onboarding_kind_value check (kind in ('customer', 'team')),
  constraint user_onboarding_status_value check (status in ('pending', 'in_progress', 'done', 'skipped')),
  constraint user_onboarding_step_value check (step in ('profile', 'tour', 'first_task', 'done')),
  constraint user_onboarding_tour_index_value check (tour_index >= 0),
  constraint user_onboarding_kind_company check (
    (kind = 'customer' and company_id is not null)
    or (kind = 'team' and company_id is null)
  )
);

create index if not exists user_onboarding_company_idx
  on public.user_onboarding (company_id);

alter table public.company_onboarding enable row level security;
alter table public.user_onboarding enable row level security;

alter table public.user_onboarding
  add column if not exists document_viewed_at timestamptz;
alter table public.user_onboarding
  add column if not exists meeting_viewed_at timestamptz;

alter table public.company_onboarding
  add column if not exists moodboard_url text;
alter table public.company_onboarding
  add column if not exists moodboard_path text;

create or replace function public.has_company_access(p_company_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    public.is_awg_staff()
    or exists (
      select 1
      from public.user_project_roles upr
      join public.projects p on p.id = upr.project_id
      where upr.user_id = (select auth.uid())
        and p.company_id = p_company_id
    );
$$;

create or replace function public.vienna_kundennummer(p_at timestamptz default now())
returns text
language sql
stable
as $$
  select to_char((p_at at time zone 'Europe/Vienna'), 'DDMMYYYY');
$$;

create or replace function public.enforce_customer_invite_contracts()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.project_id is not null then
    if new.contracts_confirmed_at is null then
      raise exception 'Für Kundeneinladungen muss bestätigt sein, dass Vertrag und AVV unterschrieben sind.';
    end if;
    if auth.uid() is not null then
      new.contracts_confirmed_by := auth.uid();
    end if;
    if new.contracts_confirmed_by is null then
      raise exception 'Die Bestätigung braucht die angemeldete Person.';
    end if;
  else
    new.contracts_confirmed_at := null;
    new.contracts_confirmed_by := null;
  end if;
  return new;
end;
$$;

drop trigger if exists invitations_require_contracts on public.invitations;
create trigger invitations_require_contracts
  before insert on public.invitations
  for each row
  execute procedure public.enforce_customer_invite_contracts();

create or replace function public.protect_company_kundennummer()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.kundennummer is distinct from old.kundennummer then
    if current_setting('awg.allow_kundennummer', true) is distinct from '1'
      and auth.uid() is not null
      and not public.is_awg_staff() then
      raise exception 'Die Kundennummer kann nicht geändert werden.';
    end if;
  end if;
  if new.logo_path is distinct from old.logo_path then
    if auth.uid() is not null
      and not public.is_awg_staff()
      and not public.has_company_access(old.id) then
      raise exception 'Das Logo kann nicht geändert werden.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists companies_protect_kundennummer on public.companies;
create trigger companies_protect_kundennummer
  before update on public.companies
  for each row
  execute procedure public.protect_company_kundennummer();

create or replace function public.protect_user_onboarding_keys()
returns trigger
language plpgsql
as $$
begin
  if new.user_id is distinct from old.user_id
    or new.kind is distinct from old.kind
    or new.company_id is distinct from old.company_id then
    raise exception 'Onboarding-Zuordnung kann nicht geändert werden.';
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists user_onboarding_protect_keys on public.user_onboarding;
create trigger user_onboarding_protect_keys
  before update on public.user_onboarding
  for each row
  execute procedure public.protect_user_onboarding_keys();

create or replace function public.assign_company_kundennummer(p_company_id uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_existing text;
  v_number text;
  v_allowed boolean;
begin
  if p_company_id is null then
    return null;
  end if;

  v_allowed := public.is_awg_staff() or public.has_company_access(p_company_id);
  if not v_allowed then
    raise exception 'Keine Berechtigung.';
  end if;

  -- Nur Firmen im neuen Onboarding. Bestehende Firmen bleiben unverändert.
  if not exists (
    select 1 from public.company_onboarding where company_id = p_company_id
  ) then
    select kundennummer into v_existing from public.companies where id = p_company_id;
    return v_existing;
  end if;

  select kundennummer into v_existing
  from public.companies
  where id = p_company_id
  for update;

  if v_existing is not null and length(trim(v_existing)) > 0 then
    return v_existing;
  end if;

  v_number := public.vienna_kundennummer(now());
  perform set_config('awg.allow_kundennummer', '1', true);

  update public.companies
  set kundennummer = v_number
  where id = p_company_id
    and (kundennummer is null or length(trim(kundennummer)) = 0);

  select kundennummer into v_existing
  from public.companies
  where id = p_company_id;

  return v_existing;
end;
$$;

create or replace function public.save_company_logo(p_path text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_company_id uuid;
  v_path text := trim(coalesce(p_path, ''));
begin
  if auth.uid() is null then
    raise exception 'Nicht angemeldet.';
  end if;

  select company_id into v_company_id
  from public.user_onboarding
  where user_id = auth.uid()
    and kind = 'customer';

  if v_company_id is null then
    select p.company_id into v_company_id
    from public.user_project_roles upr
    join public.projects p on p.id = upr.project_id
    where upr.user_id = auth.uid()
    limit 1;
  end if;

  if v_company_id is null or not public.has_company_access(v_company_id) then
    raise exception 'Keine Berechtigung.';
  end if;
  if v_path not like ('company-logo/' || v_company_id::text || '/%') then
    raise exception 'Ungültiger Logo-Pfad.';
  end if;

  update public.companies
  set logo_path = v_path
  where id = v_company_id;

  insert into public.company_onboarding (company_id, logo_path, updated_at)
  values (v_company_id, v_path, now())
  on conflict (company_id) do update
    set logo_path = excluded.logo_path,
        updated_at = now();
end;
$$;

create or replace function public.save_onboarding_profile(
  p_company_name text,
  p_contact_first_name text,
  p_contact_last_name text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_company_id uuid;
  v_name text := trim(coalesce(p_company_name, ''));
  v_first text := trim(coalesce(p_contact_first_name, ''));
  v_last text := trim(coalesce(p_contact_last_name, ''));
begin
  if auth.uid() is null then
    raise exception 'Nicht angemeldet.';
  end if;
  if char_length(v_name) < 1 or char_length(v_name) > 160 then
    raise exception 'Bitte den Firmennamen angeben.';
  end if;
  if char_length(v_first) < 1 or char_length(v_first) > 80
    or char_length(v_last) < 1 or char_length(v_last) > 80 then
    raise exception 'Bitte die Ansprechperson angeben.';
  end if;

  select company_id into v_company_id
  from public.user_onboarding
  where user_id = auth.uid()
    and kind = 'customer';

  if v_company_id is null or not public.has_company_access(v_company_id) then
    raise exception 'Keine Berechtigung.';
  end if;

  update public.companies
  set name = v_name
  where id = v_company_id;

  insert into public.company_onboarding (
    company_id, contact_first_name, contact_last_name, profile_completed_at, updated_at
  ) values (
    v_company_id, v_first, v_last, now(), now()
  )
  on conflict (company_id) do update
    set contact_first_name = excluded.contact_first_name,
        contact_last_name = excluded.contact_last_name,
        profile_completed_at = coalesce(public.company_onboarding.profile_completed_at, now()),
        updated_at = now();
end;
$$;

drop policy if exists "Eigenes Onboarding lesen" on public.user_onboarding;
create policy "Eigenes Onboarding lesen" on public.user_onboarding
  for select
  to authenticated
  using (user_id = (select auth.uid()) or (select public.is_awg_staff()));

drop policy if exists "Eigenes Onboarding starten" on public.user_onboarding;
create policy "Eigenes Onboarding starten" on public.user_onboarding
  for insert
  to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists "Eigenes Onboarding fortschreiben" on public.user_onboarding;
create policy "Eigenes Onboarding fortschreiben" on public.user_onboarding
  for update
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "Firmen-Onboarding lesen" on public.company_onboarding;
create policy "Firmen-Onboarding lesen" on public.company_onboarding
  for select
  to authenticated
  using ((select public.has_company_access(company_id)));

drop policy if exists "Firmen-Onboarding anlegen" on public.company_onboarding;
create policy "Firmen-Onboarding anlegen" on public.company_onboarding
  for insert
  to authenticated
  with check ((select public.has_company_access(company_id)));

drop policy if exists "Firmen-Onboarding Profil speichern" on public.company_onboarding;
create policy "Firmen-Onboarding Profil speichern" on public.company_onboarding
  for update
  to authenticated
  using ((select public.has_company_access(company_id)))
  with check ((select public.has_company_access(company_id)));

drop policy if exists "Kunden sehen eigenes Firmenlogo im Storage" on storage.objects;
create policy "Kunden sehen eigenes Firmenlogo im Storage" on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'documents'
    and (storage.foldername(name))[1] = 'company-logo'
    and public.has_company_access(((storage.foldername(name))[2])::uuid)
  );

drop policy if exists "Kunden laden eigenes Firmenlogo hoch" on storage.objects;
create policy "Kunden laden eigenes Firmenlogo hoch" on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'documents'
    and (storage.foldername(name))[1] = 'company-logo'
    and public.has_company_access(((storage.foldername(name))[2])::uuid)
  );

drop policy if exists "Kunden ersetzen eigenes Firmenlogo" on storage.objects;
create policy "Kunden ersetzen eigenes Firmenlogo" on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'documents'
    and (storage.foldername(name))[1] = 'company-logo'
    and public.has_company_access(((storage.foldername(name))[2])::uuid)
  )
  with check (
    bucket_id = 'documents'
    and (storage.foldername(name))[1] = 'company-logo'
    and public.has_company_access(((storage.foldername(name))[2])::uuid)
  );

create or replace function public.save_customer_branding(
  p_colors jsonb,
  p_moodboard_url text,
  p_moodboard_path text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_company_id uuid;
  v_url text := nullif(trim(coalesce(p_moodboard_url, '')), '');
  v_path text := nullif(trim(coalesce(p_moodboard_path, '')), '');
begin
  if auth.uid() is null then
    raise exception 'Nicht angemeldet.';
  end if;

  select company_id into v_company_id
  from public.user_onboarding
  where user_id = auth.uid()
    and kind = 'customer';

  if v_company_id is null then
    select p.company_id into v_company_id
    from public.user_project_roles upr
    join public.projects p on p.id = upr.project_id
    where upr.user_id = auth.uid()
    limit 1;
  end if;

  if v_company_id is null or not public.has_company_access(v_company_id) then
    raise exception 'Keine Berechtigung.';
  end if;

  if v_path is not null and v_path not like ('company-moodboard/' || v_company_id::text || '/%') then
    raise exception 'Ungültiger Moodboard-Pfad.';
  end if;

  insert into public.company_onboarding (company_id, moodboard_url, moodboard_path, updated_at)
  values (v_company_id, v_url, v_path, now())
  on conflict (company_id) do update
    set moodboard_url = case
          when p_moodboard_url is null then public.company_onboarding.moodboard_url
          else v_url
        end,
        moodboard_path = coalesce(v_path, public.company_onboarding.moodboard_path),
        updated_at = now();

  if to_regclass('public.brand_kits') is not null
    and p_colors is not null
    and jsonb_typeof(p_colors) = 'array'
    and jsonb_array_length(p_colors) > 0 then
    insert into public.brand_kits (company_id, colors, updated_at, updated_by)
    values (v_company_id, p_colors, now(), auth.uid())
    on conflict (company_id) do update
      set colors = excluded.colors,
          updated_at = now(),
          updated_by = auth.uid();
  end if;
end;
$$;

drop policy if exists "Kunden sehen eigenes Moodboard im Storage" on storage.objects;
create policy "Kunden sehen eigenes Moodboard im Storage" on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'documents'
    and (storage.foldername(name))[1] = 'company-moodboard'
    and public.has_company_access(((storage.foldername(name))[2])::uuid)
  );

drop policy if exists "Kunden laden eigenes Moodboard hoch" on storage.objects;
create policy "Kunden laden eigenes Moodboard hoch" on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'documents'
    and (storage.foldername(name))[1] = 'company-moodboard'
    and public.has_company_access(((storage.foldername(name))[2])::uuid)
  );

revoke all on function public.has_company_access(uuid) from public;
revoke all on function public.vienna_kundennummer(timestamptz) from public;
revoke all on function public.assign_company_kundennummer(uuid) from public;
revoke all on function public.save_onboarding_profile(text, text, text) from public;
revoke all on function public.save_company_logo(text) from public;
revoke all on function public.save_customer_branding(jsonb, text, text) from public;
grant execute on function public.has_company_access(uuid) to authenticated;
grant execute on function public.vienna_kundennummer(timestamptz) to authenticated;
grant execute on function public.assign_company_kundennummer(uuid) to authenticated;
grant execute on function public.save_onboarding_profile(text, text, text) to authenticated;
grant execute on function public.save_company_logo(text) to authenticated;
grant execute on function public.save_customer_branding(jsonb, text, text) to authenticated;

revoke all on table public.company_onboarding from public;
revoke all on table public.company_onboarding from anon;
revoke all on table public.user_onboarding from public;
revoke all on table public.user_onboarding from anon;
grant select, insert, update on table public.company_onboarding to authenticated;
grant select, insert, update on table public.user_onboarding to authenticated;
grant all on table public.company_onboarding to service_role;
grant all on table public.user_onboarding to service_role;

comment on table public.user_onboarding is
  'Fortschritt der Einfuehrung je Person. Fehlt die Zeile, gilt die Person als bereits aktiv.';
comment on table public.company_onboarding is
  'Onboarding-Profil der Firma. Die Kundennummer bleibt auf companies und wird nicht nachgetragen.';
comment on column public.invitations.contracts_confirmed_at is
  'Zeitpunkt der Bestaetigung, dass Vertrag und AVV unterschrieben sind. Kein Vertragsdokument.';
comment on column public.invitations.contracts_confirmed_by is
  'Wer Vertrag und AVV bei der Kundeneinladung bestaetigt hat.';
