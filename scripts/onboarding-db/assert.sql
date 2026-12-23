-- Synthetische Onboarding-Prüfungen. Keine echten Kundendaten.

insert into auth.users (id, email) values
  ('11111111-1111-4111-8111-111111111111', 'kunde-a@example.test'),
  ('22222222-2222-4222-8222-222222222222', 'kunde-a2@example.test'),
  ('33333333-3333-4333-8333-333333333333', 'kunde-b@example.test'),
  ('44444444-4444-4444-8444-444444444444', 'team@example.test'),
  ('55555555-5555-4555-8555-555555555555', 'bestand@example.test');

insert into public.companies (id, name, kundennummer) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Firma Alt', '1001'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'Firma A', null),
  ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'Firma B', null);

insert into public.projects (id, company_id, service_type) values
  ('a1111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'webdesign'),
  ('b1111111-1111-4111-8111-111111111111', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'social_media'),
  ('c1111111-1111-4111-8111-111111111111', 'cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'webdesign');

insert into public.user_project_roles (user_id, project_id, role) values
  ('55555555-5555-4555-8555-555555555555', 'a1111111-1111-4111-8111-111111111111', 'geschaeftsfuehrer'),
  ('11111111-1111-4111-8111-111111111111', 'b1111111-1111-4111-8111-111111111111', 'geschaeftsfuehrer'),
  ('22222222-2222-4222-8222-222222222222', 'b1111111-1111-4111-8111-111111111111', 'ansprechperson'),
  ('33333333-3333-4333-8333-333333333333', 'c1111111-1111-4111-8111-111111111111', 'geschaeftsfuehrer'),
  ('44444444-4444-4444-8444-444444444444', null, 'awg_team');

-- Bestehende Firma bekommt keine Nummer durch die Migration.
do $$
begin
  if (select kundennummer from public.companies where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') is distinct from '1001' then
    raise exception 'Bestehende Kundennummer wurde verändert.';
  end if;
  if exists (select 1 from public.company_onboarding) then
    raise exception 'Migration hat Onboarding-Zeilen nachgetragen.';
  end if;
end
$$;

-- Kundennummer folgt dem Wiener Datum.
do $$
declare
  vienna_now text;
begin
  vienna_now := public.vienna_kundennummer('2026-12-22 22:59:00+00');
  if vienna_now <> '22122026' then
    raise exception 'Vor Mitternacht Wien erwartet 22122026, bekommen %', vienna_now;
  end if;
  vienna_now := public.vienna_kundennummer('2026-12-22 23:00:00+00');
  if vienna_now <> '23122026' then
    raise exception 'Nach Mitternacht Wien erwartet 23122026, bekommen %', vienna_now;
  end if;
end
$$;

insert into public.company_onboarding (company_id) values
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'),
  ('cccccccc-cccc-4ccc-8ccc-cccccccccccc');

insert into public.user_onboarding (user_id, kind, company_id, status, step) values
  ('11111111-1111-4111-8111-111111111111', 'customer', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'pending', 'profile'),
  ('33333333-3333-4333-8333-333333333333', 'customer', 'cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'pending', 'profile');

-- Signaturpflicht für Kundeneinladungen, Team bleibt frei.
set role authenticated;
select set_config('request.jwt.claim.sub', '44444444-4444-4444-8444-444444444444', false);

do $$
begin
  begin
    insert into public.invitations (email, company_id, project_id, role)
    values ('neu-a@example.test', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b1111111-1111-4111-8111-111111111111', 'ansprechperson');
    raise exception 'Kundeneinladung ohne Bestätigung wurde angenommen.';
  exception
    when others then
      if sqlerrm like '%Kundeneinladung ohne Bestätigung wurde angenommen%' then
        raise;
      end if;
  end;
end
$$;

insert into public.invitations (email, company_id, project_id, role, contracts_confirmed_at)
values (
  'neu-a@example.test',
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  'b1111111-1111-4111-8111-111111111111',
  'ansprechperson',
  now()
);

insert into public.invitations (email, role)
values ('neues-team@example.test', 'awg_team');

do $$
declare
  confirmed_by uuid;
  team_confirmed timestamptz;
begin
  select contracts_confirmed_by into confirmed_by
  from public.invitations
  where email = 'neu-a@example.test';
  if confirmed_by is distinct from '44444444-4444-4444-8444-444444444444' then
    raise exception 'Bestätigende Person wurde nicht gespeichert.';
  end if;
  select contracts_confirmed_at into team_confirmed
  from public.invitations
  where email = 'neues-team@example.test';
  if team_confirmed is not null then
    raise exception 'Team-Einladung hat unerwartet eine Vertragsbestätigung.';
  end if;
end
$$;

reset role;

-- Nummer einmal je Firma, parallel sicher, Duplikat blockiert nicht.
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', false);
set role authenticated;
select public.assign_company_kundennummer('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');
select public.assign_company_kundennummer('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');
reset role;

select set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', false);
set role authenticated;
select public.assign_company_kundennummer('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');
reset role;

select set_config('request.jwt.claim.sub', '33333333-3333-4333-8333-333333333333', false);
set role authenticated;
select public.assign_company_kundennummer('cccccccc-cccc-4ccc-8ccc-cccccccccccc');
reset role;

do $$
declare
  number_a text;
  number_b text;
  existing text;
begin
  select kundennummer into number_a from public.companies where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  select kundennummer into number_b from public.companies where id = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
  select kundennummer into existing from public.companies where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  if number_a is null or number_a !~ '^\d{8}$' then
    raise exception 'Firma A hat keine gültige Kundennummer: %', number_a;
  end if;
  if number_a <> number_b then
    raise exception 'Zwei Firmen am selben Tag sollten dieselbe Nummer bekommen dürfen.';
  end if;
  if existing <> '1001' then
    raise exception 'Bestehende Firma wurde nachnummeriert.';
  end if;
end
$$;

-- Bestehende Firma ohne Onboarding-Zeile bleibt ohne neue Nummer.
select set_config('request.jwt.claim.sub', '55555555-5555-4555-8555-555555555555', false);
set role authenticated;
select public.assign_company_kundennummer('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
reset role;

do $$
begin
  if (select kundennummer from public.companies where name = 'Firma Alt') <> '1001' then
    raise exception 'Bestehende Firma hat nach dem Login eine neue Nummer bekommen.';
  end if;
end
$$;

-- RLS: Kunde A sieht nur eigenes Onboarding.
set role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', false);

do $$
declare
  seen int;
begin
  select count(*) into seen from public.user_onboarding;
  if seen <> 1 then
    raise exception 'Kunde A sieht fremde Onboarding-Zeilen: %', seen;
  end if;
  select count(*) into seen from public.company_onboarding;
  if seen <> 1 then
    raise exception 'Kunde A sieht fremdes Firmen-Onboarding: %', seen;
  end if;
end
$$;

do $$
begin
  begin
    update public.user_onboarding
      set kind = 'team', company_id = null
      where user_id = '11111111-1111-4111-8111-111111111111';
    raise exception 'Kunde konnte die Onboarding-Rolle ändern.';
  exception
    when others then
      if sqlerrm like '%Kunde konnte die Onboarding-Rolle ändern%' then
        raise;
      end if;
  end;
end
$$;

do $$
begin
  begin
    update public.companies
      set kundennummer = '99999999'
      where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
    -- Ohne UPDATE-Policy trifft das 0 Zeilen. Das ist in Ordnung.
  exception
    when others then
      null;
  end;
  if (select kundennummer from public.companies where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb') = '99999999' then
    raise exception 'Kunde konnte die Kundennummer ändern.';
  end if;
end
$$;

do $$
begin
  begin
    update public.invitations
      set contracts_confirmed_at = null
      where email = 'neu-a@example.test';
  exception
    when others then
      null;
  end;
end
$$;

reset role;

set role authenticated;
select set_config('request.jwt.claim.sub', '33333333-3333-4333-8333-333333333333', false);

do $$
declare
  seen int;
begin
  select count(*) into seen from public.company_onboarding where company_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  if seen <> 0 then
    raise exception 'Kunde B sieht das Onboarding von Firma A.';
  end if;
  begin
    update public.company_onboarding
      set contact_first_name = 'Hack'
      where company_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  exception
    when others then
      null;
  end;
end
$$;

reset role;

do $$
begin
  if exists (
    select 1 from public.company_onboarding
    where company_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
      and contact_first_name = 'Hack'
  ) then
    raise exception 'Kunde B hat das Profil von Firma A geändert.';
  end if;
end
$$;
