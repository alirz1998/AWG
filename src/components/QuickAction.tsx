import Link from 'next/link'
import { btnPrimary } from '@/lib/ui'

export default function QuickAction({
  href,
  label = '+ Neu',
}: {
  href: string
  label?: string
}) {
  return (
    <Link href={href} className={`${btnPrimary} min-h-12 shrink-0 px-5`}>
      {label}
    </Link>
  )
}
