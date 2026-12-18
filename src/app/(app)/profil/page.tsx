import { redirect } from 'next/navigation'
import ProfilForm from '@/components/ProfilForm'
import { DEMO_PROFILE } from '@/lib/demo-customer'
import { createClient } from '@/lib/supabase/server'
import { getActiveViewAs } from '@/lib/view-as-server'

export default async function ProfilPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const viewAs = await getActiveViewAs(supabase)

  if (viewAs?.mode === 'demo') {
    return (
      <ProfilForm
        email={DEMO_PROFILE.email}
        initialVorname={DEMO_PROFILE.vorname}
        initialNachname={DEMO_PROFILE.nachname}
        readOnly
        hint="Demo-Profil von Lena Hofer. In der Kunden-Ansicht wird nichts gespeichert."
      />
    )
  }

  const vorname = (user.user_metadata?.vorname as string | undefined) ?? ''
  const nachname = (user.user_metadata?.nachname as string | undefined) ?? ''

  return (
    <ProfilForm
      email={user.email ?? ''}
      initialVorname={vorname}
      initialNachname={nachname}
      readOnly={!!viewAs}
      hint={
        viewAs
          ? 'Nur Lesen. Dein eigenes Profil wird in der Kunden-Ansicht nicht verändert.'
          : null
      }
    />
  )
}
