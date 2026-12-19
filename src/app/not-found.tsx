import Link from 'next/link'

export default function NotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--background)] px-4">
      <div className="w-full max-w-md rounded-3xl border border-[var(--hairline)] bg-[var(--card)] p-8 text-center">
        <p className="text-[1.6rem] font-light tracking-[0.12em] text-white">AWG</p>
        <h1 className="mt-4 text-2xl font-light text-white">Seite nicht gefunden</h1>
        <p className="mt-3 text-sm leading-relaxed text-[var(--muted)]">Diese Seite gibt es nicht oder sie wurde verschoben.</p>
        <Link
          href="/dashboard"
          className="mt-6 inline-flex min-h-11 items-center justify-center rounded-full bg-[var(--cta)] px-5 text-sm font-medium text-[var(--cta-text)]"
        >
          Zur Übersicht
        </Link>
      </div>
    </div>
  )
}
