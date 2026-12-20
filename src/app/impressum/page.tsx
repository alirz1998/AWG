import type { Metadata } from 'next'
import Link from 'next/link'
import LegalPageShell from '@/components/LegalPageShell'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Impressum | AWG',
  description: 'Impressum der Application World (AWG) GmbH für das AWG-Portal.',
}

export default function ImpressumPage() {
  return (
    <LegalPageShell title="Impressum">
      <p>Angaben gemäß § 5 ECG und § 25 MedienG</p>

      <section className="space-y-2">
        <h2 className="text-base font-medium text-white">Medieninhaber und Diensteanbieter</h2>
        <p className="text-white">Application World (AWG) GmbH</p>
        <p>
          Pachern-Hauptstraße 30/Top 3 u. 4
          <br />
          8075 Hart bei Graz
          <br />
          Österreich
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-medium text-white">Unternehmensdaten</h2>
        <dl className="grid gap-3 sm:grid-cols-[12rem_1fr]">
          <dt>Firmenbuchnummer</dt>
          <dd className="text-white">FN 488194 h</dd>
          <dt>Firmenbuchgericht</dt>
          <dd className="text-white">Landesgericht für ZRS Graz</dd>
          <dt>UID-Nummer</dt>
          <dd className="text-white">ATU73221337</dd>
          <dt>Geschäftsführer</dt>
          <dd className="text-white">Siavash Mafi</dd>
          <dt>Unternehmensgegenstand</dt>
          <dd className="text-white">Werbeagentur / IT- & Marketingdienstleistungen</dd>
        </dl>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-medium text-white">Kontakt</h2>
        <p>
          E-Mail:{' '}
          <a href="mailto:office@awgit.at" className="text-white underline">
            office@awgit.at
          </a>
        </p>
        <p>
          Web:{' '}
          <a href="https://awgit.at" className="text-white underline" target="_blank" rel="noopener noreferrer">
            https://awgit.at
          </a>
        </p>
      </section>

      <p>
        Datenschutz:{' '}
        <Link href="/datenschutz" className="text-white underline">
          Datenschutzerklärung
        </Link>
      </p>
    </LegalPageShell>
  )
}
