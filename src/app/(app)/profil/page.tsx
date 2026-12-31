import { redirect } from 'next/navigation'
import CompanyLogoLater from '@/components/CompanyLogoLater'
import CustomerBrandingForm from '@/components/CustomerBrandingForm'
import ProfilForm from '@/components/ProfilForm'
import { DEMO_PROFILE } from '@/lib/demo-customer'
import { getUserProjectRoles, unwrapOne } from '@/lib/auth-session'
import { missingOnboardingSchema } from '@/lib/onboarding'
import { primaryCustomerRole, primaryStaffRole } from '@/lib/permissions'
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
  const roles = await getUserProjectRoles()
  const showLogo = !viewAs && !primaryStaffRole(roles) && Boolean(primaryCustomerRole(roles))
  let logoUrl: string | null = null
  let brandColors: string[] = []
  let moodboardLink = ''
  let moodboardUrl: string | null = null
  if (showLogo) {
    const company = unwrapOne(unwrapOne(roles.find((row) => row.project_id)?.projects)?.companies)
    if (company?.id) {
      const logo = await supabase.from('companies').select('logo_path').eq('id', company.id).maybeSingle()
      if (!logo.error && typeof logo.data?.logo_path === 'string') {
        const signed = await supabase.storage.from('documents').createSignedUrl(logo.data.logo_path, 60 * 10)
        logoUrl = signed.data?.signedUrl ?? null
      } else if (logo.error && !missingOnboardingSchema(logo.error)) {
        logoUrl = null
      }
      const kit = await supabase.from('brand_kits').select('colors').eq('company_id', company.id).maybeSingle()
      if (!kit.error && Array.isArray(kit.data?.colors)) {
        brandColors = kit.data.colors
          .map((item: { hex?: string }) => (typeof item?.hex === 'string' ? item.hex : ''))
          .filter(Boolean)
          .slice(0, 3)
      }
      const branding = await supabase
        .from('company_onboarding')
        .select('moodboard_url, moodboard_path')
        .eq('company_id', company.id)
        .maybeSingle()
      if (!branding.error) {
        moodboardLink = typeof branding.data?.moodboard_url === 'string' ? branding.data.moodboard_url : ''
        if (typeof branding.data?.moodboard_path === 'string') {
          const signed = await supabase.storage.from('documents').createSignedUrl(branding.data.moodboard_path, 60 * 10)
          moodboardUrl = signed.data?.signedUrl ?? null
        }
      }
    }
  }

  return (
    <>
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
      {showLogo ? (
        <div className="mx-auto max-w-lg px-4 pb-8 sm:px-8">
          <CompanyLogoLater initialUrl={logoUrl} />
          <CustomerBrandingForm initialColors={brandColors} initialLink={moodboardLink} moodboardUrl={moodboardUrl} />
        </div>
      ) : null}
    </>
  )
}
