import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { SERVICE_LABELS, PROJECT_STATUS_LABELS } from '@/lib/labels'
import { getAuthUser } from '@/lib/auth-session'
import { btnPrimary } from '@/lib/ui'

type ProjectRow = {
  id: string
  service_type: string
  status: string
  companies: { name: string } | { name: string }[]
}

export default async function AdminProjektePage() {
  const supabase = await createClient()

  const [user, { data: projects }] = await Promise.all([
    getAuthUser(),
    supabase
      .from('projects')
      .select('id, service_type, status, companies(name)')
      .order('created_at', { ascending: false }),
  ])
  if (!user) {
    redirect('/login')
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-6 sm:px-8 sm:py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-light text-white">Projekte</h1>
        <Link href="/admin/projekte/neu" className={btnPrimary}>
          + Projekt
        </Link>
      </div>

      {!projects || projects.length === 0 ? (
        <div className="space-y-3">
          <p className="text-sm text-[var(--muted)]">Noch keine Projekte angelegt.</p>
          <Link href="/admin/projekte/neu" className={btnPrimary}>
            + Projekt
          </Link>
        </div>
      ) : (
        <ul className="space-y-2">
          {(projects as ProjectRow[]).map((p) => {
            const companyName = Array.isArray(p.companies)
              ? p.companies[0]?.name
              : p.companies?.name
            return (
              <li key={p.id}>
                <Link
                  href={`/admin/projekte/${p.id}`}
                  className="block rounded-2xl border border-[var(--hairline)] bg-[var(--card)] p-4 text-sm transition active:scale-[0.98] hover:border-white/25"
                >
                  <p className="font-medium text-white">{companyName}</p>
                  <p className="text-[var(--muted)]">
                    {SERVICE_LABELS[p.service_type] ?? p.service_type} · {PROJECT_STATUS_LABELS[p.status] ?? p.status}
                  </p>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
