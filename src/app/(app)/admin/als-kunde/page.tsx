import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import ViewAsStartForm from '@/components/ViewAsStartForm'
import { userIsAwgStaff } from '@/lib/view-as-server'

export default async function AlsKundePage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  if (!(await userIsAwgStaff(supabase, user.id))) redirect('/dashboard')

  const { data: companies } = await supabase
    .from('companies')
    .select('id, name, branche')
    .order('name', { ascending: true })

  return (
    <div className="mx-auto max-w-2xl p-4 sm:p-8">
      <Link href="/dashboard" className="text-sm text-white/60 underline">
        ← Zurück zum Dashboard
      </Link>
      <h1 className="mb-2 mt-4 text-2xl font-light">Als Kunde ansehen</h1>
      <p className="mb-6 text-sm text-white/70">
        Der Demo-Kunde funktioniert auch ohne echte Firmen. Eine echte Firma öffnet deren Dashboard nur zum Lesen.
      </p>

      <div className="mb-8 rounded-3xl bg-[var(--card)] p-5">
        <p className="font-medium">AWG Demo GmbH</p>
        <p className="mb-4 text-sm text-white/60">Beispielprojekte, Dokumente, Termine und Fragebogen. Nichts wird gespeichert.</p>
        <ViewAsStartForm target="demo" label="Demo-Kunden ansehen" />
      </div>

      <h2 className="mb-3 font-medium">Echte Kunden</h2>
      {!companies || companies.length === 0 ? (
        <p className="text-sm text-white/60">Noch keine Kunden angelegt.</p>
      ) : (
        <ul className="space-y-2">
          {companies.map((company) => (
            <li key={company.id} className="rounded-2xl bg-[var(--card)] p-4">
              <p className="font-medium">{company.name}</p>
              {company.branche && <p className="mb-3 text-sm text-white/60">{company.branche}</p>}
              {!company.branche && <div className="mb-3" />}
              <ViewAsStartForm target="company" companyId={company.id} />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
