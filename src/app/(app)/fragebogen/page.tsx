import { Suspense } from 'react'
import FragebogenForm from '@/components/FragebogenForm'

function FragebogenFallback() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-8">
      <p className="text-sm text-white/60">Lädt...</p>
    </div>
  )
}

export default function FragebogenPage() {
  return (
    <Suspense fallback={<FragebogenFallback />}>
      <FragebogenForm />
    </Suspense>
  )
}
