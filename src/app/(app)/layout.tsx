import Footer from '@/components/Footer'
import HomeButton from '@/components/HomeButton'
import ViewAsBanner from '@/components/ViewAsBanner'
import { getActiveViewAs } from '@/lib/view-as-server'

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const viewAs = await getActiveViewAs()

  return (
    <div id="top" className="flex min-h-screen flex-col">
      {viewAs && <ViewAsBanner label={viewAs.bannerLabel} />}
      <HomeButton />
      <div className="flex-1">{children}</div>
      <Footer />
    </div>
  )
}
