-- Migration: Roles & Permissions V1 + Brand-Kit V1
-- Im Supabase SQL Editor ausführen.
-- Additiv und idempotent: keine Tabellen, Spalten oder bestehenden Daten werden gelöscht.
-- Neue Enum-Werte dürfen in derselben Transaktion noch nicht als Enum-Literal
-- verwendet werden. Deshalb vergleichen die Policies die Rolle als Text.
-- Diese Datei wird nicht automatisch gegen die Live-Datenbank ausgeführt.

alter type public.user_role add value if not exists 'buchhaltung';
alter type public.user_role add value if not exists 'buchhaltung_kunde';

create table if not exists public.brand_kits (
  company_id uuid primary key references public.companies (id) on delete cascade,
  colors jsonb not null default '[]'::jsonb,
  primary_font text,
  secondary_font text,
  font_notes text,
  guidelines text,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null,
  constraint brand_kits_colors_array check (jsonb_typeof(colors) = 'array'),
  constraint brand_kits_primary_font_len check (primary_font is null or char_length(primary_font) between 1 and 120),
  constraint brand_kits_secondary_font_len check (secondary_font is null or char_length(secondary_font) between 1 and 120),
  constraint brand_kits_font_notes_len check (font_notes is null or char_length(font_notes) <= 1000),
  constraint brand_kits_guidelines_len check (guidelines is null or char_length(guidelines) <= 4000)
);

create table if not exists public.brand_kit_assets (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  title text not null,
  kind text not null default 'logo',
  file_path text not null,
  mime_type text,
  uploaded_by uuid references auth.users (id) on delete set null,
  uploaded_at timestamptz not null default now(),
  constraint brand_kit_assets_title_len check (char_length(title) between 1 and 160),
  constraint brand_kit_assets_kind_value check (kind in ('logo', 'photo', 'template', 'other')),
  constraint brand_kit_assets_path_prefix check (file_path like 'brand-kit/%')
);

create index if not exists brand_kit_assets_company_uploaded_idx
  on public.brand_kit_assets (company_id, uploaded_at desc);

alter table public.brand_kits enable row level security;
alter table public.brand_kit_assets enable row level security;

create or replace function public.is_awg_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.user_project_roles
    where user_id = (select auth.uid())
      and role::text = 'awg_admin'
  );
$$;

create or replace function public.can_read_brand_kit(p_company_id uuid)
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
        and upr.role::text in ('geschaeftsfuehrer', 'inhaber', 'marketingabteilung', 'ansprechperson')
    );
$$;

revoke all on function public.is_awg_admin() from public;
revoke all on function public.can_read_brand_kit(uuid) from public;
grant execute on function public.is_awg_admin() to authenticated;
grant execute on function public.can_read_brand_kit(uuid) to authenticated;

drop policy if exists "Brand-Kit lesen" on public.brand_kits;
create policy "Brand-Kit lesen" on public.brand_kits
  for select
  to authenticated
  using ((select public.can_read_brand_kit(company_id)));

drop policy if exists "Brand-Kit anlegen" on public.brand_kits;
create policy "Brand-Kit anlegen" on public.brand_kits
  for insert
  to authenticated
  with check ((select public.is_awg_staff()));

drop policy if exists "Brand-Kit aktualisieren" on public.brand_kits;
create policy "Brand-Kit aktualisieren" on public.brand_kits
  for update
  to authenticated
  using ((select public.is_awg_staff()))
  with check ((select public.is_awg_staff()));

drop policy if exists "Brand-Kit löschen" on public.brand_kits;
create policy "Brand-Kit löschen" on public.brand_kits
  for delete
  to authenticated
  using ((select public.is_awg_staff()));

drop policy if exists "Brand-Kit-Dateien lesen" on public.brand_kit_assets;
create policy "Brand-Kit-Dateien lesen" on public.brand_kit_assets
  for select
  to authenticated
  using ((select public.can_read_brand_kit(company_id)));

drop policy if exists "Brand-Kit-Dateien anlegen" on public.brand_kit_assets;
create policy "Brand-Kit-Dateien anlegen" on public.brand_kit_assets
  for insert
  to authenticated
  with check ((select public.is_awg_staff()));

drop policy if exists "Brand-Kit-Dateien aktualisieren" on public.brand_kit_assets;
create policy "Brand-Kit-Dateien aktualisieren" on public.brand_kit_assets
  for update
  to authenticated
  using ((select public.is_awg_staff()))
  with check ((select public.is_awg_staff()));

drop policy if exists "Brand-Kit-Dateien löschen" on public.brand_kit_assets;
create policy "Brand-Kit-Dateien löschen" on public.brand_kit_assets
  for delete
  to authenticated
  using ((select public.is_awg_staff()));

revoke all on table public.brand_kits from public;
revoke all on table public.brand_kits from anon;
revoke all on table public.brand_kits from authenticated;
grant select, insert, update, delete on table public.brand_kits to authenticated;
grant all on table public.brand_kits to service_role;

revoke all on table public.brand_kit_assets from public;
revoke all on table public.brand_kit_assets from anon;
revoke all on table public.brand_kit_assets from authenticated;
grant select, insert, update, delete on table public.brand_kit_assets to authenticated;
grant all on table public.brand_kit_assets to service_role;

-- Bestehende Storage-Policy castet den ersten Ordner immer auf uuid.
-- Brand-Kit-Pfade beginnen mit brand-kit/, deshalb wird der Cast abgesichert.
drop policy if exists "Nutzer sehen eigene Dokumente im Storage" on storage.objects;
create policy "Nutzer sehen eigene Dokumente im Storage" on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'documents'
    and (
      (select public.is_awg_staff())
      or (
        (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        and public.has_project_access(((storage.foldername(name))[1])::uuid)
      )
    )
  );

drop policy if exists "Brand-Kit-Dateien im Storage sehen" on storage.objects;
create policy "Brand-Kit-Dateien im Storage sehen" on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'documents'
    and (storage.foldername(name))[1] = 'brand-kit'
    and public.can_read_brand_kit(((storage.foldername(name))[2])::uuid)
  );

drop policy if exists "Staff lädt Brand-Kit-Dateien hoch" on storage.objects;
create policy "Staff lädt Brand-Kit-Dateien hoch" on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'documents'
    and (storage.foldername(name))[1] = 'brand-kit'
    and (select public.is_awg_staff())
  );

drop policy if exists "Staff löscht Brand-Kit-Dateien im Storage" on storage.objects;
create policy "Staff löscht Brand-Kit-Dateien im Storage" on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'documents'
    and (storage.foldername(name))[1] = 'brand-kit'
    and (select public.is_awg_staff())
  );

drop policy if exists "Admin ändert Team-Rollen" on public.user_project_roles;
create policy "Admin ändert Team-Rollen" on public.user_project_roles
  for update
  to authenticated
  using ((select public.is_awg_admin()) and project_id is null)
  with check ((select public.is_awg_admin()) and project_id is null);

comment on table public.brand_kits is
  'Brand-Kit je Firma: Farben, Schriften und kurze Guidelines. Kunden lesen nur die eigene Firma.';
comment on table public.brand_kit_assets is
  'Downloadbare Brand-Kit-Dateien im privaten documents-Bucket unter brand-kit/<company_id>/.';
