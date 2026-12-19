'use client'

import { usePathname } from 'next/navigation'

export default function Footer() {
  const editorial = usePathname() === '/dashboard'
  const link = editorial ? 'text-[var(--awg-olive)] hover:text-[var(--awg-dark)]' : 'hover:text-white'
  const muted = editorial ? 'text-[var(--awg-muted)] hover:text-[var(--awg-dark)]' : 'text-white/50 hover:text-white'

  return (
    <footer className={`mt-12 border-t ${editorial ? 'border-[var(--awg-hairline)]' : 'border-white/10'}`}>
      <div
        className={`mx-auto flex max-w-2xl flex-wrap items-center justify-center gap-x-6 gap-y-2 px-8 py-6 text-sm ${
          editorial ? 'text-[var(--awg-muted-strong)]' : 'text-white/70'
        }`}
      >
        <a href="https://awgit.at" target="_blank" rel="noopener noreferrer" className={link}>
          AWG Website
        </a>
        <a href="https://awgit.at/kontact" target="_blank" rel="noopener noreferrer" className={link}>
          Kontakt
        </a>
        <a
          href="https://awgit.at/impressum"
          target="_blank"
          rel="noopener noreferrer"
          className={muted}
        >
          Impressum
        </a>
        <a
          href="https://awgit.at/datenschutzerklaerung"
          target="_blank"
          rel="noopener noreferrer"
          className={muted}
        >
          Datenschutzerklärung
        </a>
      </div>
      <div className="flex justify-center pb-8">
        <a
          href="#top"
          aria-label="Nach oben"
          className={`flex h-10 w-10 items-center justify-center rounded-full border ${
            editorial
              ? 'border-[var(--awg-hairline)] text-[var(--awg-olive)] hover:text-[var(--awg-dark)]'
              : 'border-white/20 text-white/70 hover:text-white'
          }`}
        >
          ↑
        </a>
      </div>
    </footer>
  )
}
