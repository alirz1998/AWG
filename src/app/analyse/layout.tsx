import type { Metadata } from 'next'
import Footer from '@/components/Footer'

export const metadata: Metadata = {
  title: 'Kostenlose Marketinganalyse | AWG',
  description:
    'In etwa einer Minute sehen, wo das Marketing steht — mit Reifegrad, größtem blindem Fleck und drei Schritten für die nächsten 14 Tage.',
}

export default function AnalyseLayout({ children }: { children: React.ReactNode }) {
  return (
    <div id="top" className="flex min-h-screen flex-col">
      <header className="mx-auto flex w-full max-w-2xl items-center justify-between px-6 pt-8">
        <a href="https://awgit.at" className="inline-flex items-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/AWG_logo_weis.png" alt="AWG" className="h-8 w-auto" />
        </a>
        <span className="text-xs text-[var(--awg-muted-strong)]">Kostenlose Marketinganalyse</span>
      </header>
      <div className="flex-1">{children}</div>
      <Footer />
    </div>
  )
}
