import AppNav from '@/components/AppNav'
import Footer from '@/components/Footer'
import HomeButton from '@/components/HomeButton'
import InstallGuide from '@/components/InstallGuide'
import ViewAsSwitcher from '@/components/ViewAsSwitcher'
import { getStaffShell } from '@/lib/view-as-server'

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const shell = await getStaffShell()

  return (
    <div id="top" className="flex min-h-screen flex-col">
      {shell && <ViewAsSwitcher viewAs={shell.viewAs} companies={shell.companies} />}
      <div className="flex min-h-0 flex-1">
        <AppNav placement="sidebar" />
        <div className="flex min-w-0 flex-1 flex-col">
          <AppNav placement="mobile" />
          <InstallGuide />
          <HomeButton />
          <div className="flex-1">{children}</div>
          <Footer />
        </div>
      </div>
    </div>
  )
}
