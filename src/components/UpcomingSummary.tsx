import Link from 'next/link'

export type UpcomingItem = {
  href: string
  label: string
  detail: string
}

export default function UpcomingSummary({ items }: { items: UpcomingItem[] }) {
  return (
    <section className="mt-8 rounded-2xl border border-[var(--hairline)] bg-[var(--card)] p-4 sm:p-5">
      <h2 className="text-base font-medium text-white">Was steht an?</h2>
      {items.length === 0 ? (
        <p className="mt-3 text-sm text-[var(--muted)]">Gerade nichts Dringendes. Schau später noch einmal rein.</p>
      ) : (
        <ul className="mt-3 divide-y divide-[var(--hairline)]">
          {items.map((item) => (
            <li key={`${item.href}-${item.label}`}>
              <Link href={item.href} className="flex items-center justify-between gap-3 py-3">
                <span>
                  <span className="block text-sm font-medium text-white">{item.label}</span>
                  <span className="block text-xs text-[var(--muted)]">{item.detail}</span>
                </span>
                <span aria-hidden="true" className="text-[var(--muted)]">
                  →
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
