import Footer from '@/components/Footer'
import HomeButton from '@/components/HomeButton'
import ViewAsSwitcher from '@/components/ViewAsSwitcher'
import { getStaffShell } from '@/lib/view-as-server'

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const shell = await getStaffShell()

  return (
    <div id="top" className="flex min-h-screen flex-col">
      {shell && <ViewAsSwitcher viewAs={shell.viewAs} companies={shell.companies} />}
      <HomeButton />
      <div className="flex-1">{children}</div>
      <Footer />
    </div>
  )
}
