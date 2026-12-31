import { AppHeader, BottomTabBar } from '@/components/AppNav'
import ChatFab from '@/components/ChatFab'
import Footer from '@/components/Footer'
import InstallGuide from '@/components/InstallGuide'
import OnboardingContinueBar from '@/components/OnboardingContinueBar'
import TourCoachmark from '@/components/TourCoachmark'
import ViewAsSwitcher from '@/components/ViewAsSwitcher'
import { enforceOnboardingGate, getOnboardingView } from '@/lib/onboarding-server'
import { getPortalShell } from '@/lib/portal-shell'
import { shellShowsAdminSwitcher } from '@/lib/portal-shell-resolve'

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  await enforceOnboardingGate()
  const [shell, onboarding] = await Promise.all([getPortalShell(), getOnboardingView()])

  return (
    <div id="top" className="flex min-h-screen flex-col bg-[var(--background)]">
      <AppHeader
        shell={shell}
        switcher={
          shellShowsAdminSwitcher(shell) ? (
            <ViewAsSwitcher viewAs={shell.viewAs} companies={shell.companies} />
          ) : null
        }
      />
      {shell.viewAs?.mode === 'demo' ? (
        <p className="border-b border-[var(--hairline)] bg-[var(--card-alt)] px-4 py-2 text-center text-xs text-[var(--muted)]">
          Demo-Ansicht · Beispieldaten ({shell.viewAs.companyName})
        </p>
      ) : null}
      <InstallGuide />
      {onboarding.force && onboarding.record && onboarding.record.step === 'first_task' ? (
        <OnboardingContinueBar kind={onboarding.kind} />
      ) : null}
      <main className="flex-1 pb-[calc(5.75rem+env(safe-area-inset-bottom))] lg:pb-0">{children}</main>
      <Footer />
      <ChatFab
        enabled={
          shell.kind !== 'guest' &&
          shell.kind !== 'buchhaltung' &&
          !shell.viewAs &&
          !(
            onboarding.force &&
            onboarding.record &&
            onboarding.record.step !== 'profile' &&
            onboarding.record.step !== 'tour'
          )
        }
      />
      <BottomTabBar shell={shell} />
      {onboarding.force && onboarding.record?.step === 'tour' ? (
        <TourCoachmark key={onboarding.record.tour_index} steps={onboarding.steps} index={onboarding.record.tour_index} />
      ) : null}
    </div>
  )
}
