-- AWG LIVE: komplettes Schema für ein frisches Supabase-Projekt.
-- Im SQL Editor einmal komplett einfügen und ausführen.
-- Keine Kunden-, Test- oder Demodaten. Keine Schlüssel im Klartext.
--
-- Quellen (Endstand auf main):
--   supabase/schema.sql
--   supabase/migration_*.sql
--   supabase/migrations/roles_permissions_brand_kit.sql
--   supabase/migrations/create_content_approvals.sql
--   supabase/migrations/notifications_and_push.sql
--
-- Zusätzlich gegenüber den Einzeldateien, damit die App auf einer leeren
-- Datenbank läuft und Mandanten getrennt bleiben:
--   * RLS auf invitations (fehlte in allen Repo-Dateien)
--   * UPDATE-Policy auf invoices (App ändert Titel und Datei)
--   * WITH CHECK auf Fragebogen-Updates
--   * Buchhaltungsrolle darf eigene Rechnungen anlegen und hochladen
--   * Vault-Schlüssel wird in der Datenbank erzeugt, falls er fehlt
--   * eindeutige Tokens, Grants ohne anon, Buckets privat
--
-- Idempotent genug für einen zweiten Lauf auf derselben leeren LIVE-DB.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Typen
-- ---------------------------------------------------------------------------

do $$
begin
  if not exists (select 1 from pg_type t join pg_namespace n on n.oid = t.typnamespace where n.nspname = 'public' and t.typname = 'user_role') then
    create type public.user_role as enum (
      'geschaeftsfuehrer',
      'inhaber',
      'marketingabteilung',
      'ansprechperson',
      'awg_team',
      'awg_admin'
    );
  end if;
end $$;

alter type public.user_role add value if not exists 'buchhaltung';
alter type public.user_role add value if not exists 'buchhaltung_kunde';

do $$
begin
  if not exists (select 1 from pg_type t join pg_namespace n on n.oid = t.typnamespace where n.nspname = 'public' and t.typname = 'service_type') then
    create type public.service_type as enum (
      'social_media',
      'webdesign',
      'druckprodukte',
      'grafikdesign',
      'foto_video'
    );
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Tabellen
-- ---------------------------------------------------------------------------

create table if not exists public.companies (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  branche text,
  created_at timestamptz not null default now(),
  kundennummer text,
  metricool_blog_id text
);

alter table public.companies add column if not exists kundennummer text;
alter table public.companies add column if not exists metricool_blog_id text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'companies_metricool_blog_id_format'
      and conrelid = 'public.companies'::regclass
  ) then
    alter table public.companies
      add constraint companies_metricool_blog_id_format
      check (
        metricool_blog_id is null
        or metricool_blog_id ~ '^[A-Za-z0-9]{1,64}$'
      );
  end if;
end $$;

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  service_type public.service_type not null,
  status text not null default 'onboarding',
  created_at timestamptz not null default now()
);

create table if not exists public.user_project_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  project_id uuid references public.projects(id) on delete cascade,
  role public.user_role not null,
  created_at timestamptz not null default now()
);

alter table public.user_project_roles alter column project_id drop not null;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'user_project_roles_user_id_project_id_key'
      and conrelid = 'public.user_project_roles'::regclass
  ) then
    alter table public.user_project_roles
      add constraint user_project_roles_user_id_project_id_key unique (user_id, project_id);
  end if;
end $$;

create unique index if not exists user_project_roles_staff_user_uidx
  on public.user_project_roles (user_id)
  where project_id is null;

create table if not exists public.invitations (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  company_id uuid references public.companies(id) on delete cascade,
  project_id uuid references public.projects(id) on delete cascade,
  role public.user_role not null,
  token uuid not null default gen_random_uuid(),
  status text not null default 'offen',
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '14 days')
);

alter table public.invitations alter column company_id drop not null;
alter table public.invitations alter column project_id drop not null;

create unique index if not exists invitations_token_uidx on public.invitations (token);

create table if not exists public.credentials (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  platform_name text not null,
  login text,
  encrypted_password bytea,
  notes text,
  created_at timestamptz not null default now()
);

-- Falls eine ältere Text-Spalte existiert, nicht still umbauen: LIVE startet leer.
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'credentials'
      and column_name = 'encrypted_password' and data_type = 'text'
  ) then
    raise exception 'credentials.encrypted_password ist text. Diese LIVE-Datei ist nur für eine leere neue Datenbank.';
  end if;
end $$;

alter table public.credentials drop column if exists password_plaintext_backup;

create table if not exists public.questionnaire_responses (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  section text not null,
  question_key text not null,
  answer text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'questionnaire_responses_project_question_unique'
      and conrelid = 'public.questionnaire_responses'::regclass
  ) then
    alter table public.questionnaire_responses
      add constraint questionnaire_responses_project_question_unique unique (project_id, question_key);
  end if;
end $$;

create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  doc_type text not null,
  file_url text not null,
  uploaded_at timestamptz not null default now()
);

create table if not exists public.deadlines (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  title text not null,
  due_date date not null,
  created_at timestamptz not null default now()
);

create table if not exists public.calendar_entries (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  title text not null,
  scheduled_at timestamptz not null,
  notes text,
  created_at timestamptz not null default now(),
  file_url text,
  scheduled_end timestamptz
);

alter table public.calendar_entries add column if not exists file_url text;
alter table public.calendar_entries add column if not exists scheduled_end timestamptz;

create table if not exists public.calendar_feed_tokens (
  user_id uuid primary key references auth.users(id) on delete cascade,
  token uuid not null default gen_random_uuid(),
  created_at timestamptz not null default now()
);

create unique index if not exists calendar_feed_tokens_token_uidx
  on public.calendar_feed_tokens (token);

create table if not exists public.links (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  title text not null,
  url text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.meetings (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  title text not null,
  meeting_date timestamptz not null,
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  uploaded_by uuid not null references auth.users(id) on delete cascade,
  invoice_date date not null,
  file_url text not null,
  created_at timestamptz not null default now(),
  title text
);

alter table public.invoices add column if not exists title text;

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

create index if not exists content_approvals_company_updated_idx
  on public.content_approvals (company_id, updated_at desc);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  type text not null,
  title text not null,
  body text,
  href text,
  metadata jsonb not null default '{}'::jsonb,
  dedupe_key text,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  constraint notifications_type_len check (char_length(type) between 1 and 80),
  constraint notifications_title_len check (char_length(title) between 1 and 160),
  constraint notifications_body_len check (body is null or char_length(body) <= 500),
  constraint notifications_href_len check (href is null or char_length(href) between 1 and 400),
  constraint notifications_dedupe_key_len check (
    dedupe_key is null or char_length(dedupe_key) between 1 and 240
  ),
  constraint notifications_metadata_object check (jsonb_typeof(metadata) = 'object')
);

create index if not exists notifications_user_created_idx
  on public.notifications (user_id, created_at desc);
create index if not exists notifications_user_unread_idx
  on public.notifications (user_id, created_at desc)
  where read_at is null;
create unique index if not exists notifications_user_dedupe_uidx
  on public.notifications (user_id, dedupe_key)
  where dedupe_key is not null;

create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  endpoint text not null,
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint push_subscriptions_endpoint_key unique (endpoint),
  constraint push_subscriptions_endpoint_len check (char_length(endpoint) between 8 and 2048),
  constraint push_subscriptions_p256dh_len check (char_length(p256dh) between 8 and 512),
  constraint push_subscriptions_auth_len check (char_length(auth) between 8 and 512),
  constraint push_subscriptions_user_agent_len check (
    user_agent is null or char_length(user_agent) <= 400
  )
);

create index if not exists push_subscriptions_user_idx
  on public.push_subscriptions (user_id, updated_at desc);

-- ---------------------------------------------------------------------------
-- Vault-Schlüssel für Zugangsdaten. Wird nur erzeugt, nie ausgegeben.
-- ---------------------------------------------------------------------------

do $$
begin
  if not exists (
    select 1 from vault.decrypted_secrets where name = 'credentials_encryption_key'
  ) then
    perform vault.create_secret(
      encode(gen_random_bytes(32), 'hex'),
      'credentials_encryption_key',
      'AWG Zugangsdaten. Automatisch beim LIVE-Setup erzeugt.'
    );
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Hilfsfunktionen
-- ---------------------------------------------------------------------------

create or replace function public.has_project_access(p_project_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, extensions, pg_temp
as $$
  select exists (
    select 1 from public.user_project_roles
    where project_id = p_project_id
      and user_id = (select auth.uid())
  );
$$;

create or replace function public.is_awg_staff()
returns boolean
language sql
stable
security definer
set search_path = public, extensions, pg_temp
as $$
  select exists (
    select 1 from public.user_project_roles
    where user_id = (select auth.uid())
      and role in ('awg_team', 'awg_admin')
  );
$$;

create or replace function public.is_awg_admin()
returns boolean
language sql
stable
security definer
set search_path = public, extensions, pg_temp
as $$
  select exists (
    select 1
    from public.user_project_roles
    where user_id = (select auth.uid())
      and role::text = 'awg_admin'
  );
$$;

create or replace function public.can_view_all_invoices()
returns boolean
language sql
stable
security definer
set search_path = public, extensions, pg_temp
as $$
  select exists (
    select 1 from public.user_project_roles
    where user_id = (select auth.uid())
      and role::text in ('awg_admin', 'buchhaltung')
  );
$$;

create or replace function public.is_awg_accounting()
returns boolean
language sql
stable
security definer
set search_path = public, extensions, pg_temp
as $$
  select exists (
    select 1 from public.user_project_roles
    where user_id = (select auth.uid())
      and role::text = 'buchhaltung'
      and project_id is null
  );
$$;

create or replace function public.can_read_brand_kit(p_company_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, extensions, pg_temp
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

create or replace function public.get_encryption_key()
returns text
language sql
stable
security definer
set search_path = public, extensions, pg_temp
as $$
  select decrypted_secret from vault.decrypted_secrets
  where name = 'credentials_encryption_key';
$$;

create or replace function public.add_credential(
  p_project_id uuid,
  p_platform_name text,
  p_login text,
  p_password text,
  p_notes text
)
returns void
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
begin
  if not public.is_awg_staff() then
    raise exception 'Keine Berechtigung.';
  end if;

  insert into public.credentials (project_id, platform_name, login, encrypted_password, notes)
  values (
    p_project_id,
    p_platform_name,
    p_login,
    pgp_sym_encrypt(p_password, public.get_encryption_key()),
    p_notes
  );
end;
$$;

drop function if exists public.get_credentials(uuid);

create function public.get_credentials(p_project_id uuid)
returns table (
  id uuid,
  platform_name text,
  login text,
  password text,
  notes text
)
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
begin
  if not (public.has_project_access(p_project_id) or public.is_awg_staff()) then
    raise exception 'Keine Berechtigung.';
  end if;

  return query
    select
      c.id,
      c.platform_name,
      c.login,
      pgp_sym_decrypt(c.encrypted_password, public.get_encryption_key()),
      c.notes
    from public.credentials c
    where c.project_id = p_project_id;
end;
$$;

create or replace function public.delete_credential(p_credential_id uuid)
returns void
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
begin
  if not public.is_awg_staff() then
    raise exception 'Keine Berechtigung.';
  end if;

  delete from public.credentials where id = p_credential_id;
end;
$$;

create or replace function public.accept_invitation(p_token uuid)
returns void
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_invite public.invitations%rowtype;
  v_user_email text;
begin
  select email into v_user_email from auth.users where id = (select auth.uid());

  select * into v_invite from public.invitations
    where token = p_token
      and status = 'offen'
      and expires_at > now();

  if v_invite is null then
    raise exception 'Einladung ist ungültig oder abgelaufen.';
  end if;

  if v_invite.email <> v_user_email then
    raise exception 'Diese Einladung gehört zu einer anderen E-Mail-Adresse.';
  end if;

  insert into public.user_project_roles (user_id, project_id, role)
    values ((select auth.uid()), v_invite.project_id, v_invite.role)
    on conflict (user_id, project_id) do nothing;

  update public.invitations set status = 'angenommen' where id = v_invite.id;
end;
$$;

create or replace function public.notifications_read_at_only()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if new.id is distinct from old.id
     or new.user_id is distinct from old.user_id
     or new.type is distinct from old.type
     or new.title is distinct from old.title
     or new.body is distinct from old.body
     or new.href is distinct from old.href
     or new.metadata is distinct from old.metadata
     or new.dedupe_key is distinct from old.dedupe_key
     or new.created_at is distinct from old.created_at then
    raise exception 'Nur der Lesestatus darf geändert werden.';
  end if;
  return new;
end;
$$;

drop trigger if exists notifications_read_at_only on public.notifications;
create trigger notifications_read_at_only
  before update on public.notifications
  for each row
  execute procedure public.notifications_read_at_only();

create or replace function public.push_subscriptions_touch_updated_at()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists push_subscriptions_touch_updated_at on public.push_subscriptions;
create trigger push_subscriptions_touch_updated_at
  before update on public.push_subscriptions
  for each row
  execute procedure public.push_subscriptions_touch_updated_at();

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------

alter table public.companies enable row level security;
alter table public.projects enable row level security;
alter table public.user_project_roles enable row level security;
alter table public.invitations enable row level security;
alter table public.credentials enable row level security;
alter table public.questionnaire_responses enable row level security;
alter table public.documents enable row level security;
alter table public.deadlines enable row level security;
alter table public.calendar_entries enable row level security;
alter table public.calendar_feed_tokens enable row level security;
alter table public.links enable row level security;
alter table public.meetings enable row level security;
alter table public.invoices enable row level security;
alter table public.marketing_leads enable row level security;
alter table public.brand_kits enable row level security;
alter table public.brand_kit_assets enable row level security;
alter table public.content_approvals enable row level security;
alter table public.notifications enable row level security;
alter table public.push_subscriptions enable row level security;

-- Alte Policy-Namen aus den Einzelmigrationen entfernen, dann neu setzen.
do $$
declare
  r record;
begin
  for r in
    select schemaname, tablename, policyname
    from pg_policies
    where schemaname = 'public'
      and tablename in (
        'companies', 'projects', 'user_project_roles', 'invitations', 'credentials',
        'questionnaire_responses', 'documents', 'deadlines', 'calendar_entries',
        'calendar_feed_tokens', 'links', 'meetings', 'invoices', 'marketing_leads',
        'brand_kits', 'brand_kit_assets', 'content_approvals', 'notifications',
        'push_subscriptions'
      )
  loop
    execute format('drop policy if exists %I on %I.%I', r.policyname, r.schemaname, r.tablename);
  end loop;
end $$;

create policy "Nutzer sehen nur eigene Projekte" on public.projects
  for select to authenticated
  using (public.has_project_access(id) or public.is_awg_staff());
create policy "Staff legt Projekte an" on public.projects
  for insert to authenticated
  with check (public.is_awg_staff());
create policy "Staff bearbeitet Projekte" on public.projects
  for update to authenticated
  using (public.is_awg_staff())
  with check (public.is_awg_staff());
create policy "Staff löscht Projekte" on public.projects
  for delete to authenticated
  using (public.is_awg_staff());

create policy "Nutzer sehen nur eigene Firma" on public.companies
  for select to authenticated
  using (
    exists (
      select 1 from public.projects
      where projects.company_id = companies.id
        and (public.has_project_access(projects.id) or public.is_awg_staff())
    )
  );
create policy "Staff sieht alle Firmen" on public.companies
  for select to authenticated
  using (public.is_awg_staff());
create policy "Staff legt Firmen an" on public.companies
  for insert to authenticated
  with check (public.is_awg_staff());
create policy "Staff bearbeitet Firmen" on public.companies
  for update to authenticated
  using (public.is_awg_staff())
  with check (public.is_awg_staff());
create policy "Staff löscht Firmen" on public.companies
  for delete to authenticated
  using (public.is_awg_staff());

create policy "Nutzer sehen eigene Rollen" on public.user_project_roles
  for select to authenticated
  using (user_id = (select auth.uid()) or public.is_awg_staff());
create policy "Staff vergibt Projekt-Rollen" on public.user_project_roles
  for insert to authenticated
  with check (public.is_awg_staff());
create policy "Admin ändert Team-Rollen" on public.user_project_roles
  for update to authenticated
  using (public.is_awg_admin() and project_id is null)
  with check (public.is_awg_admin() and project_id is null);

create policy "Staff sieht Einladungen" on public.invitations
  for select to authenticated
  using (public.is_awg_staff());
create policy "Staff legt Einladungen an" on public.invitations
  for insert to authenticated
  with check (public.is_awg_staff());
create policy "Staff löscht Einladungen" on public.invitations
  for delete to authenticated
  using (public.is_awg_staff());

-- credentials: kein direkter Tabellenzugriff. Nur RPCs.

create policy "Nutzer sehen eigene Fragebogen-Antworten" on public.questionnaire_responses
  for select to authenticated
  using (public.has_project_access(project_id) or public.is_awg_staff());
create policy "Nutzer schreiben eigene Fragebogen-Antworten" on public.questionnaire_responses
  for insert to authenticated
  with check (public.has_project_access(project_id) or public.is_awg_staff());
create policy "Nutzer aktualisieren eigene Fragebogen-Antworten" on public.questionnaire_responses
  for update to authenticated
  using (public.has_project_access(project_id) or public.is_awg_staff())
  with check (public.has_project_access(project_id) or public.is_awg_staff());

create policy "Nutzer sehen eigene Dokumente" on public.documents
  for select to authenticated
  using (public.has_project_access(project_id) or public.is_awg_staff());
create policy "Staff legt Dokumente an" on public.documents
  for insert to authenticated
  with check (public.is_awg_staff());
create policy "Staff löscht Dokumente" on public.documents
  for delete to authenticated
  using (public.is_awg_staff());

create policy "Nutzer sehen eigene Deadlines" on public.deadlines
  for select to authenticated
  using (public.has_project_access(project_id) or public.is_awg_staff());
create policy "Staff legt Deadlines an" on public.deadlines
  for insert to authenticated
  with check (public.is_awg_staff());
create policy "Staff löscht Deadlines" on public.deadlines
  for delete to authenticated
  using (public.is_awg_staff());

create policy "Nutzer sehen eigene Termine" on public.calendar_entries
  for select to authenticated
  using (public.has_project_access(project_id) or public.is_awg_staff());
create policy "Staff legt Termine an" on public.calendar_entries
  for insert to authenticated
  with check (public.is_awg_staff());
create policy "Staff bearbeitet Termine" on public.calendar_entries
  for update to authenticated
  using (public.is_awg_staff())
  with check (public.is_awg_staff());
create policy "Staff löscht Termine" on public.calendar_entries
  for delete to authenticated
  using (public.is_awg_staff());

create policy "Nutzer sieht eigenen Token" on public.calendar_feed_tokens
  for select to authenticated
  using (user_id = (select auth.uid()));
create policy "Nutzer legt eigenen Token an" on public.calendar_feed_tokens
  for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy "Nutzer sehen eigene Links" on public.links
  for select to authenticated
  using (public.has_project_access(project_id) or public.is_awg_staff());
create policy "Staff legt Links an" on public.links
  for insert to authenticated
  with check (public.is_awg_staff());
create policy "Staff löscht Links" on public.links
  for delete to authenticated
  using (public.is_awg_staff());

create policy "Nutzer sehen eigene Meetings" on public.meetings
  for select to authenticated
  using (public.has_project_access(project_id) or public.is_awg_staff());
create policy "Staff legt Meetings an" on public.meetings
  for insert to authenticated
  with check (public.is_awg_staff());
create policy "Staff bearbeitet Meetings" on public.meetings
  for update to authenticated
  using (public.is_awg_staff())
  with check (public.is_awg_staff());
create policy "Staff löscht Meetings" on public.meetings
  for delete to authenticated
  using (public.is_awg_staff());

create policy "Staff legt eigene Rechnungen an" on public.invoices
  for insert to authenticated
  with check (
    (public.is_awg_staff() or public.is_awg_accounting())
    and uploaded_by = (select auth.uid())
  );
create policy "Rechnungen sehen: eigene oder alle je Rolle" on public.invoices
  for select to authenticated
  using (uploaded_by = (select auth.uid()) or public.can_view_all_invoices());
create policy "Rechnungen bearbeiten: eigene oder Admin/Buchhaltung" on public.invoices
  for update to authenticated
  using (uploaded_by = (select auth.uid()) or public.can_view_all_invoices())
  with check (uploaded_by = (select auth.uid()) or public.can_view_all_invoices());
create policy "Rechnungen löschen: eigene oder Admin/Buchhaltung" on public.invoices
  for delete to authenticated
  using (uploaded_by = (select auth.uid()) or public.can_view_all_invoices());

create policy "Staff sieht Marketing-Leads" on public.marketing_leads
  for select to authenticated
  using ((select public.is_awg_staff()));
create policy "Staff bearbeitet Marketing-Leads" on public.marketing_leads
  for update to authenticated
  using ((select public.is_awg_staff()))
  with check ((select public.is_awg_staff()));
create policy "Staff löscht Marketing-Leads" on public.marketing_leads
  for delete to authenticated
  using ((select public.is_awg_staff()));

create policy "Brand-Kit lesen" on public.brand_kits
  for select to authenticated
  using ((select public.can_read_brand_kit(company_id)));
create policy "Brand-Kit anlegen" on public.brand_kits
  for insert to authenticated
  with check ((select public.is_awg_staff()));
create policy "Brand-Kit aktualisieren" on public.brand_kits
  for update to authenticated
  using ((select public.is_awg_staff()))
  with check ((select public.is_awg_staff()));
create policy "Brand-Kit löschen" on public.brand_kits
  for delete to authenticated
  using ((select public.is_awg_staff()));

create policy "Brand-Kit-Dateien lesen" on public.brand_kit_assets
  for select to authenticated
  using ((select public.can_read_brand_kit(company_id)));
create policy "Brand-Kit-Dateien anlegen" on public.brand_kit_assets
  for insert to authenticated
  with check ((select public.is_awg_staff()));
create policy "Brand-Kit-Dateien aktualisieren" on public.brand_kit_assets
  for update to authenticated
  using ((select public.is_awg_staff()))
  with check ((select public.is_awg_staff()));
create policy "Brand-Kit-Dateien löschen" on public.brand_kit_assets
  for delete to authenticated
  using ((select public.is_awg_staff()));

create policy "Freigaben lesen" on public.content_approvals
  for select to authenticated
  using (
    (select public.is_awg_staff())
    or exists (
      select 1 from public.projects
      where projects.company_id = content_approvals.company_id
        and public.has_project_access(projects.id)
    )
  );
create policy "Freigaben anlegen" on public.content_approvals
  for insert to authenticated
  with check (
    updated_by = (select auth.uid())
    and (
      (select public.is_awg_staff())
      or exists (
        select 1 from public.projects
        where projects.company_id = content_approvals.company_id
          and public.has_project_access(projects.id)
      )
    )
  );
create policy "Freigaben aktualisieren" on public.content_approvals
  for update to authenticated
  using (
    (select public.is_awg_staff())
    or exists (
      select 1 from public.projects
      where projects.company_id = content_approvals.company_id
        and public.has_project_access(projects.id)
    )
  )
  with check (
    updated_by = (select auth.uid())
    and (
      (select public.is_awg_staff())
      or exists (
        select 1 from public.projects
        where projects.company_id = content_approvals.company_id
          and public.has_project_access(projects.id)
      )
    )
  );

create policy "Eigene Benachrichtigungen lesen" on public.notifications
  for select to authenticated
  using (user_id = (select auth.uid()));
create policy "Eigene Benachrichtigungen als gelesen markieren" on public.notifications
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "Eigene Push-Abos lesen" on public.push_subscriptions
  for select to authenticated
  using (user_id = (select auth.uid()));
create policy "Eigene Push-Abos anlegen" on public.push_subscriptions
  for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "Eigene Push-Abos aktualisieren" on public.push_subscriptions
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "Eigene Push-Abos löschen" on public.push_subscriptions
  for delete to authenticated
  using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- Grants: anon sieht nichts. authenticated nur die nötigen Operationen.
-- ---------------------------------------------------------------------------

revoke all on table public.companies from public, anon, authenticated;
revoke all on table public.projects from public, anon, authenticated;
revoke all on table public.user_project_roles from public, anon, authenticated;
revoke all on table public.invitations from public, anon, authenticated;
revoke all on table public.credentials from public, anon, authenticated;
revoke all on table public.questionnaire_responses from public, anon, authenticated;
revoke all on table public.documents from public, anon, authenticated;
revoke all on table public.deadlines from public, anon, authenticated;
revoke all on table public.calendar_entries from public, anon, authenticated;
revoke all on table public.calendar_feed_tokens from public, anon, authenticated;
revoke all on table public.links from public, anon, authenticated;
revoke all on table public.meetings from public, anon, authenticated;
revoke all on table public.invoices from public, anon, authenticated;
revoke all on table public.marketing_leads from public, anon, authenticated;
revoke all on table public.brand_kits from public, anon, authenticated;
revoke all on table public.brand_kit_assets from public, anon, authenticated;
revoke all on table public.content_approvals from public, anon, authenticated;
revoke all on table public.notifications from public, anon, authenticated;
revoke all on table public.push_subscriptions from public, anon, authenticated;

grant select, insert, update, delete on table public.companies to authenticated;
grant select, insert, update, delete on table public.projects to authenticated;
grant select, insert, update on table public.user_project_roles to authenticated;
grant select, insert, delete on table public.invitations to authenticated;
grant select, insert, update on table public.questionnaire_responses to authenticated;
grant select, insert, delete on table public.documents to authenticated;
grant select, insert, delete on table public.deadlines to authenticated;
grant select, insert, update, delete on table public.calendar_entries to authenticated;
grant select, insert on table public.calendar_feed_tokens to authenticated;
grant select, insert, delete on table public.links to authenticated;
grant select, insert, update, delete on table public.meetings to authenticated;
grant select, insert, update, delete on table public.invoices to authenticated;
grant select, update, delete on table public.marketing_leads to authenticated;
grant select, insert, update, delete on table public.brand_kits to authenticated;
grant select, insert, update, delete on table public.brand_kit_assets to authenticated;
grant select, insert, update on table public.content_approvals to authenticated;
grant select, update on table public.notifications to authenticated;
grant select, insert, update, delete on table public.push_subscriptions to authenticated;

grant all on table public.companies to service_role;
grant all on table public.projects to service_role;
grant all on table public.user_project_roles to service_role;
grant all on table public.invitations to service_role;
grant all on table public.credentials to service_role;
grant all on table public.questionnaire_responses to service_role;
grant all on table public.documents to service_role;
grant all on table public.deadlines to service_role;
grant all on table public.calendar_entries to service_role;
grant all on table public.calendar_feed_tokens to service_role;
grant all on table public.links to service_role;
grant all on table public.meetings to service_role;
grant all on table public.invoices to service_role;
grant all on table public.marketing_leads to service_role;
grant all on table public.brand_kits to service_role;
grant all on table public.brand_kit_assets to service_role;
grant all on table public.content_approvals to service_role;
grant all on table public.notifications to service_role;
grant all on table public.push_subscriptions to service_role;

revoke all on function public.get_encryption_key() from public, anon, authenticated;
revoke all on function public.accept_invitation(uuid) from public, anon;
revoke all on function public.add_credential(uuid, text, text, text, text) from public, anon;
revoke all on function public.get_credentials(uuid) from public, anon;
revoke all on function public.delete_credential(uuid) from public, anon;
revoke all on function public.has_project_access(uuid) from public, anon;
revoke all on function public.is_awg_staff() from public, anon;
revoke all on function public.is_awg_admin() from public, anon;
revoke all on function public.can_view_all_invoices() from public, anon;
revoke all on function public.is_awg_accounting() from public, anon;
revoke all on function public.can_read_brand_kit(uuid) from public, anon;
revoke all on function public.notifications_read_at_only() from public, anon, authenticated;
revoke all on function public.push_subscriptions_touch_updated_at() from public, anon, authenticated;

grant execute on function public.accept_invitation(uuid) to authenticated;
grant execute on function public.add_credential(uuid, text, text, text, text) to authenticated;
grant execute on function public.get_credentials(uuid) to authenticated;
grant execute on function public.delete_credential(uuid) to authenticated;
grant execute on function public.has_project_access(uuid) to authenticated;
grant execute on function public.is_awg_staff() to authenticated;
grant execute on function public.is_awg_admin() to authenticated;
grant execute on function public.can_view_all_invoices() to authenticated;
grant execute on function public.is_awg_accounting() to authenticated;
grant execute on function public.can_read_brand_kit(uuid) to authenticated;

grant execute on function public.has_project_access(uuid) to service_role;
grant execute on function public.is_awg_staff() to service_role;
grant execute on function public.is_awg_admin() to service_role;
grant execute on function public.add_credential(uuid, text, text, text, text) to service_role;
grant execute on function public.get_credentials(uuid) to service_role;
grant execute on function public.delete_credential(uuid) to service_role;

-- ---------------------------------------------------------------------------
-- Storage: private Buckets
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public)
values ('documents', 'documents', false)
on conflict (id) do update set public = false, name = excluded.name;

insert into storage.buckets (id, name, public)
values ('invoices', 'invoices', false)
on conflict (id) do update set public = false, name = excluded.name;

do $$
declare
  r record;
begin
  for r in
    select policyname
    from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and policyname in (
        'Staff lädt Dokumente hoch',
        'Nutzer sehen eigene Dokumente im Storage',
        'Staff löscht Dokumente im Storage',
        'Brand-Kit-Dateien im Storage sehen',
        'Staff lädt Brand-Kit-Dateien hoch',
        'Staff löscht Brand-Kit-Dateien im Storage',
        'Staff lädt eigene Rechnungen hoch',
        'Rechnungen im Storage sehen',
        'Rechnungen im Storage löschen'
      )
  loop
    execute format('drop policy if exists %I on storage.objects', r.policyname);
  end loop;
end $$;

create policy "Staff lädt Dokumente hoch" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'documents'
    and public.is_awg_staff()
  );

create policy "Nutzer sehen eigene Dokumente im Storage" on storage.objects
  for select to authenticated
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

create policy "Staff löscht Dokumente im Storage" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'documents'
    and public.is_awg_staff()
  );

create policy "Brand-Kit-Dateien im Storage sehen" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'documents'
    and (storage.foldername(name))[1] = 'brand-kit'
    and public.can_read_brand_kit(((storage.foldername(name))[2])::uuid)
  );

create policy "Staff lädt Brand-Kit-Dateien hoch" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'documents'
    and (storage.foldername(name))[1] = 'brand-kit'
    and (select public.is_awg_staff())
  );

create policy "Staff löscht Brand-Kit-Dateien im Storage" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'documents'
    and (storage.foldername(name))[1] = 'brand-kit'
    and (select public.is_awg_staff())
  );

create policy "Staff lädt eigene Rechnungen hoch" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'invoices'
    and (public.is_awg_staff() or public.is_awg_accounting())
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Rechnungen im Storage sehen" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'invoices'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or public.can_view_all_invoices()
    )
  );

create policy "Rechnungen im Storage löschen" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'invoices'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or public.can_view_all_invoices()
    )
  );

comment on table public.notifications is
  'In-App-Benachrichtigungen. Jede Person sieht und ändert nur die eigenen Zeilen. Anlegen nur serverseitig.';
comment on table public.push_subscriptions is
  'Web-Push-Abos je Gerät. Jede Person verwaltet nur die eigenen Endpunkte.';
comment on table public.brand_kits is
  'Brand-Kit je Firma: Farben, Schriften und kurze Guidelines. Kunden lesen nur die eigene Firma.';
comment on table public.brand_kit_assets is
  'Downloadbare Brand-Kit-Dateien im privaten documents-Bucket unter brand-kit/<company_id>/.';
comment on table public.content_approvals is
  'Kundenfreigabe je Metricool-Beitrag. Nur Portal-Daten, kein Schreibzugriff auf Metricool.';
comment on column public.companies.metricool_blog_id is
  'Metricool-blogId der verknüpften Brand. Kein API-Token.';
