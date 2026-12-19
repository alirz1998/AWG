'use client'

import { useLayoutEffect } from 'react'
import { useRouter } from 'next/navigation'
import { ContentKalenderSkeleton } from '@/components/PortalSkeleton'
import { contentKalenderHref } from '@/lib/content-kalender-types'

export default function AnsichtRedirect({
  month,
  week,
  companyId,
  hinweis,
}: {
  month?: string
  week?: string
  companyId?: string
  hinweis?: string
}) {
  const router = useRouter()

  useLayoutEffect(() => {
    const mobile = window.matchMedia('(max-width: 767px)').matches
    const ansicht = mobile ? 'liste' : 'woche'
    router.replace(
      contentKalenderHref({
        month: month ?? null,
        week: ansicht === 'woche' ? (week ?? null) : null,
        companyId: companyId ?? null,
        ansicht,
        hinweis: hinweis ?? null,
      }),
    )
  }, [router, month, week, companyId, hinweis])

  return <ContentKalenderSkeleton />
}
