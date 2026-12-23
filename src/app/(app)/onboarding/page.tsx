import { redirect } from 'next/navigation'
import OnboardingWizard from '@/components/OnboardingWizard'
import { getAuthUser } from '@/lib/auth-session'
import { getOnboardingView } from '@/lib/onboarding-server'

export default async function OnboardingPage({
  searchParams,
}: {
  searchParams: Promise<{ tour?: string }>
}) {
  const user = await getAuthUser()
  if (!user) redirect('/login')

  const params = await searchParams
  const view = await getOnboardingView()

  if (params.tour === '1' && view.available) {
    const { saveOnboardingProgress } = await import('@/lib/onboarding-server')
    await saveOnboardingProgress('restart')
    redirect('/onboarding')
  }

  return <OnboardingWizard initial={view} />
}
