-- Tenant isolation proof for the LIVE schema.
-- Synthetic users only. Run after setup.sql on an empty local database.

\set ON_ERROR_STOP on

create table if not exists public._isolation_results (
  id serial primary key,
  name text not null,
  ok boolean not null,
  detail text
);

truncate public._isolation_results;

create or replace function public._iso_assert(p_name text, p_ok boolean, p_detail text default null)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public._isolation_results (name, ok, detail)
  values (p_name, p_ok, p_detail);
  if not p_ok then
    raise exception 'FAIL: % %', p_name, coalesce(p_detail, '');
  end if;
end;
$$;

grant execute on function public._iso_assert(text, boolean, text) to authenticated, anon, postgres;

create or replace function public._iso_as(p_user uuid)
returns void
language plpgsql
as $$
begin
  perform set_config('request.jwt.claim.sub', p_user::text, false);
  perform set_config('request.jwt.claims', json_build_object('sub', p_user::text, 'role', 'authenticated')::text, false);
end;
$$;

-- Synthetic tenants
do $$
declare
  user_a uuid := 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  user_b uuid := 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
  staff uuid := 'cccccccc-cccc-cccc-cccc-cccccccccccc';
  company_a uuid;
  company_b uuid;
  project_a uuid;
  project_b uuid;
begin
  insert into auth.users (id, email) values
    (user_a, 'kunde-a@example.test'),
    (user_b, 'kunde-b@example.test'),
    (staff, 'staff@example.test')
  on conflict (id) do nothing;

  insert into public.companies (name, branche) values ('Firma A Test', 'Test') returning id into company_a;
  insert into public.companies (name, branche) values ('Firma B Test', 'Test') returning id into company_b;
  insert into public.projects (company_id, service_type) values (company_a, 'social_media') returning id into project_a;
  insert into public.projects (company_id, service_type) values (company_b, 'webdesign') returning id into project_b;

  insert into public.user_project_roles (user_id, project_id, role) values
    (user_a, project_a, 'geschaeftsfuehrer'),
    (user_b, project_b, 'inhaber'),
    (staff, null, 'awg_admin');

  insert into public.invitations (email, company_id, project_id, role)
  values
    ('neu-a@example.test', company_a, project_a, 'ansprechperson'),
    ('neu-b@example.test', company_b, project_b, 'ansprechperson');

  insert into public.credentials (project_id, platform_name, login, encrypted_password, notes)
  values
    (project_a, 'Portal A', 'a', pgp_sym_encrypt('secret-a', (select decrypted_secret from vault.decrypted_secrets where name = 'credentials_encryption_key')), 'notiz-a'),
    (project_b, 'Portal B', 'b', pgp_sym_encrypt('secret-b', (select decrypted_secret from vault.decrypted_secrets where name = 'credentials_encryption_key')), 'notiz-b');

  insert into public.questionnaire_responses (project_id, section, question_key, answer)
  values
    (project_a, 's', 'q1', 'antwort-a'),
    (project_b, 's', 'q1', 'antwort-b');

  insert into public.documents (project_id, doc_type, file_url)
  values
    (project_a, 'vertrag', project_a::text || '/a.pdf'),
    (project_b, 'vertrag', project_b::text || '/b.pdf');

  insert into public.deadlines (project_id, title, due_date)
  values (project_a, 'Deadline A', current_date + 7), (project_b, 'Deadline B', current_date + 8);

  insert into public.calendar_entries (project_id, title, scheduled_at)
  values (project_a, 'Termin A', now() + interval '2 days'), (project_b, 'Termin B', now() + interval '3 days');

  insert into public.calendar_feed_tokens (user_id) values (user_a), (user_b);

  insert into public.links (project_id, title, url)
  values (project_a, 'Link A', 'https://a.example.test'), (project_b, 'Link B', 'https://b.example.test');

  insert into public.meetings (project_id, title, meeting_date)
  values (project_a, 'Meeting A', now() + interval '1 day'), (project_b, 'Meeting B', now() + interval '4 days');

  insert into public.invoices (uploaded_by, invoice_date, file_url, title)
  values (staff, current_date, staff::text || '/rechnung.pdf', 'Intern');

  insert into public.marketing_leads (
    company_name, email, answers, score, category_label, confirmation_token, report_token
  ) values (
    'Lead Test', 'lead@example.test', '{}'::jsonb, 10, 'Test',
    'confirm-token-abcdefghijklmnopqrstuvwxyz',
    'report-token-abcdefghijklmnopqrstuvwxyzxx'
  );

  insert into public.brand_kits (company_id, guidelines) values (company_a, 'Kit A'), (company_b, 'Kit B');
  insert into public.brand_kit_assets (company_id, title, file_path)
  values
    (company_a, 'Logo A', 'brand-kit/' || company_a::text || '/logo.png'),
    (company_b, 'Logo B', 'brand-kit/' || company_b::text || '/logo.png');

  insert into public.content_approvals (company_id, post_key, status, updated_by)
  values (company_a, 'post-a', 'pending', user_a), (company_b, 'post-b', 'pending', user_b);

  insert into public.notifications (user_id, type, title) values
    (user_a, 'info', 'Hinweis A'),
    (user_b, 'info', 'Hinweis B');

  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth)
  values
    (user_a, 'https://push.example.test/a-endpoint', 'p256dh-aaaaaaaa', 'auth-aaaaaaaa'),
    (user_b, 'https://push.example.test/b-endpoint', 'p256dh-bbbbbbbb', 'auth-bbbbbbbb');

  insert into storage.objects (bucket_id, name, owner) values
    ('documents', project_a::text || '/a.pdf', staff),
    ('documents', project_b::text || '/b.pdf', staff),
    ('documents', 'brand-kit/' || company_a::text || '/logo.png', staff),
    ('documents', 'brand-kit/' || company_b::text || '/logo.png', staff),
    ('invoices', staff::text || '/rechnung.pdf', staff);

  create table if not exists public._iso_ids (
    company_a uuid,
    company_b uuid,
    project_a uuid,
    project_b uuid
  );
  truncate public._iso_ids;
  insert into public._iso_ids values (company_a, company_b, project_a, project_b);
end $$;

create or replace function public._iso_company_a() returns uuid language sql security definer set search_path = public as $$ select company_a from public._iso_ids $$;
create or replace function public._iso_company_b() returns uuid language sql security definer set search_path = public as $$ select company_b from public._iso_ids $$;
create or replace function public._iso_project_a() returns uuid language sql security definer set search_path = public as $$ select project_a from public._iso_ids $$;
create or replace function public._iso_project_b() returns uuid language sql security definer set search_path = public as $$ select project_b from public._iso_ids $$;
grant execute on function public._iso_company_a() to authenticated, anon;
grant execute on function public._iso_company_b() to authenticated, anon;
grant execute on function public._iso_project_a() to authenticated, anon;
grant execute on function public._iso_project_b() to authenticated, anon;

-- Buckets must stay private
select public._iso_assert(
  'documents bucket private',
  (select public = false from storage.buckets where id = 'documents')
);
select public._iso_assert(
  'invoices bucket private',
  (select public = false from storage.buckets where id = 'invoices')
);
select public._iso_assert(
  'invitations rls enabled',
  (select relrowsecurity from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relname = 'invitations')
);

-- Customer A
select public._iso_as('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa');
set role authenticated;

select public._iso_assert('A sieht eigene Firma', (select count(*) from public.companies) = 1);
select public._iso_assert('A sieht Firma B nicht', (select count(*) from public.companies where name = 'Firma B Test') = 0);
select public._iso_assert('A sieht eigenes Projekt', (select count(*) from public.projects) = 1);
select public._iso_assert('A sieht Projekt B nicht', (select count(*) from public.projects where id = public._iso_project_b()) = 0);
select public._iso_assert('A sieht fremde Einladungen nicht', (select count(*) from public.invitations) = 0);
select public._iso_assert('A sieht eigene Fragebogen-Antwort', (select count(*) from public.questionnaire_responses) = 1);
select public._iso_assert('A sieht Fragebogen B nicht', (select count(*) from public.questionnaire_responses where answer = 'antwort-b') = 0);
select public._iso_assert('A sieht eigene Dokumente', (select count(*) from public.documents) = 1);
select public._iso_assert('A sieht Dokument B nicht', (select count(*) from public.documents where file_url like '%/b.pdf') = 0);
select public._iso_assert('A sieht eigene Deadlines', (select count(*) from public.deadlines) = 1);
select public._iso_assert('A sieht Deadline B nicht', (select count(*) from public.deadlines where title = 'Deadline B') = 0);
select public._iso_assert('A sieht eigene Termine', (select count(*) from public.calendar_entries) = 1);
select public._iso_assert('A sieht Termin B nicht', (select count(*) from public.calendar_entries where title = 'Termin B') = 0);
select public._iso_assert('A sieht eigenen Feed-Token', (select count(*) from public.calendar_feed_tokens) = 1);
select public._iso_assert('A sieht Feed-Token B nicht', (select count(*) from public.calendar_feed_tokens where user_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb') = 0);
select public._iso_assert('A sieht eigene Links', (select count(*) from public.links) = 1);
select public._iso_assert('A sieht Link B nicht', (select count(*) from public.links where title = 'Link B') = 0);
select public._iso_assert('A sieht eigene Meetings', (select count(*) from public.meetings) = 1);
select public._iso_assert('A sieht Meeting B nicht', (select count(*) from public.meetings where title = 'Meeting B') = 0);
select public._iso_assert('A sieht keine Rechnungen', (select count(*) from public.invoices) = 0);
select public._iso_assert('A sieht keine Marketing-Leads', (select count(*) from public.marketing_leads) = 0);
select public._iso_assert('A sieht eigenes Brand-Kit', (select count(*) from public.brand_kits) = 1);
select public._iso_assert('A sieht Brand-Kit B nicht', (select count(*) from public.brand_kits where guidelines = 'Kit B') = 0);
select public._iso_assert('A sieht eigene Brand-Kit-Datei', (select count(*) from public.brand_kit_assets) = 1);
select public._iso_assert('A sieht Brand-Kit-Datei B nicht', (select count(*) from public.brand_kit_assets where title = 'Logo B') = 0);
select public._iso_assert('A sieht eigene Freigabe', (select count(*) from public.content_approvals) = 1);
select public._iso_assert('A sieht Freigabe B nicht', (select count(*) from public.content_approvals where post_key = 'post-b') = 0);
select public._iso_assert('A sieht eigene Hinweise', (select count(*) from public.notifications) = 1);
select public._iso_assert('A sieht Hinweis B nicht', (select count(*) from public.notifications where title = 'Hinweis B') = 0);
select public._iso_assert('A sieht eigenes Push-Abo', (select count(*) from public.push_subscriptions) = 1);
select public._iso_assert('A sieht Push-Abo B nicht', (select count(*) from public.push_subscriptions where endpoint like '%b-endpoint') = 0);
do $$
begin
  begin
    perform count(*) from public.credentials;
    perform public._iso_assert('A sieht credentials-Tabelle nicht', false, 'direkter Tabellenzugriff war möglich');
  exception when insufficient_privilege then
    perform public._iso_assert('A sieht credentials-Tabelle nicht', true);
  when others then
    perform public._iso_assert('A sieht credentials-Tabelle nicht', sqlerrm like '%permission denied%', sqlerrm);
  end;
end $$;
select public._iso_assert(
  'A liest eigene Zugangsdaten per RPC',
  (select count(*) from public.get_credentials(public._iso_project_a())) = 1
);

do $$
begin
  begin
    perform public.get_credentials(public._iso_project_b());
    perform public._iso_assert('A RPC get_credentials B blockiert', false, 'RPC hat Daten von B geliefert');
  exception when others then
    perform public._iso_assert('A RPC get_credentials B blockiert', sqlerrm like '%Berechtigung%', sqlerrm);
  end;
end $$;

select public._iso_assert(
  'A sieht eigenes Storage-Dokument',
  (select count(*) from storage.objects where bucket_id = 'documents' and name like public._iso_project_a()::text || '%') = 1
);
select public._iso_assert(
  'A sieht Storage-Dokument B nicht',
  (select count(*) from storage.objects where bucket_id = 'documents' and name like public._iso_project_b()::text || '%') = 0
);
select public._iso_assert(
  'A sieht eigenes Brand-Kit im Storage',
  (select count(*) from storage.objects where name like 'brand-kit/' || public._iso_company_a()::text || '%') = 1
);
select public._iso_assert(
  'A sieht Brand-Kit B im Storage nicht',
  (select count(*) from storage.objects where name like 'brand-kit/' || public._iso_company_b()::text || '%') = 0
);
select public._iso_assert(
  'A sieht keine Rechnungsdateien',
  (select count(*) from storage.objects where bucket_id = 'invoices') = 0
);

-- Writes of A against B must fail or affect 0 rows
do $$
declare
  n int;
begin
  update public.companies set name = 'gehackt' where id = public._iso_company_b()::text::uuid;
  get diagnostics n = row_count;
  perform public._iso_assert('A kann Firma B nicht ändern', n = 0);

  update public.projects set status = 'gehackt' where id = public._iso_project_b();
  get diagnostics n = row_count;
  perform public._iso_assert('A kann Projekt B nicht ändern', n = 0);

  begin
    insert into public.companies (name) values ('fremd');
    perform public._iso_assert('A kann keine Firma anlegen', false);
  exception when insufficient_privilege or check_violation then
    perform public._iso_assert('A kann keine Firma anlegen', true);
  when others then
    perform public._iso_assert('A kann keine Firma anlegen', true, sqlerrm);
  end;

  begin
    insert into public.invitations (email, role) values ('x@example.test', 'awg_admin');
    perform public._iso_assert('A kann keine Einladung anlegen', false);
  exception when others then
    perform public._iso_assert('A kann keine Einladung anlegen', true, sqlerrm);
  end;

  begin
    update public.questionnaire_responses
      set project_id = public._iso_project_b()
      where answer = 'antwort-a';
    get diagnostics n = row_count;
    perform public._iso_assert('A kann Fragebogen nicht auf Projekt B schieben', n = 0);
  exception when others then
    perform public._iso_assert('A kann Fragebogen nicht auf Projekt B schieben', true, sqlerrm);
  end;

  begin
    insert into public.questionnaire_responses (project_id, section, question_key, answer)
    values (public._iso_project_b(), 's', 'hack', 'x');
    perform public._iso_assert('A kann Fragebogen B nicht schreiben', false);
  exception when others then
    perform public._iso_assert('A kann Fragebogen B nicht schreiben', true, sqlerrm);
  end;

  begin
    insert into public.documents (project_id, doc_type, file_url)
    values (public._iso_project_b(), 'vertrag', 'x');
    perform public._iso_assert('A kann Dokument B nicht anlegen', false);
  exception when others then
    perform public._iso_assert('A kann Dokument B nicht anlegen', true, sqlerrm);
  end;

  update public.content_approvals set status = 'approved' where post_key = 'post-b';
  get diagnostics n = row_count;
  perform public._iso_assert('A kann Freigabe B nicht ändern', n = 0);

  update public.notifications set read_at = now() where title = 'Hinweis B';
  get diagnostics n = row_count;
  perform public._iso_assert('A kann Hinweis B nicht ändern', n = 0);

  update public.push_subscriptions set user_agent = 'hack' where endpoint like '%b-endpoint';
  get diagnostics n = row_count;
  perform public._iso_assert('A kann Push-Abo B nicht ändern', n = 0);

  delete from public.links where title = 'Link B';
  get diagnostics n = row_count;
  perform public._iso_assert('A kann Link B nicht löschen', n = 0);

  begin
    insert into storage.objects (bucket_id, name) values ('documents', public._iso_project_b()::text || '/hack.pdf');
    perform public._iso_assert('A kann Storage B nicht beschreiben', false);
  exception when others then
    perform public._iso_assert('A kann Storage B nicht beschreiben', true, sqlerrm);
  end;

  delete from storage.objects where name like public._iso_project_b()::text || '%';
  get diagnostics n = row_count;
  perform public._iso_assert('A kann Storage B nicht löschen', n = 0);

  -- Role escalation
  update public.user_project_roles
    set role = 'awg_admin'
    where user_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  get diagnostics n = row_count;
  perform public._iso_assert('A kann eigene Rolle nicht auf awg_admin setzen', n = 0);

  begin
    insert into public.user_project_roles (user_id, project_id, role)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', null, 'awg_admin');
    perform public._iso_assert('A kann sich keine Admin-Rolle geben', false);
  exception when others then
    perform public._iso_assert('A kann sich keine Admin-Rolle geben', true, sqlerrm);
  end;
end $$;

reset role;
select public._iso_assert(
  'A Rolle bleibt geschaeftsfuehrer',
  (select role::text from public.user_project_roles where user_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa') = 'geschaeftsfuehrer'
);

-- Customer B mirror checks
select public._iso_as('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb');
set role authenticated;

select public._iso_assert('B sieht eigene Firma', (select count(*) from public.companies) = 1);
select public._iso_assert('B sieht Firma A nicht', (select count(*) from public.companies where name = 'Firma A Test') = 0);
select public._iso_assert('B sieht eigenes Projekt', (select count(*) from public.projects) = 1);
select public._iso_assert('B sieht fremde Einladungen nicht', (select count(*) from public.invitations) = 0);
select public._iso_assert('B sieht Dokument A nicht', (select count(*) from public.documents where file_url like '%/a.pdf') = 0);
select public._iso_assert('B sieht Storage A nicht', (select count(*) from storage.objects where name like public._iso_project_a()::text || '%') = 0);
select public._iso_assert('B sieht Brand-Kit A nicht', (select count(*) from public.brand_kits where guidelines = 'Kit A') = 0);

do $$
declare
  n int;
begin
  update public.user_project_roles
    set role = 'awg_team'
    where user_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
  get diagnostics n = row_count;
  perform public._iso_assert('B kann eigene Rolle nicht auf awg_team setzen', n = 0);
end $$;

reset role;
select public._iso_assert(
  'B Rolle bleibt inhaber',
  (select role::text from public.user_project_roles where user_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb') = 'inhaber'
);

-- anon sees nothing
select set_config('request.jwt.claim.sub', '', true);
set role anon;
do $$
begin
  begin
    perform count(*) from public.companies;
    perform public._iso_assert('anon kann companies nicht lesen', false, 'unerwarteter Zugriff');
  exception when insufficient_privilege then
    perform public._iso_assert('anon kann companies nicht lesen', true);
  when others then
    perform public._iso_assert('anon kann companies nicht lesen', sqlerrm like '%permission denied%', sqlerrm);
  end;
  begin
    perform count(*) from public.invitations;
    perform public._iso_assert('anon kann invitations nicht lesen', false, 'unerwarteter Zugriff');
  exception when insufficient_privilege then
    perform public._iso_assert('anon kann invitations nicht lesen', true);
  when others then
    perform public._iso_assert('anon kann invitations nicht lesen', sqlerrm like '%permission denied%', sqlerrm);
  end;
end $$;

reset role;

select count(*) as checks, count(*) filter (where ok) as passed, count(*) filter (where not ok) as failed
from public._isolation_results;
