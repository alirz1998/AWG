export function PortalSkeleton({ cards = 6 }: { cards?: number }) {
  return (
    <div
      className="mx-auto w-full max-w-5xl px-4 pb-10 pt-6 sm:px-8 sm:pt-10"
      aria-busy="true"
      aria-live="polite"
    >
      <div className="h-3 w-24 animate-pulse rounded-full bg-white/10" />
      <div className="mt-4 h-9 w-52 animate-pulse rounded-full bg-white/10" />
      <div className="mt-3 h-4 w-72 max-w-full animate-pulse rounded-full bg-white/10" />
      <div className="mt-8 grid grid-cols-2 gap-3 lg:grid-cols-3">
        {Array.from({ length: cards }, (_, index) => (
          <div
            key={index}
            className="h-24 animate-pulse rounded-2xl border border-[var(--hairline)] bg-[var(--card)]"
          />
        ))}
      </div>
      <span className="sr-only">Seite wird geladen</span>
    </div>
  )
}

export function ContentKalenderSkeleton() {
  return (
    <div
      className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6"
      aria-busy="true"
      aria-live="polite"
    >
      <div className="h-3 w-28 animate-pulse rounded-full bg-white/10" />
      <div className="mt-4 h-8 w-56 animate-pulse rounded-full bg-white/10" />
      <div className="mt-6 flex gap-2">
        <div className="h-10 w-24 animate-pulse rounded-full bg-[var(--card)]" />
        <div className="h-10 w-24 animate-pulse rounded-full bg-[var(--card)]" />
        <div className="h-10 w-24 animate-pulse rounded-full bg-[var(--card)]" />
      </div>
      <div className="mt-6 grid grid-cols-7 gap-2">
        {Array.from({ length: 14 }, (_, index) => (
          <div
            key={index}
            className="h-20 animate-pulse rounded-2xl border border-[var(--hairline)] bg-[var(--card)]"
          />
        ))}
      </div>
      <span className="sr-only">Content-Kalender wird geladen</span>
    </div>
  )
}

export function ListSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-6 sm:px-8 sm:py-8" aria-busy="true" aria-live="polite">
      <div className="h-8 w-40 animate-pulse rounded-full bg-white/10" />
      <div className="mt-6 space-y-2">
        {Array.from({ length: rows }, (_, index) => (
          <div
            key={index}
            className="h-20 animate-pulse rounded-2xl border border-[var(--hairline)] bg-[var(--card)]"
          />
        ))}
      </div>
      <span className="sr-only">Seite wird geladen</span>
    </div>
  )
}
