# AWG Onboarding App — v1

## Was schon drin ist
- Next.js-Projekt mit Tailwind, TypeScript
- Supabase angebunden (Client + Server)
- Datenbankschema (`supabase/schema.sql`) für: companies, projects, user_project_roles,
  invitations, credentials, questionnaire_responses, documents — inkl. Zugriffsregeln
  (Row Level Security), sodass ein Kunde nur sein eigenes Projekt sieht
- Login-Seite (`/login`)
- Einladungs-Registrierungsseite (`/einladung/[token]`)

## Nächste Schritte, um es lokal laufen zu lassen
1. `.env.local.example` zu `.env.local` kopieren und mit deinen Supabase-Werten füllen
   (Supabase Dashboard -> Project Settings -> API)
2. In Supabase: SQL Editor öffnen, Inhalt von `supabase/schema.sql` einfügen und ausführen,
   danach der Reihe nach auch alle `supabase/migration_*.sql`-Dateien ausführen
3. `npm install`
4. `npm run dev`
5. Im Browser: http://localhost:3000/login

Erledigt seit der ersten Version:
- Einladung annehmen läuft über eine Datenbank-Funktion (`accept_invitation`,
  siehe `migration_admin_invites.sql`) statt über eine eigene API-Route
- Admin-Ansicht: neue Einladung erstellen
- Dashboard für Kunden: Zugangsdaten
- Verträge/Angebote/Rechnungen/Dokumente: Admin lädt sie hoch
  (`/admin/dokumente`, privater Storage-Bucket `documents`), Kunden sehen und
  laden sie im Dashboard herunter (zeitlich begrenzte Download-Links)
- Neue AWG-Team-Mitglieder per Einladungslink hinzufügen (`/admin/team`,
  braucht `migration_staff_invites.sql`) — läuft über denselben
  Einladungs-Mechanismus wie Kunden, nur ohne Firma/Projekt
- Vorname/Nachname werden bei der Registrierung abgefragt (gespeichert in
  Supabase Auth user metadata) und im Dashboard als "Willkommen, Vorname"
  angezeigt, statt der E-Mail-Adresse. Gilt nur für neu registrierte
  Konten — bereits bestehende Konten ohne Namen zeigen weiterhin die
  E-Mail-Adresse als Fallback.
- Dashboard-Ansicht für AWG-Team: `/admin/projekte` zeigt alle Firmen/Projekte,
  `/admin/projekte/[id]` zeigt für ein einzelnes Projekt genau das, was der
  Kunde selbst sieht (Zugangsdaten, Zielgruppenanalyse, Dokumente) —
  read-only für Staff
- Zielgruppenanalyse-Fragebogen (`/fragebogen`, braucht
  `migration_questionnaire.sql`): feste Multiple-Choice-Fragen mit optionalem
  Freitext-Feld pro Frage. Kunde kann die Antworten jederzeit erneut öffnen
  und aktualisieren (Upsert pro Projekt+Frage). AWG-Team sieht die
  aktuellen Antworten im Dashboard und unter `/admin/projekte/[id]`, und
  darf sie auch selbst bearbeiten (`/fragebogen?project=<id>`)
- Kunden und Projekte sind in der Admin-Ansicht getrennt: `/admin/kunden`
  zeigt alle Firmen, `/admin/kunden/[id]` zeigt eine Firma mit all ihren
  Projekten (eine Firma kann mehrere Projekte haben — war schon im
  Datenmodell so, jetzt auch in der UI sichtbar). Von einem Projekt
  (`/admin/projekte/[id]`) geht es zurück zur zugehörigen Firma. Kunden mit
  mehreren eigenen Projekten sehen im Dashboard einen Umschalter zwischen
  ihren Projekten
- Links, die AWG dem Kunden bereitstellt, z. B. geteilte Ordner oder externe
  Formulare (`/admin/links`, braucht `migration_links.sql`) — landen als
  eigener Abschnitt im Dashboard/`/admin/projekte/[id]`
- Design an awgit.at angelehnt: große abgerundete Karten (`--card`) statt
  dünner Rahmen, dunkle Pill-Eingabefelder (`--field`) statt weißer
  Formularfelder, durchgängig `rounded-full` bei Buttons/Inputs, hellere/
  größere Überschriften. Farb-Tokens liegen in `globals.css`
- Login-Seite hat jetzt wie die Hero auf awgit.at gestreute, leicht rotierte
  Projektfotos (direkt von awgit.at eingebunden), in einem oberen/unteren
  Rand-Bereich (kollidiert dadurch auf jeder Bildschirmbreite nicht mit der
  Karte). Der gepunktete Hintergrund sitzt auf `body` in `globals.css`,
  gilt also für die ganze App, nicht nur `/login`
- Footer (Links, Kontakt, Impressum, Datenschutzerklärung, "Nach oben") auf
  allen Seiten nach dem Login (`/dashboard`, `/admin/*`, `/fragebogen`) —
  dafür liegen diese Routen jetzt unter `src/app/(app)/` (eigenes Layout mit
  Footer), was die URLs nicht ändert. `/login` und `/einladung/...` bleiben
  ohne Footer
- Buchhaltung (`/admin/buchhaltung`, braucht `migration_buchhaltung.sql`):
  Team-Mitglieder scannen eine Rechnung mit dem Handy (Datei-Auswahl ohne
  erzwungene Kamera, damit iOS die native "Dokument scannen"-Option
  anbietet) und legen sie mit Rechnungsdatum ab, gruppiert nach Monat.
  Normales Team sieht nur die eigenen Rechnungen, `awg_admin` und die neue
  Rolle `buchhaltung` sehen alle. Ein reiner Buchhaltungs-Zugang (Rolle
  `buchhaltung`, einladbar über `/admin/team`) landet nach dem Login direkt
  auf dieser Seite und sieht sonst keine Kundendaten
- Kalender-Abo (`/kalender-abo`, braucht `migration_calendar_feed.sql` und
  die neue Umgebungsvariable `SUPABASE_SERVICE_ROLE_KEY`): jedes Konto
  (Staff und Kunde) bekommt einen persönlichen, geheimen Link
  (`/api/kalender/[token]`), den man als abonnierten Kalender in Apple
  Kalender (oder jeder anderen Kalender-App) einträgt — alle Deadlines,
  Termine und Meetings erscheinen dann automatisch dort, ohne dass man was
  exportieren muss. Einseitig (App → Kalender), Aktualisierung läuft nach
  dem Zeitplan der jeweiligen Kalender-App, nicht sofort. Staff sieht alles
  über alle Kunden hinweg, ein Kunde nur die Termine seiner eigenen
  Projekte
- Drehtermine/Shootings (`/admin/kalender`, braucht
  `migration_calendar_end_time.sql`) haben jetzt optional eine Von/Bis-Zeit
  statt nur einem Startzeitpunkt — wird sowohl in der App (Zeitspanne statt
  Einzelzeit) als auch im Kalender-Abo als echte Dauer übertragen, statt
  dort als Kurz-Eintrag zu landen

## Deployment
Sobald es lokal läuft: Projekt auf GitHub pushen, dann auf vercel.com importieren
und die gleichen Umgebungsvariablen dort eintragen.

Für den E-Mail-Versand in Vercel `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`,
`SMTP_PASS` und optional `SMTP_FROM` setzen. `RESEND_API_KEY` und
`RESEND_FROM_EMAIL` nur als Fallback, wenn SMTP nicht konfiguriert ist.
`SUPABASE_SERVICE_ROLE_KEY` bleibt serverseitig und wird für die
Einladungsregistrierung ohne zweite Bestätigungsmail gebraucht.

Für ein neues LIVE-Projekt die Anleitung `docs/live-einrichtung.md` nutzen
und einmal `supabase/live/setup.sql` im SQL Editor ausführen. Nicht die
einzelnen TEST-Migrationen der Reihe nach auf LIVE anwenden.

Für In-App-Benachrichtigungen zuerst
`supabase/migrations/notifications_and_push.sql` im SQL Editor ausführen.
Die Glocke sieht vorerst nur AWG Admin und AWG Team. Optionaler Handy-Push
braucht `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` und
`VAPID_SUBJECT`. Der Hintergrund-Check für veröffentlichte Beiträge liegt
unter `/api/cron/published-posts-notifications` und erwartet
`Authorization: Bearer $CRON_SECRET`. `vercel.json` enthält bewusst keinen
häufigen Cron, damit ein Hobby-Projekt weiter deployed.
