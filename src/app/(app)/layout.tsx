import { AppHeader, BottomTabBar } from '@/components/AppNav'
import Footer from '@/components/Footer'
import InstallGuide from '@/components/InstallGuide'
import ViewAsSwitcher from '@/components/ViewAsSwitcher'
import { getPortalShell } from '@/lib/portal-shell'
import { shellShowsAdminSwitcher } from '@/lib/portal-shell-resolve'

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const shell = await getPortalShell()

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
      <main className="flex-1 pb-[calc(5.75rem+env(safe-area-inset-bottom))] lg:pb-0">{children}</main>
      <Footer />
      <BottomTabBar shell={shell} />
    </div>
  )
}
