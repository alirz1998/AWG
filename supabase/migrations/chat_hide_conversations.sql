-- Migration: Gespräche aus der eigenen Chat-Liste ausblenden
-- Im Supabase SQL Editor ausfahren, nach supabase/migrations/customer_chat.sql.
-- Additiv und wiederholbar: keine Tabellen, Spalten oder bestehenden Daten werden gelöscht.
-- Diese Datei wird nicht automatisch gegen eine gehostete Datenbank ausgeführt.
--
-- hidden_at blendet ein Gespräch nur für diesen Teilnehmer aus.
-- Neue Nachrichten danach lassen das Gespräch wieder erscheinen.
-- Notizen mit nur einem Teilnehmer werden über delete_own_chat_note komplett entfernt.

alter table public.chat_participants
  add column if not exists hidden_at timestamptz;

create index if not exists chat_participants_user_hidden_idx
  on public.chat_participants (user_id, hidden_at);

create or replace function public.chat_participants_read_at_only()
returns trigger
language plpgsql
as $$
begin
  if new.conversation_id is distinct from old.conversation_id
     or new.user_id is distinct from old.user_id
     or new.display_name is distinct from old.display_name
     or new.joined_at is distinct from old.joined_at then
    raise exception 'Nur Lesestatus und Ausblenden dürfen geändert werden.';
  end if;
  return new;
end;
$$;

drop trigger if exists chat_participants_read_at_only on public.chat_participants;
create trigger chat_participants_read_at_only
  before update on public.chat_participants
  for each row
  execute procedure public.chat_participants_read_at_only();

create or replace function public.hide_chat_conversation(p_conversation_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := (select auth.uid());
  v_kind text;
begin
  if v_uid is null then
    raise exception 'Nicht angemeldet.';
  end if;
  if p_conversation_id is null then
    raise exception 'Die Unterhaltung fehlt.';
  end if;

  select kind into v_kind
  from public.chat_conversations
  where id = p_conversation_id;

  if v_kind is null then
    raise exception 'Unterhaltung nicht gefunden.';
  end if;
  if v_kind = 'note' then
    raise exception 'Eine Notiz wird endgültig gelöscht, nicht ausgeblendet.';
  end if;
  if not exists (
    select 1
    from public.chat_participants
    where conversation_id = p_conversation_id
      and user_id = v_uid
  ) then
    raise exception 'Unterhaltung nicht gefunden.';
  end if;

  update public.chat_participants
  set
    hidden_at = clock_timestamp(),
    last_read_at = clock_timestamp()
  where conversation_id = p_conversation_id
    and user_id = v_uid;
end;
$$;

create or replace function public.delete_own_chat_note(p_conversation_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := (select auth.uid());
  v_kind text;
  v_count integer;
begin
  if v_uid is null then
    raise exception 'Nicht angemeldet.';
  end if;
  if p_conversation_id is null then
    raise exception 'Die Unterhaltung fehlt.';
  end if;

  select kind into v_kind
  from public.chat_conversations
  where id = p_conversation_id;

  if v_kind is distinct from 'note' then
    raise exception 'Nur eine eigene Notiz darf endgültig gelöscht werden.';
  end if;

  select count(*) into v_count
  from public.chat_participants
  where conversation_id = p_conversation_id;

  if v_count <> 1 or not exists (
    select 1
    from public.chat_participants
    where conversation_id = p_conversation_id
      and user_id = v_uid
  ) then
    raise exception 'Nur eine eigene Notiz darf endgültig gelöscht werden.';
  end if;

  delete from public.chat_conversations
  where id = p_conversation_id
    and kind = 'note';
end;
$$;

revoke all on function public.hide_chat_conversation(uuid) from public;
revoke all on function public.delete_own_chat_note(uuid) from public;
grant execute on function public.hide_chat_conversation(uuid) to authenticated;
grant execute on function public.delete_own_chat_note(uuid) to authenticated;

comment on column public.chat_participants.hidden_at is
  'Zeitpunkt, ab dem dieses Gespräch für diesen Teilnehmer aus der Liste verschwindet. Neue Nachrichten danach zeigen es wieder.';
comment on function public.hide_chat_conversation(uuid) is
  'Blendet ein Gespräch nur für den angemeldeten Teilnehmer aus.';
comment on function public.delete_own_chat_note(uuid) is
  'Löscht eine Notiz mit nur einem Teilnehmer inklusive Nachrichten.';
