-- Migration: Security-Hardening für SECURITY DEFINER-Funktionen und Zugangsdaten
-- Im Supabase SQL Editor ausführen (nach den bestehenden migration_*.sql).
--
-- Diese Änderungen sind auf der Live-Datenbank bereits ausgeführt und geprüft.
-- Die Datei hält sie idempotent fest, damit der Stand im Repo nachvollziehbar bleibt.
-- Erneutes Ausführen ändert einen bereits gehärteten Stand nicht:
--   REVOKE ist wirkungslos, wenn das Recht schon fehlt,
--   ALTER FUNCTION ... SET search_path setzt denselben Wert erneut,
--   DROP COLUMN IF EXISTS überspringt eine schon entfernte Spalte.
--
-- Geprüft gegen src/ und supabase/: kein App-Code liest password_plaintext_backup
-- oder ruft get_encryption_key auf. Zugangsdaten laufen weiter über die
-- RPCs add_credential, get_credentials und delete_credential (Rolle authenticated).
-- accept_invitation bleibt für authenticated aufrufbar. has_project_access,
-- is_awg_staff und can_view_all_invoices behalten EXECUTE, weil Policies und
-- die App sie brauchen; bei ihnen wird nur der search_path festgesetzt.

-- 1) Vault-Schlüssel nicht mehr direkt über die Data API abrufbar.
--    Andere SECURITY DEFINER-Funktionen desselben Owners dürfen die Funktion
--    intern weiter aufrufen.
revoke execute on function public.get_encryption_key() from public, anon, authenticated;

-- 2) Diese RPCs nur noch für eingeloggte Nutzer (authenticated).
--    Die Funktionen prüfen die Berechtigung weiterhin selbst.
revoke execute on function public.accept_invitation(uuid) from public, anon;
revoke execute on function public.add_credential(uuid, text, text, text, text) from public, anon;
revoke execute on function public.get_credentials(uuid) from public, anon;
revoke execute on function public.delete_credential(uuid) from public, anon;

-- 3) search_path festsetzen, damit niemand Funktionen über einen
--    manipulierten search_path überschatten kann (pg_temp steht absichtlich zuletzt).
--    extensions bleibt enthalten, weil pgcrypto (pgp_sym_encrypt/decrypt) dort liegt.
alter function public.get_encryption_key() set search_path = public, extensions, pg_temp;
alter function public.add_credential(uuid, text, text, text, text) set search_path = public, extensions, pg_temp;
alter function public.get_credentials(uuid) set search_path = public, extensions, pg_temp;
alter function public.delete_credential(uuid) set search_path = public, extensions, pg_temp;
alter function public.accept_invitation(uuid) set search_path = public, extensions, pg_temp;
alter function public.has_project_access(uuid) set search_path = public, extensions, pg_temp;
alter function public.is_awg_staff() set search_path = public, extensions, pg_temp;
alter function public.can_view_all_invoices() set search_path = public, extensions, pg_temp;

-- 4) Klartext-Backup aus der Verschlüsselungs-Migration entfernen, falls noch vorhanden.
alter table public.credentials drop column if exists password_plaintext_backup;
