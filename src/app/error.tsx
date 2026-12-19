'use client'

export default function Error({
  retry,
}: {
  error: Error & { digest?: string }
  retry: () => void
}) {
  return (
    <div className="flex min-h-[70vh] items-center justify-center px-4">
      <div className="w-full max-w-md rounded-3xl border border-[var(--hairline)] bg-[var(--card)] p-8 text-center">
        <p className="text-[1.6rem] font-light tracking-[0.12em] text-white">AWG</p>
        <h1 className="mt-4 text-2xl font-light text-white">Seite konnte nicht geladen werden</h1>
        <p className="mt-3 text-sm leading-relaxed text-[var(--muted)]">
          Bitte versuche es erneut. Wenn das Problem bleibt, melde dich bei AWG.
        </p>
        <button
          type="button"
          onClick={() => retry()}
          className="mt-6 inline-flex min-h-11 items-center justify-center rounded-full bg-[var(--cta)] px-5 text-sm font-medium text-[var(--cta-text)]"
        >
          Erneut versuchen
        </button>
      </div>
    </div>
  )
}
