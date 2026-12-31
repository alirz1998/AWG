-- Erfundene Firmen und Personen für den lokalen Chat-Test.

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'kunde-a@example.test'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'kunde-b@example.test'),
  ('11111111-1111-4111-8111-111111111111', 'team-1@example.test'),
  ('22222222-2222-4222-8222-222222222222', 'team-2@example.test'),
  ('33333333-3333-4333-8333-333333333333', 'admin@example.test')
on conflict (id) do nothing;

insert into public.companies (id, name) values
  ('c1111111-1111-4111-8111-111111111111', 'Firma A Test'),
  ('c2222222-2222-4222-8222-222222222222', 'Firma B Test')
on conflict (id) do nothing;

insert into public.projects (id, company_id, service_type) values
  ('d1111111-1111-4111-8111-111111111111', 'c1111111-1111-4111-8111-111111111111', 'webdesign'),
  ('d2222222-2222-4222-8222-222222222222', 'c2222222-2222-4222-8222-222222222222', 'webdesign')
on conflict (id) do nothing;

insert into public.user_project_roles (user_id, project_id, role) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'd1111111-1111-4111-8111-111111111111', 'geschaeftsfuehrer'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'd2222222-2222-4222-8222-222222222222', 'geschaeftsfuehrer'),
  ('11111111-1111-4111-8111-111111111111', null, 'awg_team'),
  ('22222222-2222-4222-8222-222222222222', null, 'awg_team'),
  ('33333333-3333-4333-8333-333333333333', null, 'awg_admin');
