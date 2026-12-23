-- AWG LIVE: kurze Prüfung nach setup.sql
-- Erwartet: alle Zähler stimmen, beide Buckets sind privat, invitations hat RLS.

select
  (select count(*) from information_schema.tables
    where table_schema = 'public'
      and table_name in (
        'companies', 'projects', 'user_project_roles', 'invitations', 'credentials',
        'questionnaire_responses', 'documents', 'deadlines', 'calendar_entries',
        'calendar_feed_tokens', 'links', 'meetings', 'invoices', 'marketing_leads',
        'brand_kits', 'brand_kit_assets', 'content_approvals', 'notifications',
        'push_subscriptions'
      )) as tabellen_soll_19,
  (select count(*) from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname in (
        'has_project_access', 'is_awg_staff', 'is_awg_admin', 'can_view_all_invoices',
        'can_read_brand_kit', 'add_credential', 'get_credentials', 'delete_credential',
        'accept_invitation', 'get_encryption_key'
      )) as funktionen_soll_10,
  (select relrowsecurity from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relname = 'invitations') as einladungen_rls_an,
  (select public from storage.buckets where id = 'documents') as documents_oeffentlich,
  (select public from storage.buckets where id = 'invoices') as invoices_oeffentlich,
  (select count(*) from vault.decrypted_secrets
    where name = 'credentials_encryption_key') as vault_schluessel_soll_1,
  (select count(*) from public.companies) as firmen_soll_0,
  (select count(*) from public.projects) as projekte_soll_0,
  (select count(*) from public.marketing_leads) as leads_soll_0;
