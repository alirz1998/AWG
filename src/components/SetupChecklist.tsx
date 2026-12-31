import Link from 'next/link'
import type { SetupChecklist as SetupChecklistData } from '@/lib/setup-checklist'

export default function SetupChecklist({ checklist }: { checklist: SetupChecklistData }) {
  if (checklist.complete) {
    return <p className="mt-6 text-sm text-[var(--muted)]">Alles bereit</p>
  }

  return (
    <section className="mt-6 rounded-2xl border border-[var(--hairline)] bg-[var(--card)] p-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-base font-medium text-white">Einrichtung</h2>
        <p className="text-xs text-[var(--muted)]">{checklist.progressLabel}</p>
      </div>
      <ul className="mt-3 space-y-2">
        {checklist.items.map((item) => (
          <li key={item.id} className="flex items-center justify-between gap-3 text-sm">
            <span className={item.done ? 'text-[var(--muted)]' : 'text-white'}>
              {item.done ? 'Erledigt' : 'Offen'} · {item.label}
            </span>
            {!item.done && item.href ? (
              <Link href={item.href} className="shrink-0 text-[var(--muted)] underline">
                Öffnen
              </Link>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  )
}
