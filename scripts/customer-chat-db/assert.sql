-- Lokale Chat-RLS-Prüfung. Nur erfundene IDs, keine echten Kundendaten.

do $$
declare
  v_id uuid;
  v_count integer;
begin
  -- Kunde A startet mit Admin
  perform set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', true);
  set local role authenticated;
  v_id := public.start_chat_conversation(
    'customer',
    'c1111111-1111-4111-8111-111111111111',
    '33333333-3333-4333-8333-333333333333',
    'Kunde A',
    'Admin'
  );
  if v_id is null then
    raise exception 'Kunde A konnte keine Unterhaltung starten';
  end if;

  -- Dieselbe Paarung darf keine zweite Unterhaltung anlegen
  if public.start_chat_conversation(
    'customer',
    'c1111111-1111-4111-8111-111111111111',
    '33333333-3333-4333-8333-333333333333',
    'Kunde A',
    'Admin'
  ) <> v_id then
    raise exception 'Duplikat wurde nicht verhindert';
  end if;

  -- Kunde A sieht die eigene Unterhaltung
  select count(*) into v_count from public.chat_conversations;
  if v_count <> 1 then
    raise exception 'Kunde A sieht die eigene Unterhaltung nicht';
  end if;

  -- Kunde B sieht den Chat von A nicht
  reset role;
  perform set_config('request.jwt.claim.sub', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', true);
  set local role authenticated;
  select count(*) into v_count from public.chat_conversations;
  if v_count <> 0 then
    raise exception 'Kunde B sieht eine fremde Unterhaltung';
  end if;
  select count(*) into v_count from public.chat_messages;
  if v_count <> 0 then
    raise exception 'Kunde B sieht fremde Nachrichten';
  end if;

  -- Kunde B darf nicht mit einer Person der anderen Firma starten? B darf mit Admin starten, aber nicht A's Thread lesen.
  -- Intern: Team 1 mit Admin
  reset role;
  perform set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
  set local role authenticated;
  v_id := public.start_chat_conversation(
    'internal',
    null,
    '33333333-3333-4333-8333-333333333333',
    'Team',
    'Admin'
  );

  -- Team 2 sieht die interne Unterhaltung nicht
  reset role;
  perform set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', true);
  set local role authenticated;
  select count(*) into v_count from public.chat_conversations where kind = 'internal';
  if v_count <> 0 then
    raise exception 'Team-Mitglied sieht eine fremde interne Unterhaltung';
  end if;

  -- Notiz nur für Ersteller
  reset role;
  perform set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
  set local role authenticated;
  v_id := public.start_chat_conversation('note', null, null, 'Team', 'Team');
  select count(*) into v_count from public.chat_conversations where kind = 'note';
  if v_count <> 1 then
    raise exception 'Notiz wurde nicht angelegt';
  end if;

  reset role;
  perform set_config('request.jwt.claim.sub', '33333333-3333-4333-8333-333333333333', true);
  set local role authenticated;
  select count(*) into v_count from public.chat_conversations where kind = 'note';
  if v_count <> 0 then
    raise exception 'Admin sieht eine fremde Notiz';
  end if;

  -- Kunde A darf nicht mit Team ohne Zuständigkeit starten, solange niemand gesetzt ist: Fallback Admin.
  reset role;
  perform set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', true);
  set local role authenticated;
  begin
    perform public.start_chat_conversation(
      'customer',
      'c1111111-1111-4111-8111-111111111111',
      '11111111-1111-4111-8111-111111111111',
      'Kunde A',
      'Team'
    );
    raise exception 'Kunde durfte ohne Zuständigkeit mit Team starten';
  exception
    when others then
      if sqlerrm like 'Kunde durfte%' then
        raise;
      end if;
  end;

  -- Ausblenden gilt nur für die eigene Liste
  reset role;
  perform set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', true);
  set local role authenticated;
  select id into v_id
  from public.chat_conversations
  where kind = 'customer'
  limit 1;
  insert into public.chat_messages (conversation_id, sender_id, sender_name, body)
  values (v_id, 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Kunde A', 'Hallo Admin');
  reset role;
  update public.chat_messages
  set created_at = now() - interval '2 minutes'
  where conversation_id = v_id;
  perform set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', true);
  set local role authenticated;
  perform public.hide_chat_conversation(v_id);
  -- Im selben Testlauf ist now() fest. Für die Wiederkehr setzen wir hidden_at etwas zurück.
  reset role;
  update public.chat_participants
  set hidden_at = now() - interval '1 minute'
  where conversation_id = v_id
    and user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  perform set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', true);
  set local role authenticated;
  select count(*) into v_count
  from public.chat_participants
  where conversation_id = v_id
    and user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
    and hidden_at is not null;
  if v_count <> 1 then
    raise exception 'Kunde A konnte das Gespräch nicht ausblenden';
  end if;

  reset role;
  perform set_config('request.jwt.claim.sub', '33333333-3333-4333-8333-333333333333', true);
  set local role authenticated;
  select count(*) into v_count
  from public.chat_participants
  where conversation_id = v_id
    and user_id = '33333333-3333-4333-8333-333333333333'
    and hidden_at is null;
  if v_count <> 1 then
    raise exception 'Admin hat den Verlauf verloren';
  end if;
  select count(*) into v_count from public.chat_messages where conversation_id = v_id;
  if v_count < 1 then
    raise exception 'Nachrichten wurden beim Ausblenden gelöscht';
  end if;

  -- Neue Nachricht lässt das Gespräch für A wieder sichtbar werden
  insert into public.chat_messages (conversation_id, sender_id, sender_name, body)
  values (v_id, '33333333-3333-4333-8333-333333333333', 'Admin', 'Antwort');
  reset role;
  perform set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', true);
  set local role authenticated;
  select count(*) into v_count
  from public.chat_conversations c
  join public.chat_participants p on p.conversation_id = c.id
  where c.id = v_id
    and p.user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
    and (p.hidden_at is null or c.last_message_at > p.hidden_at);
  if v_count <> 1 then
    raise exception 'Gespräch ist nach neuer Nachricht nicht wieder aufgetaucht';
  end if;
  select count(*) into v_count
  from public.chat_messages m
  join public.chat_participants p on p.conversation_id = m.conversation_id
  where m.conversation_id = v_id
    and p.user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
    and m.created_at > p.hidden_at;
  if v_count <> 1 then
    raise exception 'Nach dem Ausblenden sind nicht nur neue Nachrichten sichtbar';
  end if;

  -- Kunde B darf A's Gespräch nicht ausblenden
  reset role;
  perform set_config('request.jwt.claim.sub', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', true);
  set local role authenticated;
  begin
    perform public.hide_chat_conversation(v_id);
    raise exception 'Kunde B durfte ein fremdes Gespräch ausblenden';
  exception
    when others then
      if sqlerrm like 'Kunde B durfte%' then
        raise;
      end if;
  end;

  -- Notiz endgültig löschen, nur für den Ersteller
  reset role;
  perform set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
  set local role authenticated;
  select id into v_id from public.chat_conversations where kind = 'note' limit 1;
  insert into public.chat_messages (conversation_id, sender_id, sender_name, body)
  values (v_id, '11111111-1111-4111-8111-111111111111', 'Team', 'Merken');

  reset role;
  perform set_config('request.jwt.claim.sub', '33333333-3333-4333-8333-333333333333', true);
  set local role authenticated;
  begin
    perform public.delete_own_chat_note(v_id);
    raise exception 'Admin durfte eine fremde Notiz löschen';
  exception
    when others then
      if sqlerrm like 'Admin durfte%' then
        raise;
      end if;
  end;

  reset role;
  perform set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
  set local role authenticated;
  perform public.delete_own_chat_note(v_id);
  select count(*) into v_count from public.chat_conversations where id = v_id;
  if v_count <> 0 then
    raise exception 'Notiz wurde nicht gelöscht';
  end if;
  select count(*) into v_count from public.chat_messages where conversation_id = v_id;
  if v_count <> 0 then
    raise exception 'Notiz-Nachrichten wurden nicht gelöscht';
  end if;

  reset role;
end
$$;
