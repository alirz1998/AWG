import { ListSkeleton } from '@/components/PortalSkeleton'
import { requireAdminPathAccess } from '@/lib/permissions-server'
import { Suspense, type ReactNode } from 'react'

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <AdminGuard>{children}</AdminGuard>
    </Suspense>
  )
}

async function AdminGuard({ children }: { children: ReactNode }) {
  await requireAdminPathAccess()
  return children
}
