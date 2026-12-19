import AppHeader from '@/components/AppHeader'
import AppNav from '@/components/AppNav'
import BottomNav from '@/components/BottomNav'
import Footer from '@/components/Footer'
import HomeButton from '@/components/HomeButton'
import InstallGuide from '@/components/InstallGuide'
import ViewAsSwitcher from '@/components/ViewAsSwitcher'
import { getAppShell } from '@/lib/portal-nav-server'

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { shell, nav } = await getAppShell()

  return (
    <div id="top" className="app-shell flex min-h-screen flex-col">
      {shell && <ViewAsSwitcher viewAs={shell.viewAs} companies={shell.companies} />}
      {nav ? (
        <AppHeader kundennummer={nav.kundennummer} menuItems={nav.menuItems} withSafeArea={!shell} />
      ) : null}
      {nav ? <AppNav links={nav.desktopLinks} /> : null}
      <InstallGuide />
      <HomeButton />
      <div className="flex flex-1 flex-col pb-[var(--bottom-nav)]">
        <main className="flex-1">{children}</main>
        <Footer />
      </div>
      {nav ? <BottomNav tabs={nav.mobileTabs} menuItems={nav.menuItems} /> : null}
    </div>
  )
}
