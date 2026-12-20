import type { Metadata } from 'next'
import Link from 'next/link'
import LegalPageShell from '@/components/LegalPageShell'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Datenschutzerklärung | AWG',
  description: 'Datenschutzerklärung für das AWG-Portal auf app.awgit.at.',
}

const PROCESSING_ROWS = [
  {
    title: 'Login & Benutzerkonto',
    data: 'Name, E-Mail, Firma, Passwort-Hash, Rolle, Login-Zeitpunkte',
    purpose: 'Zugang zum Portal, Kontoverwaltung',
    basis: 'Art. 6 Abs. 1 lit. b DSGVO (Vertrag)',
  },
  {
    title: 'Betrieb & Server-Logs',
    data: 'IP-Adresse, Zeitstempel, Browser/Gerät, aufgerufene Seiten, Fehler',
    purpose: 'Sicherheit, Missbrauchsabwehr, Fehleranalyse',
    basis: 'Art. 6 Abs. 1 lit. f DSGVO (berechtigtes Interesse an sicherem Betrieb)',
  },
  {
    title: 'Datenbank & Dateien',
    data: 'Portal-Inhalte, hochgeladene Dokumente/Belege (inkl. Lieferanten- und Bankdaten auf Belegen)',
    purpose: 'Bereitstellung der Portal-Funktionen',
    basis: 'Art. 6 Abs. 1 lit. b DSGVO; bei Kundendaten im Auftrag: Art. 28 DSGVO',
  },
  {
    title: 'System-E-Mails',
    data: 'E-Mail-Adresse, Inhalt der Benachrichtigung',
    purpose: 'Registrierung, Passwort-Reset, Benachrichtigungen',
    basis: 'Art. 6 Abs. 1 lit. b DSGVO',
  },
  {
    title: 'Dokumenten-Scanner',
    data: 'Kamerabild/Dokument',
    purpose: 'Scannen von Belegen',
    basis:
      'Erfolgt ausschließlich lokal in Ihrem Browser; es werden keine Daten an externe KI- oder OCR-Anbieter übertragen. Gespeichert wird nur, was Sie aktiv hochladen.',
  },
  {
    title: 'Buchhaltung',
    data: 'Rechnungsdaten',
    purpose: 'Erfüllung gesetzlicher Aufbewahrungspflichten',
    basis: 'Art. 6 Abs. 1 lit. c DSGVO iVm § 132 BAO, § 212 UGB',
  },
] as const

export default function DatenschutzPage() {
  return (
    <LegalPageShell title="Datenschutzerklärung">
      <p>Stand: 20.12.2026 · Portal app.awgit.at</p>

      <section className="space-y-3">
        <h2 className="text-base font-medium text-white">1. Verantwortlicher</h2>
        <p>
          Application World (AWG) GmbH, Pachern-Hauptstraße 30/Top 3 u. 4, 8075 Hart bei Graz, Österreich, FN 488194
          h, Landesgericht für ZRS Graz, UID ATU73221337, E-Mail:{' '}
          <a href="mailto:office@awgit.at" className="text-white underline">
            office@awgit.at
          </a>
          . Geschäftsführer: Siavash Mafi. Kontakt in Datenschutzfragen:{' '}
          <a href="mailto:office@awgit.at" className="text-white underline">
            office@awgit.at
          </a>
          .
        </p>
        <p>
          Abgrenzung: Für Ihr Benutzerkonto und den Betrieb des Portals sind wir Verantwortlicher. Daten, die wir im
          Auftrag unserer Kunden verarbeiten (z. B. hochgeladene Belege, Inhalte, Daten von Endkunden unserer Kunden),
          verarbeiten wir als Auftragsverarbeiter nach Art. 28 DSGVO; Verantwortlicher ist dann der jeweilige Kunde.
          Dafür gilt die mit dem Kunden geschlossene Auftragsverarbeitungsvereinbarung.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-base font-medium text-white">2. Welche Daten wir wofür verarbeiten</h2>
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full min-w-[40rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--hairline)] text-white">
                <th className="py-2 pr-3 font-medium">Verarbeitung</th>
                <th className="py-2 pr-3 font-medium">Daten</th>
                <th className="py-2 pr-3 font-medium">Zweck</th>
                <th className="py-2 font-medium">Rechtsgrundlage</th>
              </tr>
            </thead>
            <tbody>
              {PROCESSING_ROWS.map((row) => (
                <tr key={row.title} className="border-b border-[var(--hairline)] align-top">
                  <td className="py-3 pr-3 text-white">{row.title}</td>
                  <td className="py-3 pr-3">{row.data}</td>
                  <td className="py-3 pr-3">{row.purpose}</td>
                  <td className="py-3">{row.basis}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="grid gap-3 md:hidden">
          {PROCESSING_ROWS.map((row) => (
            <article key={row.title} className="rounded-2xl border border-[var(--hairline)] bg-[var(--card-alt)] p-4">
              <h3 className="font-medium text-white">{row.title}</h3>
              <p className="mt-2">
                <span className="text-white">Daten: </span>
                {row.data}
              </p>
              <p className="mt-1">
                <span className="text-white">Zweck: </span>
                {row.purpose}
              </p>
              <p className="mt-1">
                <span className="text-white">Rechtsgrundlage: </span>
                {row.basis}
              </p>
            </article>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-base font-medium text-white">3. Cookies und lokaler Speicher</h2>
        <p>
          Wir verwenden ausschließlich technisch notwendige Cookies bzw. Local Storage für Anmeldung und Sitzung
          (Auth-Token). Diese sind für den von Ihnen gewünschten Dienst unbedingt erforderlich und benötigen keine
          Einwilligung (§ 165 Abs. 3 TKG 2021). Wir setzen keine Analyse-, Werbe- oder Tracking-Tools ein.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-base font-medium text-white">4. Empfänger (Auftragsverarbeiter)</h2>
        <ul className="list-disc space-y-2 pl-5">
          <li>Supabase Pte. Ltd., Singapur – Datenbank, Authentifizierung, Dateispeicher; Speicherort EU (Frankfurt).</li>
          <li>
            Vercel Inc., Covina (Kalifornien), USA – Hosting und Server-Funktionen; Funktionen in Frankfurt (EU),
            Auslieferung über ein globales Netzwerk.
          </li>
          <li>easyname GmbH, Wien, Österreich – E-Mail-Versand.</li>
          <li>Steuerberatung und Behörden, soweit gesetzlich verpflichtet.</li>
        </ul>
        <p>Mit allen Dienstleistern bestehen Auftragsverarbeitungsverträge nach Art. 28 DSGVO.</p>
      </section>

      <section className="space-y-3">
        <h2 className="text-base font-medium text-white">5. Übermittlung in Drittländer</h2>
        <p>
          Daten werden grundsätzlich in der EU gespeichert. Bei Vercel (USA) und bei Supabase (Unternehmenssitz
          Singapur, Support ggf. außerhalb der EU) kann es im Einzelfall zu Zugriffen aus Drittländern kommen. Diese
          sind durch EU-Standardvertragsklauseln (Art. 46 Abs. 2 lit. c DSGVO) sowie – soweit zertifiziert – das EU-US
          Data Privacy Framework (Art. 45 DSGVO) abgesichert. Eine Kopie erhalten Sie auf Anfrage.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-base font-medium text-white">6. Speicherdauer</h2>
        <ul className="list-disc space-y-2 pl-5">
          <li>Benutzerkonto: für die Dauer der Vertragsbeziehung, danach Löschung binnen 3 Monaten.</li>
          <li>Server-Logs: höchstens 30 Tage, außer zur Aufklärung eines Sicherheitsvorfalls.</li>
          <li>
            Buchhaltungsbelege: 7 Jahre ab Ende des Kalenderjahres (§ 132 BAO, § 212 UGB), länger bei laufenden
            Verfahren.
          </li>
          <li>Im Auftrag verarbeitete Kundendaten: nach Weisung des Kunden bzw. gemäß AVV.</li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-base font-medium text-white">7. Pflicht zur Bereitstellung</h2>
        <p>
          Ohne E-Mail-Adresse und Zugangsdaten ist eine Nutzung des Portals nicht möglich. Es findet keine
          automatisierte Entscheidungsfindung einschließlich Profiling statt.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-base font-medium text-white">8. Ihre Rechte</h2>
        <p>
          Auskunft, Berichtigung, Löschung, Einschränkung, Datenübertragbarkeit und Widerspruch (Art. 15–21 DSGVO)
          sowie Widerruf erteilter Einwilligungen. Anfragen an:{' '}
          <a href="mailto:office@awgit.at" className="text-white underline">
            office@awgit.at
          </a>
          . Beschwerderecht: Österreichische Datenschutzbehörde, Barichgasse 40–42, 1030 Wien,{' '}
          <a href="https://www.dsb.gv.at" className="text-white underline" target="_blank" rel="noopener noreferrer">
            https://www.dsb.gv.at
          </a>
          .
        </p>
      </section>

      <p>
        Impressum:{' '}
        <Link href="/impressum" className="text-white underline">
          Impressum
        </Link>
      </p>
    </LegalPageShell>
  )
}
