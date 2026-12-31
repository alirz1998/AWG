-- Migration: Chat-Unterhaltungen zwischen Personen
-- Im Supabase SQL Editor ausführen.
-- Additiv und wiederholbar: keine Tabellen, Spalten oder bestehenden Daten werden gelöscht.
-- Diese Datei wird nicht automatisch gegen eine gehostete Datenbank ausgeführt.
--
-- Abhängigkeit Glocke/Push:
--   Die Chat-Tabellen selbst brauchen nur das Basis-Schema (companies, projects,
--   user_project_roles, is_awg_staff).
--   Die In-App-Glocke und Handy-Push brauchen zusätzlich
--   supabase/migrations/notifications_and_push.sql.
--   Fehlt diese Datei auf der Datenbank, funktioniert der Chat trotzdem;
--   es erscheinen dann nur keine Glocken-Hinweise.
--
-- has_company_access wird hier angelegt, falls die Onboarding-Migration
-- (customer_and_team_onboarding.sql) noch nicht gelaufen ist. Die Definition
-- ist dieselbe: Staff oder eigenes Projekt der Firma.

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

revoke all on function public.has_company_access(uuid) from public;
grant execute on function public.has_company_access(uuid) to authenticated;

-- Zuständige AWG-Personen je Firma. Admins setzen das an einer Stelle
-- (Kundendetail). Ohne Eintrag gelten alle AWG-Admins als Fallback.
create table if not exists public.company_chat_assignees (
  company_id uuid not null references public.companies (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  assigned_by uuid references auth.users (id) on delete set null,
  assigned_at timestamptz not null default now(),
  primary key (company_id, user_id)
);

create index if not exists company_chat_assignees_user_idx
  on public.company_chat_assignees (user_id);

create table if not exists public.chat_conversations (
  id uuid primary key default gen_random_uuid(),
  kind text not null,
  company_id uuid references public.companies (id) on delete cascade,
  pair_key text not null,
  created_by uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  last_message_at timestamptz,
  last_message_preview text,
  constraint chat_conversations_kind_value check (kind in ('customer', 'internal', 'note')),
  constraint chat_conversations_pair_key_len check (char_length(pair_key) between 8 and 200),
  constraint chat_conversations_preview_len check (
    last_message_preview is null or char_length(last_message_preview) <= 140
  ),
  constraint chat_conversations_company_kind check (
    (kind = 'customer' and company_id is not null)
    or (kind in ('internal', 'note') and company_id is null)
  )
);

create unique index if not exists chat_conversations_pair_key_uidx
  on public.chat_conversations (pair_key);

create index if not exists chat_conversations_last_message_idx
  on public.chat_conversations (last_message_at desc nulls last);

create table if not exists public.chat_participants (
  conversation_id uuid not null references public.chat_conversations (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  display_name text not null,
  last_read_at timestamptz,
  joined_at timestamptz not null default now(),
  primary key (conversation_id, user_id),
  constraint chat_participants_display_name_len check (char_length(display_name) between 1 and 120)
);

create index if not exists chat_participants_user_idx
  on public.chat_participants (user_id, conversation_id);

create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.chat_conversations (id) on delete cascade,
  sender_id uuid not null references auth.users (id) on delete cascade,
  sender_name text not null,
  body text not null,
  created_at timestamptz not null default now(),
  constraint chat_messages_sender_name_len check (char_length(sender_name) between 1 and 120),
  constraint chat_messages_body_len check (char_length(body) between 1 and 2000)
);

create index if not exists chat_messages_conversation_created_idx
  on public.chat_messages (conversation_id, created_at);

alter table public.chat_conversations add column if not exists last_message_at timestamptz;
alter table public.chat_conversations add column if not exists last_message_preview text;
alter table public.chat_participants add column if not exists last_read_at timestamptz;
alter table public.chat_participants add column if not exists display_name text;

create or replace function public.is_internal_staff_user(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.user_project_roles
    where user_id = p_user_id
      and role::text in ('awg_admin', 'awg_team')
  );
$$;

create or replace function public.is_awg_admin_user(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.user_project_roles
    where user_id = p_user_id
      and role::text = 'awg_admin'
  );
$$;

create or replace function public.is_company_customer_user(p_user_id uuid, p_company_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.user_project_roles upr
    join public.projects p on p.id = upr.project_id
    where upr.user_id = p_user_id
      and p.company_id = p_company_id
      and upr.role::text in (
        'geschaeftsfuehrer',
        'inhaber',
        'marketingabteilung',
        'buchhaltung_kunde',
        'ansprechperson'
      )
  );
$$;

create or replace function public.is_chat_participant(p_conversation_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.chat_participants
    where conversation_id = p_conversation_id
      and user_id = (select auth.uid())
  );
$$;

create or replace function public.chat_pair_key(
  p_kind text,
  p_company_id uuid,
  p_user_a uuid,
  p_user_b uuid
)
returns text
language sql
immutable
as $$
  select case
    when p_kind = 'note' then 'note:' || p_user_a::text
    when p_kind = 'internal' then
      'internal:' || least(p_user_a::text, p_user_b::text) || ':' || greatest(p_user_a::text, p_user_b::text)
    else
      'customer:' || p_company_id::text || ':' || least(p_user_a::text, p_user_b::text) || ':' || greatest(p_user_a::text, p_user_b::text)
  end;
$$;

create or replace function public.customer_may_start_chat_with(p_company_id uuid, p_staff_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    public.is_internal_staff_user(p_staff_user_id)
    and (
      exists (
        select 1
        from public.company_chat_assignees a
        where a.company_id = p_company_id
          and a.user_id = p_staff_user_id
          and public.is_internal_staff_user(a.user_id)
      )
      or (
        not exists (
          select 1
          from public.company_chat_assignees a
          where a.company_id = p_company_id
            and public.is_internal_staff_user(a.user_id)
        )
        and public.is_awg_admin_user(p_staff_user_id)
      )
    );
$$;

create or replace function public.list_customer_chat_staff(p_company_id uuid)
returns table (user_id uuid)
language sql
stable
security definer
set search_path = public
as $$
  select distinct s.user_id
  from (
    select a.user_id
    from public.company_chat_assignees a
    where a.company_id = p_company_id
      and public.is_internal_staff_user(a.user_id)
    union
    select upr.user_id
    from public.user_project_roles upr
    where upr.role::text = 'awg_admin'
      and not exists (
        select 1
        from public.company_chat_assignees a
        where a.company_id = p_company_id
          and public.is_internal_staff_user(a.user_id)
      )
  ) s
  where public.has_company_access(p_company_id)
    and not public.is_awg_staff();
$$;

create or replace function public.chat_messages_touch_conversation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.chat_conversations
  set
    last_message_at = new.created_at,
    last_message_preview = left(new.body, 140)
  where id = new.conversation_id;

  update public.chat_participants
  set last_read_at = new.created_at
  where conversation_id = new.conversation_id
    and user_id = new.sender_id;

  return new;
end;
$$;

drop trigger if exists chat_messages_touch_conversation on public.chat_messages;
create trigger chat_messages_touch_conversation
  after insert on public.chat_messages
  for each row
  execute procedure public.chat_messages_touch_conversation();

create or replace function public.chat_participants_read_at_only()
returns trigger
language plpgsql
as $$
begin
  if new.conversation_id is distinct from old.conversation_id
     or new.user_id is distinct from old.user_id
     or new.display_name is distinct from old.display_name
     or new.joined_at is distinct from old.joined_at then
    raise exception 'Nur der Lesestatus darf geändert werden.';
  end if;
  return new;
end;
$$;

drop trigger if exists chat_participants_read_at_only on public.chat_participants;
create trigger chat_participants_read_at_only
  before update on public.chat_participants
  for each row
  execute procedure public.chat_participants_read_at_only();

create or replace function public.start_chat_conversation(
  p_kind text,
  p_company_id uuid,
  p_other_user_id uuid,
  p_own_name text,
  p_other_name text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := (select auth.uid());
  v_pair text;
  v_id uuid;
  v_own_name text := left(trim(coalesce(p_own_name, '')), 120);
  v_other_name text := left(trim(coalesce(p_other_name, '')), 120);
begin
  if v_uid is null then
    raise exception 'Nicht angemeldet.';
  end if;
  if v_own_name = '' then
    v_own_name := 'AWG';
  end if;
  if v_other_name = '' then
    v_other_name := 'Chat';
  end if;

  if p_kind = 'note' then
    if not public.is_awg_staff() then
      raise exception 'Nur das AWG-Team darf eine eigene Notiz anlegen.';
    end if;
    v_pair := public.chat_pair_key('note', null, v_uid, v_uid);
    select id into v_id from public.chat_conversations where pair_key = v_pair;
    if v_id is not null then
      return v_id;
    end if;
    begin
      insert into public.chat_conversations (kind, company_id, pair_key, created_by)
      values ('note', null, v_pair, v_uid)
      returning id into v_id;
    exception
      when unique_violation then
        select id into v_id from public.chat_conversations where pair_key = v_pair;
        return v_id;
    end;
    insert into public.chat_participants (conversation_id, user_id, display_name)
    values (v_id, v_uid, v_own_name);
    return v_id;
  end if;

  if p_other_user_id is null or p_other_user_id = v_uid then
    raise exception 'Bitte eine andere Person wählen.';
  end if;

  if p_kind = 'internal' then
    if not public.is_awg_staff() or not public.is_internal_staff_user(p_other_user_id) then
      raise exception 'Interne Unterhaltungen gibt es nur im AWG-Team.';
    end if;
    v_pair := public.chat_pair_key('internal', null, v_uid, p_other_user_id);
    select id into v_id from public.chat_conversations where pair_key = v_pair;
    if v_id is not null then
      return v_id;
    end if;
    begin
      insert into public.chat_conversations (kind, company_id, pair_key, created_by)
      values ('internal', null, v_pair, v_uid)
      returning id into v_id;
    exception
      when unique_violation then
        select id into v_id from public.chat_conversations where pair_key = v_pair;
        return v_id;
    end;
    insert into public.chat_participants (conversation_id, user_id, display_name)
    values
      (v_id, v_uid, v_own_name),
      (v_id, p_other_user_id, v_other_name)
    on conflict do nothing;
    return v_id;
  end if;

  if p_kind = 'customer' then
    if p_company_id is null then
      raise exception 'Die Firma fehlt.';
    end if;

    if public.is_awg_staff() then
      if not public.is_company_customer_user(p_other_user_id, p_company_id) then
        raise exception 'Diese Person gehört nicht zu der Firma.';
      end if;
    else
      if not public.has_company_access(p_company_id)
         or not public.is_company_customer_user(v_uid, p_company_id) then
        raise exception 'Kein Zugriff auf den Chat dieser Firma.';
      end if;
      if not public.customer_may_start_chat_with(p_company_id, p_other_user_id) then
        raise exception 'Mit dieser Person kannst du keine Unterhaltung starten.';
      end if;
    end if;

    v_pair := public.chat_pair_key('customer', p_company_id, v_uid, p_other_user_id);
    select id into v_id from public.chat_conversations where pair_key = v_pair;
    if v_id is not null then
      return v_id;
    end if;
    begin
      insert into public.chat_conversations (kind, company_id, pair_key, created_by)
      values ('customer', p_company_id, v_pair, v_uid)
      returning id into v_id;
    exception
      when unique_violation then
        select id into v_id from public.chat_conversations where pair_key = v_pair;
        return v_id;
    end;
    insert into public.chat_participants (conversation_id, user_id, display_name)
    values
      (v_id, v_uid, v_own_name),
      (v_id, p_other_user_id, v_other_name)
    on conflict do nothing;
    return v_id;
  end if;

  raise exception 'Unbekannte Unterhaltungsart.';
end;
$$;

alter table public.company_chat_assignees enable row level security;
alter table public.chat_conversations enable row level security;
alter table public.chat_participants enable row level security;
alter table public.chat_messages enable row level security;

drop policy if exists "Zuständige lesen" on public.company_chat_assignees;
create policy "Zuständige lesen" on public.company_chat_assignees
  for select
  to authenticated
  using (
    (select public.is_awg_staff())
    or (select public.has_company_access(company_id))
  );

drop policy if exists "Admins setzen Zuständige" on public.company_chat_assignees;
create policy "Admins setzen Zuständige" on public.company_chat_assignees
  for insert
  to authenticated
  with check (
    exists (
      select 1
      from public.user_project_roles
      where user_id = (select auth.uid())
        and role::text = 'awg_admin'
    )
    and public.is_internal_staff_user(user_id)
  );

drop policy if exists "Admins entfernen Zuständige" on public.company_chat_assignees;
create policy "Admins entfernen Zuständige" on public.company_chat_assignees
  for delete
  to authenticated
  using (
    exists (
      select 1
      from public.user_project_roles
      where user_id = (select auth.uid())
        and role::text = 'awg_admin'
    )
  );

drop policy if exists "Eigene Unterhaltungen lesen" on public.chat_conversations;
create policy "Eigene Unterhaltungen lesen" on public.chat_conversations
  for select
  to authenticated
  using ((select public.is_chat_participant(id)));

drop policy if exists "Eigene Teilnehmer lesen" on public.chat_participants;
create policy "Eigene Teilnehmer lesen" on public.chat_participants
  for select
  to authenticated
  using ((select public.is_chat_participant(conversation_id)));

drop policy if exists "Eigenen Lesestatus setzen" on public.chat_participants;
create policy "Eigenen Lesestatus setzen" on public.chat_participants
  for update
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "Eigene Nachrichten lesen" on public.chat_messages;
create policy "Eigene Nachrichten lesen" on public.chat_messages
  for select
  to authenticated
  using ((select public.is_chat_participant(conversation_id)));

drop policy if exists "Eigene Nachrichten senden" on public.chat_messages;
create policy "Eigene Nachrichten senden" on public.chat_messages
  for insert
  to authenticated
  with check (
    sender_id = (select auth.uid())
    and (select public.is_chat_participant(conversation_id))
  );

revoke all on table public.company_chat_assignees from public, anon, authenticated;
grant select, insert, delete on table public.company_chat_assignees to authenticated;
grant all on table public.company_chat_assignees to service_role;

revoke all on table public.chat_conversations from public, anon, authenticated;
grant select on table public.chat_conversations to authenticated;
grant all on table public.chat_conversations to service_role;

revoke all on table public.chat_participants from public, anon, authenticated;
grant select, update on table public.chat_participants to authenticated;
grant all on table public.chat_participants to service_role;

revoke all on table public.chat_messages from public, anon, authenticated;
grant select, insert on table public.chat_messages to authenticated;
grant all on table public.chat_messages to service_role;

revoke all on function public.is_internal_staff_user(uuid) from public;
revoke all on function public.is_awg_admin_user(uuid) from public;
revoke all on function public.is_company_customer_user(uuid, uuid) from public;
revoke all on function public.is_chat_participant(uuid) from public;
revoke all on function public.chat_pair_key(text, uuid, uuid, uuid) from public;
revoke all on function public.customer_may_start_chat_with(uuid, uuid) from public;
revoke all on function public.chat_messages_touch_conversation() from public;
revoke all on function public.chat_participants_read_at_only() from public;
revoke all on function public.start_chat_conversation(text, uuid, uuid, text, text) from public;

grant execute on function public.is_chat_participant(uuid) to authenticated;
grant execute on function public.start_chat_conversation(text, uuid, uuid, text, text) to authenticated;
grant execute on function public.customer_may_start_chat_with(uuid, uuid) to authenticated;
grant execute on function public.is_internal_staff_user(uuid) to authenticated;
grant execute on function public.is_company_customer_user(uuid, uuid) to authenticated;
grant execute on function public.list_customer_chat_staff(uuid) to authenticated;
revoke all on function public.list_customer_chat_staff(uuid) from public;

comment on table public.company_chat_assignees is
  'Zuständige AWG-Personen je Firma für den Kundenchat. Leer bedeutet Fallback auf alle AWG-Admins.';
comment on table public.chat_conversations is
  '1:1-Unterhaltungen und eigene Notizen. Sichtbar nur für Teilnehmer, nicht für das ganze Team.';
comment on table public.chat_participants is
  'Teilnehmer einer Unterhaltung inklusive Lesestatus je Person.';
comment on table public.chat_messages is
  'Chat-Nachrichten ohne Dateianhänge. Höchstens 2000 Zeichen.';
comment on function public.start_chat_conversation(text, uuid, uuid, text, text) is
  'Legt eine Unterhaltung an oder gibt die bestehende mit demselben pair_key zurück.';
