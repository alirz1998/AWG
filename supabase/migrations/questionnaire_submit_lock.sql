-- Migration: Fragebogen nach dem Absenden sperren
-- Im Supabase SQL Editor ausführen (nach schema.sql und migration_questionnaire.sql).
-- Additiv und wiederholbar: legt nur die neue Tabelle questionnaire_submissions
-- und angepasste Schreibregeln an. Bestehende Antworten in
-- questionnaire_responses werden nicht verändert und nichts wird gelöscht.
-- Diese Datei wird nicht automatisch gegen die Live-Datenbank ausgeführt.

do $$
declare
  table_created boolean := to_regclass('public.questionnaire_submissions') is null;
begin
  create table if not exists public.questionnaire_submissions (
    project_id uuid primary key references public.projects (id) on delete cascade,
    submitted_at timestamptz not null default now(),
    submitted_by uuid references auth.users (id) on delete set null
  );

  -- Einmalig beim ersten Anlegen: Projekte mit allen 12 aktuellen Fragen
  -- gelten als bereits abgeschickt. Späteres erneutes Ausführen setzt eine
  -- Freigabe durch AWG nicht zurück.
  if table_created then
    insert into public.questionnaire_submissions (project_id, submitted_at)
    select project_id, coalesce(max(updated_at), now())
    from public.questionnaire_responses
    where question_key in (
      'fokus_angebot',
      'auftragswert',
      'kundenquelle',
      'wunschkunde',
      'kaufausloeser',
      'einwaende',
      'wettbewerb_unterschied',
      'beweise',
      'tonalitaet_nogos',
      'kamera_gesicht',
      'material_kanaele',
      'ziel_90_tage'
    )
    group by project_id
    having count(distinct question_key) = 12
    on conflict (project_id) do nothing;
  end if;
end
$$;

alter table public.questionnaire_submissions enable row level security;

create or replace function public.questionnaire_is_submitted(p_project_id uuid)
returns boolean
language sql
stable
security invoker
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.questionnaire_submissions
    where project_id = p_project_id
  );
$$;

revoke all on function public.questionnaire_is_submitted(uuid) from public, anon;
grant execute on function public.questionnaire_is_submitted(uuid) to authenticated, service_role;

drop policy if exists "Nutzer sehen eigene Fragebogen-Abgabe" on public.questionnaire_submissions;
create policy "Nutzer sehen eigene Fragebogen-Abgabe" on public.questionnaire_submissions
  for select
  to authenticated
  using (
    (select public.has_project_access(project_id))
    or (select public.is_awg_staff())
  );

drop policy if exists "Kunde schickt eigenen Fragebogen ab" on public.questionnaire_submissions;
create policy "Kunde schickt eigenen Fragebogen ab" on public.questionnaire_submissions
  for insert
  to authenticated
  with check (
    (select public.has_project_access(project_id))
    and not (select public.is_awg_staff())
  );

drop policy if exists "Staff gibt Fragebogen wieder frei" on public.questionnaire_submissions;
create policy "Staff gibt Fragebogen wieder frei" on public.questionnaire_submissions
  for delete
  to authenticated
  using ((select public.is_awg_staff()));

grant select, insert, delete on table public.questionnaire_submissions to authenticated;
grant all on table public.questionnaire_submissions to service_role;

-- Alte Schreibregeln erlaubten jederzeit Upsert. Nach dem Absenden darf der
-- Kunde Antworten weder neu anlegen noch überschreiben. AWG-Staff bleibt schreibberechtigt.
drop policy if exists "Nutzer schreiben eigene Fragebogen-Antworten" on public.questionnaire_responses;
drop policy if exists "Nutzer aktualisieren eigene Fragebogen-Antworten" on public.questionnaire_responses;
drop policy if exists "Kunde schreibt Fragebogen solange offen" on public.questionnaire_responses;
drop policy if exists "Kunde aktualisiert Fragebogen solange offen" on public.questionnaire_responses;

create policy "Kunde schreibt Fragebogen solange offen" on public.questionnaire_responses
  for insert
  to authenticated
  with check (
    (select public.is_awg_staff())
    or (
      (select public.has_project_access(project_id))
      and not public.questionnaire_is_submitted(project_id)
    )
  );

create policy "Kunde aktualisiert Fragebogen solange offen" on public.questionnaire_responses
  for update
  to authenticated
  using (
    (select public.is_awg_staff())
    or (
      (select public.has_project_access(project_id))
      and not public.questionnaire_is_submitted(project_id)
    )
  )
  with check (
    (select public.is_awg_staff())
    or (
      (select public.has_project_access(project_id))
      and not public.questionnaire_is_submitted(project_id)
    )
  );
