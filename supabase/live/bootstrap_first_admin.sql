-- AWG LIVE: ersten Admin setzen.
-- Erst ausführen, NACHDEM das Konto unter Authentication → Users existiert.
-- Die E-Mail unten durch die eigene Adresse ersetzen. Nur einmal ausführen.
--
-- Sicherheit:
--   * legt kein Auth-Konto an und setzt kein Passwort
--   * bricht ab, wenn schon ein awg_admin existiert
--   * vergibt nur die Rolle awg_admin ohne Projekt

do $$
declare
  v_email text := 'HIER-DEINE-EMAIL@example.com';
  v_user_id uuid;
begin
  if v_email = 'HIER-DEINE-EMAIL@example.com' or position('@' in v_email) < 2 then
    raise exception 'Bitte zuerst die eigene E-Mail-Adresse in dieser Datei eintragen.';
  end if;

  if exists (
    select 1 from public.user_project_roles where role::text = 'awg_admin'
  ) then
    raise exception 'Es gibt bereits einen AWG Admin. Diese Datei nicht erneut ausführen.';
  end if;

  select id into v_user_id
  from auth.users
  where lower(email) = lower(v_email);

  if v_user_id is null then
    raise exception 'Kein Konto mit dieser E-Mail. Zuerst unter Authentication → Users anlegen.';
  end if;

  insert into public.user_project_roles (user_id, project_id, role)
  values (v_user_id, null, 'awg_admin');
end $$;
