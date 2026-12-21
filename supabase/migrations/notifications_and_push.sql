-- Migration: In-App-Benachrichtigungen und optionale Web-Push-Abos
-- Im Supabase SQL Editor ausführen (nach den bestehenden migration_*.sql).
-- Idempotent: Tabellen, Indizes und Policies werden bei erneutem Ausführen
-- nicht doppelt angelegt. Diese Datei wird nicht automatisch gegen die
-- Live-Datenbank ausgeführt.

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

alter table public.notifications add column if not exists metadata jsonb not null default '{}'::jsonb;
alter table public.notifications add column if not exists dedupe_key text;
alter table public.notifications add column if not exists read_at timestamptz;
alter table public.notifications add column if not exists href text;
alter table public.notifications add column if not exists body text;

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

alter table public.push_subscriptions add column if not exists user_agent text;
alter table public.push_subscriptions add column if not exists updated_at timestamptz not null default now();

create index if not exists push_subscriptions_user_idx
  on public.push_subscriptions (user_id, updated_at desc);

create or replace function public.notifications_read_at_only()
returns trigger
language plpgsql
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

alter table public.notifications enable row level security;
alter table public.push_subscriptions enable row level security;

drop policy if exists "Eigene Benachrichtigungen lesen" on public.notifications;
create policy "Eigene Benachrichtigungen lesen" on public.notifications
  for select
  to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "Eigene Benachrichtigungen als gelesen markieren" on public.notifications;
create policy "Eigene Benachrichtigungen als gelesen markieren" on public.notifications
  for update
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "Eigene Push-Abos lesen" on public.push_subscriptions;
create policy "Eigene Push-Abos lesen" on public.push_subscriptions
  for select
  to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "Eigene Push-Abos anlegen" on public.push_subscriptions;
create policy "Eigene Push-Abos anlegen" on public.push_subscriptions
  for insert
  to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists "Eigene Push-Abos aktualisieren" on public.push_subscriptions;
create policy "Eigene Push-Abos aktualisieren" on public.push_subscriptions
  for update
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "Eigene Push-Abos löschen" on public.push_subscriptions;
create policy "Eigene Push-Abos löschen" on public.push_subscriptions
  for delete
  to authenticated
  using (user_id = (select auth.uid()));

revoke all on table public.notifications from public;
revoke all on table public.notifications from anon;
revoke all on table public.notifications from authenticated;
grant select, update on table public.notifications to authenticated;
grant all on table public.notifications to service_role;

revoke all on table public.push_subscriptions from public;
revoke all on table public.push_subscriptions from anon;
revoke all on table public.push_subscriptions from authenticated;
grant select, insert, update, delete on table public.push_subscriptions to authenticated;
grant all on table public.push_subscriptions to service_role;

revoke all on function public.notifications_read_at_only() from public;
revoke all on function public.push_subscriptions_touch_updated_at() from public;

comment on table public.notifications is
  'In-App-Benachrichtigungen. Jede Person sieht und ändert nur die eigenen Zeilen. Anlegen nur serverseitig.';
comment on table public.push_subscriptions is
  'Web-Push-Abos je Gerät. Jede Person verwaltet nur die eigenen Endpunkte.';
comment on column public.notifications.dedupe_key is
  'Optionaler Schlüssel, damit dasselbe Ereignis pro Person nur einmal angelegt wird.';
