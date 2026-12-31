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

  if (view.record?.step === 'tour' && view.record.status !== 'done' && view.record.status !== 'skipped') {
    const step = view.steps[view.record.tour_index] ?? view.steps[0]
    redirect(step?.href || '/dashboard')
  }

  if (params.tour === '1' && view.available) {
    const { saveOnboardingProgress } = await import('@/lib/onboarding-server')
    await saveOnboardingProgress('restart')
    redirect('/onboarding')
  }

  return <OnboardingWizard initial={view} />
}
