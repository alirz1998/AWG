import { notFound } from 'next/navigation'
import TourPreview from '@/components/TourPreview'

export const dynamic = 'force-dynamic'

export default function TourPreviewPage() {
  if (process.env.TOUR_PREVIEW !== '1') notFound()
  return <TourPreview />
}
