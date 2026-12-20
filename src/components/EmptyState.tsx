import Link from 'next/link'
import { btnPrimary } from '@/lib/ui'

export default function EmptyState({
  title,
  body,
  actionHref,
  actionLabel,
}: {
  title: string
  body?: string
  actionHref?: string
  actionLabel?: string
}) {
  return (
    <div className="rounded-2xl border border-[var(--hairline)] bg-[var(--card)] px-4 py-5">
      <p className="text-sm font-medium text-white">{title}</p>
      {body ? <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">{body}</p> : null}
      {actionHref && actionLabel ? (
        <Link href={actionHref} className={`${btnPrimary} mt-4`}>
          {actionLabel}
        </Link>
      ) : null}
    </div>
  )
}
