-- Migration: Metricool-Brand je Kundenfirma für den Content-Kalender
-- Im Supabase SQL Editor ausführen (nach den bestehenden migration_*.sql).
--
-- Idempotent und datenneutral:
--   ADD COLUMN IF NOT EXISTS lässt vorhandene Zeilen unberührt (neue Werte sind NULL),
--   der Check wird nur angelegt, wenn er noch fehlt,
--   es wird nichts aktualisiert oder gelöscht.
-- Diese Datei wird nicht automatisch gegen die Live-Datenbank ausgeführt.

alter table public.companies
  add column if not exists metricool_blog_id text;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'companies_metricool_blog_id_format'
      and conrelid = 'public.companies'::regclass
  ) then
    alter table public.companies
      add constraint companies_metricool_blog_id_format
      check (
        metricool_blog_id is null
        or metricool_blog_id ~ '^[A-Za-z0-9]{1,64}$'
      );
  end if;
end $$;

comment on column public.companies.metricool_blog_id is
  'Metricool-blogId der verknüpften Brand. Kein API-Token.';
