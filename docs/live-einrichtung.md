# LIVE einrichten (Supabase + Vercel)

Diese Anleitung ist für Ali. Du brauchst nur Handy oder Browser. Es kommen **keine** echten Kundendaten und **keine** Schlüssel in den Chat oder ins Repo.

Das bisherige Supabase-Projekt bleibt TEST (London). LIVE ist eine **neue** Organisation und ein **neues** Projekt in Frankfurt.

Spätere Adresse der App: `https://app.awgit.at`

---

## 1. Neue Supabase-Organisation und Projekt anlegen

1. Öffne [https://supabase.com/dashboard](https://supabase.com/dashboard) und melde dich an.
2. Lege eine **neue Organisation** nur für LIVE an. Die TEST-Organisation nicht verwenden.
3. Lege in dieser Organisation ein **neues Projekt** an.
4. Als Region **Central EU (Frankfurt)** wählen, Kennung `eu-central-1`. Die Region lässt sich später nicht mehr ändern. Nicht „Europe“ als Sammelregion nehmen, weil dort auch London liegen kann.
5. Datenbank-Passwort in einem Passwortmanager speichern. Nicht in WhatsApp, Mail oder Chat schicken.
6. Warten, bis das Projekt fertig ist.

Keinem Bot, keiner KI und keiner fremden Person Zugang zu diesem LIVE-Projekt geben.

---

## 2. Datenbank mit einer SQL-Datei anlegen

1. Im LIVE-Projekt links **SQL Editor** öffnen.
2. **New Query** wählen.
3. Im Repo die Datei `supabase/live/setup.sql` öffnen, den **ganzen** Inhalt kopieren und einfügen.
4. **Run** drücken (`ctrl+enter` bzw. `cmd+enter` geht auch).
5. Es darf keine rote Fehlermeldung kommen.

Die Datei legt Tabellen, Regeln, private Datei-Ordner und einen zufälligen Schlüssel für Zugangsdaten an. Sie legt **keine** Firmen und **keine** Personen an.

### Prüfen, ob es geklappt hat

1. Wieder **SQL Editor** → **New Query**.
2. Inhalt von `supabase/live/verify.sql` einfügen und **Run**.
3. Die Zeile muss so aussehen:
   - `tabellen_soll_19` = 19
   - `funktionen_soll_10` = 10
   - `einladungen_rls_an` = true
   - `documents_oeffentlich` = false
   - `invoices_oeffentlich` = false
   - `vault_schluessel_soll_1` = 1
   - `firmen_soll_0` = 0
   - `projekte_soll_0` = 0
   - `leads_soll_0` = 0

Wenn eine Zahl nicht stimmt: nicht weiterklicken, Screenshot der Fehlermeldung behalten, jemanden Technisches fragen.

Unter **Integrations → Data API**: Die App braucht die Data API. Wenn **Automatically expose new tables** aus ist, müssen die Tabellen aus `setup.sql` trotzdem per Grant erreichbar sein — die Datei setzt diese Rechte selbst.

---

## 3. Anmeldung einstellen

Die App hat **kein** öffentliches Registrieren. Neue Leute kommen nur über einen Einladungslink.

1. **Authentication → URL Configuration**
   - **Site URL:** `https://app.awgit.at`
   - **Redirect URLs:** `https://app.awgit.at/**`
2. In den Auth-Einstellungen **Allow new users to sign up** ausschalten. Dann können sich Fremde nicht selbst ein Konto machen. Bestehende Konten können sich weiter anmelden.
3. Unter **Sign In / Providers** den E-Mail-Anbieter eingeschaltet lassen.
4. **Confirm Email** eingeschaltet lassen. Eingeladene Konten legt die App bereits bestätigt an. Die Bestätigung schützt die übrigen Auth-Mails.

---

## 4. E-Mail über easyname (`office@awgit.at`)

Ohne eigenen SMTP-Server verschickt Supabase Auth fast keine Mails an echte Nutzer.

### In Supabase (Mails von Auth, z. B. Passwort)

1. **Authentication** öffnen und den Bereich für **Custom SMTP** einschalten. Die aktuelle Supabase-Hilfe nennt dafür die Authentication-Settings-Seite.
2. Eintragen:
   - Host: `smtp.easyname.com` (falls das nicht geht: `smtp.wh20.easyname.systems`)
   - Port: `465`
   - User: `office@awgit.at`
   - Passwort: das Postfach-Passwort von easyname
   - Absender: `AWG <office@awgit.at>`
3. Speichern.

### In Vercel (Einladungen und Analyse-Mails der App)

Dieselben Werte kommen später als Umgebungsvariablen nach Vercel (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`). Siehe Liste unten.

---

## 5. E-Mail-Vorlagen einfügen

Vorlagen liegen im Repo unter `supabase/email-templates/`. Auf der **Email Templates**-Seite im Dashboard jede Vorlage öffnen, Betreff und HTML einfügen, speichern.

Vor dem Einfügen in jeder HTML-Datei die Logo-Adresse  
`https://awg-phi.vercel.app/AWG_logo_weis.png`  
ersetzen durch  
`https://app.awgit.at/AWG_logo_weis.png`.

| Datei | Vorlage im Dashboard | Betreff |
| --- | --- | --- |
| `confirm-signup.html` | Confirm signup | Bitte bestätige deine E-Mail-Adresse – AWG |
| `invite-user.html` | Invite user | Einladung zu AWG |
| `magic-link.html` | Magic Link | Dein Anmeldelink für AWG |
| `reset-password.html` | Reset Password | Passwort zurücksetzen – AWG |
| `change-email.html` | Change Email Address | Neue E-Mail-Adresse bestätigen – AWG |

Die App verschickt Einladungen selbst über SMTP. Die Supabase-Vorlage **Invite user** trotzdem setzen, falls Auth doch eine Einladungsmail schickt.

Hinweis: Auf dem Free-Plan können neue Projekte Vorlagen oft erst ändern, wenn Custom SMTP aktiv ist.

---

## 6. Erstes Admin-Konto

Ohne diesen Schritt gibt es niemanden, der Firmen und Einladungen anlegen darf.

1. Zuerst SMTP speichern (Schritt 4).
2. **Authentication → Users**
3. **Add user** → **Send invitation**
4. Deine eigene E-Mail eintragen und einladen.
5. Mail öffnen, Passwort setzen.
6. Im **SQL Editor** die Datei `supabase/live/bootstrap_first_admin.sql` öffnen.
7. `HIER-DEINE-EMAIL@example.com` durch **dieselbe** E-Mail ersetzen.
8. Ausführen.

Die Datei legt **kein** Passwort an. Sie gibt deinem bestehenden Konto nur die Rolle AWG Admin. Wenn schon ein Admin existiert, bricht sie ab.

Danach unter `https://app.awgit.at/login` anmelden. Du solltest den Admin-Bereich sehen.

---

## 7. Vercel: Umgebungsvariablen

Im Vercel-Dashboard das **LIVE**-Projekt öffnen (nicht das TEST-Projekt). Links **Environment Variables**. Name und Wert eintragen, Umgebung **Production** wählen, **Save**. Danach das Projekt **neu deployen**, sonst gelten die alten Werte weiter.

Schlüssel nie in den Chat, nie ins Repo, nie als `NEXT_PUBLIC_` speichern, außer die Tabelle sagt ausdrücklich, dass der Wert öffentlich ist.

Projekt-URL und Schlüssel: im Supabase-LIVE-Projekt **Connect** oder **Settings → API Keys**. Die App liest weiter die bisherigen Namen `NEXT_PUBLIC_SUPABASE_ANON_KEY` und `SUPABASE_SERVICE_ROLE_KEY`. Wenn das Dashboard einen Publishable Key (`sb_publishable_...`) und einen Secret Key (`sb_secret_...`) zeigt, den Publishable Key in `NEXT_PUBLIC_SUPABASE_ANON_KEY` und den Secret Key in `SUPABASE_SERVICE_ROLE_KEY` eintragen. Die alten `anon`- und `service_role`-Schlüssel funktionieren parallel, bis sie abgeschaltet werden.

| Name | Pflicht zum Start? | Woher der Wert kommt | Öffentlich? |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | ja | Supabase LIVE: Project URL | ja, darf in den Browser |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | ja | Supabase LIVE: Publishable Key oder legacy `anon` | ja, darf in den Browser |
| `SUPABASE_SERVICE_ROLE_KEY` | ja | Supabase LIVE: Secret Key oder legacy `service_role` | nein, Secret |
| `NEXT_PUBLIC_APP_URL` | ja für LIVE | `https://app.awgit.at` | ja |
| `SMTP_HOST` | ja für Mails | easyname, `smtp.easyname.com` | Config |
| `SMTP_PORT` | ja für Mails | `465` | Config |
| `SMTP_USER` | ja für Mails | `office@awgit.at` | Config |
| `SMTP_PASS` | ja für Mails | Passwort des Postfachs `office@awgit.at` | nein, Secret |
| `SMTP_FROM` | empfohlen | `AWG <office@awgit.at>` | Config |
| `ANTHROPIC_API_KEY` | **nein, leer lassen** | noch nicht setzen | — |
| `METRICOOL_CLIENT_BRANDS_ENABLED` | **nicht setzen** oder `false` | bleibt aus | Config |
| `METRICOOL_API_TOKEN` | nein zum ersten Start | Metricool, nur Server | nein, Secret |
| `METRICOOL_USER_ID` | nein zum ersten Start | Metricool, nur Server | Config |
| `RESEND_API_KEY` | nein, SMTP reicht | nur Fallback, LIVE zuerst ohne | nein, Secret |
| `RESEND_FROM_EMAIL` | nein | nur wenn Resend genutzt wird | Config |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | nein für Push später | `npx web-push generate-vapid-keys` | ja |
| `VAPID_PRIVATE_KEY` | nein für Push später | dasselbe Schlüsselpaar | nein, Secret |
| `VAPID_SUBJECT` | nein für Push später | `mailto:office@awgit.at` | Config |
| `CRON_SECRET` | nein zum ersten Start | selbst erzeugen, langer Zufallswert | nein, Secret |
| `NEXT_PUBLIC_SITE_URL` | nein | optional, sonst gilt `NEXT_PUBLIC_APP_URL` | ja |

`METRICOOL_CLIENT_BRANDS_ENABLED` bleibt aus. Kunden sehen den Content-Kalender dann noch nicht über fremde Metricool-Brands.

`ANTHROPIC_API_KEY` bleibt beim ersten Start leer. Die Oberfläche zeigt derzeit keinen Assistenten. Nutzer sehen deshalb keinen kaputten Chat.

---

## 8. Was du nicht tun sollst

- TEST-Projekt in London nicht umbauen und nicht mit LIVE vermischen.
- `supabase/seed_example_data.sql` auf LIVE **nicht** ausführen.
- Keine echten Kundendaten aus TEST nach LIVE kopieren, bevor das bewusst entschieden ist.
- Secret Key und Datenbank-Passwort niemandem schicken, auch keinem Assistenten.
