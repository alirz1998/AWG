import Link from 'next/link'

export default function LegalLinks({ className = '' }: { className?: string }) {
  return (
    <nav
      aria-label="Rechtliches"
      className={`flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm text-[var(--muted)] ${className}`}
    >
      <Link href="/impressum" className="hover:text-white">
        Impressum
      </Link>
      <Link href="/datenschutz" className="hover:text-white">
        Datenschutz
      </Link>
    </nav>
  )
}
