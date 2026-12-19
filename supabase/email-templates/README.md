# AWG Supabase Auth E-Mail-Vorlagen

Diese Dateien sind **nicht** automatisch live. Bitte im Supabase Dashboard unter
**Authentication → Email Templates** die jeweilige Vorlage öffnen, Betreff und HTML einfügen und speichern.

Die App selbst versendet über Resend:

- Marketinganalyse-Bestätigung (`/analyse`)
- Einladungen aus **Kunden / Person einladen**, **Team-Mitglied einladen** und **Projekt hinzufügen**

Supabase Auth versendet weiterhin selbst:

| Datei | Supabase-Vorlage | Betreff |
| --- | --- | --- |
| `confirm-signup.html` | Confirm signup | Bitte bestätige deine E-Mail-Adresse – AWG |
| `invite-user.html` | Invite user | Einladung zu AWG |
| `magic-link.html` | Magic Link | Dein Anmeldelink für AWG |
| `reset-password.html` | Reset Password | Passwort zurücksetzen – AWG |
| `change-email.html` | Change Email Address | Neue E-Mail-Adresse bestätigen – AWG |

Alle Vorlagen nutzen `{{ .ConfirmationURL }}`. Das Logo liegt unter
`https://awg-phi.vercel.app/AWG_logo_weis.png`.
