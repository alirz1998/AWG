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

  reset role;
end
$$;
