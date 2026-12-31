-- Prüft Sperre, erneutes Absenden und Freigabe. Läuft nur lokal.

do $$
declare
  answer_before text;
  answer_after text;
  submitted_count integer;
begin
  select answer into answer_before
  from public.questionnaire_responses
  where project_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
    and question_key = 'fokus_angebot';

  if answer_before is distinct from '{"choice":"x","zusatz":""}' then
    raise exception 'Bestehende Antwort wurde verändert: %', answer_before;
  end if;

  select count(*) into submitted_count
  from public.questionnaire_submissions
  where project_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  if submitted_count <> 1 then
    raise exception 'Vollständiger Fragebogen wurde nicht als abgeschickt übernommen';
  end if;

  select count(*) into submitted_count
  from public.questionnaire_submissions
  where project_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  if submitted_count <> 0 then
    raise exception 'Leeres Projekt darf nicht als abgeschickt gelten';
  end if;
end
$$;

-- Kunde darf nach der Sperre nicht überschreiben.
set role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', false);

do $$
declare
  updated integer;
begin
  update public.questionnaire_responses
    set answer = '{"choice":"neu","zusatz":""}'
    where project_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
      and question_key = 'fokus_angebot';
  get diagnostics updated = row_count;
  if updated <> 0 then
    raise exception 'Kunde konnte gesperrte Antwort überschreiben';
  end if;
end
$$;

do $$
begin
  insert into public.questionnaire_submissions (project_id)
  values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
  raise exception 'Kunde konnte denselben Fragebogen erneut abschicken';
exception
  when unique_violation then
    null;
  when insufficient_privilege then
    null;
end
$$;

do $$
declare
  deleted integer;
begin
  delete from public.questionnaire_submissions
  where project_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  get diagnostics deleted = row_count;
  if deleted <> 0 then
    raise exception 'Kunde konnte die Sperre selbst aufheben';
  end if;
end
$$;

reset role;

-- Fremder Kunde sieht die Abgabe nicht und darf sie nicht löschen.
set role authenticated;
select set_config('request.jwt.claim.sub', '33333333-3333-4333-8333-333333333333', false);

do $$
declare
  visible integer;
begin
  select count(*) into visible
  from public.questionnaire_submissions
  where project_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  if visible <> 0 then
    raise exception 'Fremder Kunde sieht eine fremde Fragebogen-Abgabe';
  end if;
end
$$;

reset role;

-- Staff darf freigeben. Danach kann der Kunde wieder speichern und erneut abschicken.
set role authenticated;
select set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', false);

do $$
declare
  deleted integer;
begin
  delete from public.questionnaire_submissions
  where project_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  get diagnostics deleted = row_count;
  if deleted <> 1 then
    raise exception 'Staff konnte den Fragebogen nicht freigeben';
  end if;
end
$$;

reset role;

set role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', false);

do $$
declare
  updated integer;
begin
  update public.questionnaire_responses
    set answer = '{"choice":"nach-freigabe","zusatz":""}'
    where project_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
      and question_key = 'fokus_angebot';
  get diagnostics updated = row_count;
  if updated <> 1 then
    raise exception 'Kunde konnte nach Freigabe nicht speichern';
  end if;

  insert into public.questionnaire_submissions (project_id, submitted_by)
  values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '11111111-1111-4111-8111-111111111111');
end
$$;

reset role;

-- Erneutes Ausführen der Migration darf die Freigabe nicht zurücksetzen und Antworten nicht ändern.
-- Die zweite Anwendung passiert im Shell-Skript vor einem Unlock-Check der Antworten.
select answer as fokus_after_unlock_save
from public.questionnaire_responses
where project_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
  and question_key = 'fokus_angebot';
