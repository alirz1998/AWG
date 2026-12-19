export default function Footer() {
  return (
    <footer className="mt-12 border-t border-[var(--awg-hairline)]">
      <div className="mx-auto flex max-w-2xl flex-wrap items-center justify-center gap-x-6 gap-y-2 px-8 py-6 text-sm text-[var(--awg-muted-strong)]">
        <a href="https://awgit.at" target="_blank" rel="noopener noreferrer" className="hover:text-[var(--foreground)]">
          AWG Website
        </a>
        <a href="https://awgit.at/kontact" target="_blank" rel="noopener noreferrer" className="hover:text-[var(--foreground)]">
          Kontakt
        </a>
        <a
          href="https://awgit.at/impressum"
          target="_blank"
          rel="noopener noreferrer"
          className="text-[var(--awg-muted)] hover:text-[var(--foreground)]"
        >
          Impressum
        </a>
        <a
          href="https://awgit.at/datenschutzerklaerung"
          target="_blank"
          rel="noopener noreferrer"
          className="text-[var(--awg-muted)] hover:text-[var(--foreground)]"
        >
          Datenschutzerklärung
        </a>
      </div>
      <div className="flex justify-center pb-8">
        <a
          href="#top"
          aria-label="Nach oben"
          className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--awg-hairline)] text-[var(--awg-muted-strong)] hover:text-[var(--foreground)]"
        >
          ↑
        </a>
      </div>
    </footer>
  )
}
