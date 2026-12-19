# AWG Supabase Auth E-Mail-Vorlagen

Diese Dateien sind **nicht** automatisch live. Bitte im Supabase Dashboard unter
**Authentication → Email Templates** die jeweilige Vorlage öffnen, Betreff und HTML einfügen und speichern.

Die App selbst versendet Einladungen und die Marketinganalyse-Bestätigung
über SMTP (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`).
Resend (`RESEND_API_KEY`) bleibt nur der Fallback, wenn SMTP nicht gesetzt ist.

Eingeladene Personen legen ihr Konto über `/einladung/[token]` an und sind
danach direkt angemeldet. Dafür wird keine zweite Supabase-„Confirm signup“-Mail
verschickt.

Supabase Auth versendet weiterhin selbst, falls die jeweilige Vorlage greift:

| Datei | Supabase-Vorlage | Betreff |
| --- | --- | --- |
| `confirm-signup.html` | Confirm signup | Bitte bestätige deine E-Mail-Adresse – AWG |
| `invite-user.html` | Invite user | Einladung zu AWG |
| `magic-link.html` | Magic Link | Dein Anmeldelink für AWG |
| `reset-password.html` | Reset Password | Passwort zurücksetzen – AWG |
| `change-email.html` | Change Email Address | Neue E-Mail-Adresse bestätigen – AWG |

Alle Vorlagen nutzen `{{ .ConfirmationURL }}`. Das Logo liegt unter
`https://awg-phi.vercel.app/AWG_logo_weis.png`.
