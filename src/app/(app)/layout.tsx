import AppNav from '@/components/AppNav'
import DashboardBodyTheme from '@/components/DashboardBodyTheme'
import Footer from '@/components/Footer'
import HomeButton from '@/components/HomeButton'
import InstallGuide from '@/components/InstallGuide'
import ViewAsSwitcher from '@/components/ViewAsSwitcher'
import { userCanAccessContentKalender } from '@/lib/content-kalender-access-server'
import { getStaffShell } from '@/lib/view-as-server'

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const [shell, showContentKalender] = await Promise.all([getStaffShell(), userCanAccessContentKalender()])

  return (
    <div id="top" className="flex min-h-screen flex-col">
      <DashboardBodyTheme />
      {shell && <ViewAsSwitcher viewAs={shell.viewAs} companies={shell.companies} />}
      <div className="flex min-h-0 flex-1">
        <AppNav placement="sidebar" showContentKalender={showContentKalender} />
        <div className="flex min-w-0 flex-1 flex-col">
          <AppNav placement="mobile" showContentKalender={showContentKalender} />
          <InstallGuide />
          <HomeButton />
          <div className="flex-1">{children}</div>
          <Footer />
        </div>
      </div>
    </div>
  )
}
