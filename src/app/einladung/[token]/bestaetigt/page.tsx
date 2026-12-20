'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import AwgLogo from '@/components/AwgLogo'
import LegalLinks from '@/components/LegalLinks'
import { createClient } from '@/lib/supabase/client'

export default function BestaetigtPage() {
  const { token } = useParams<{ token: string }>()
  const [status, setStatus] = useState<'lädt' | 'erfolg' | 'fehler'>('lädt')

  useEffect(() => {
    async function run() {
      const supabase = createClient()
      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (!user) {
        setStatus('fehler')
        return
      }

      const response = await fetch(`/api/invitations/${token}/accept`, { method: 'POST' })
      if (!response.ok) {
        setStatus('fehler')
        return
      }

      setStatus('erfolg')
      setTimeout(() => {
        window.location.href = '/dashboard'
      }, 1500)
    }

    run()
  }, [token])

  return (
    <div className="flex min-h-screen flex-col bg-[var(--background)] px-4 py-10">
      <div className="flex flex-1 items-center justify-center">
      <div className="w-full max-w-sm space-y-3 rounded-3xl border border-[var(--hairline)] bg-[var(--card)] p-8 text-center">
        <AwgLogo className="mx-auto h-12 w-auto" />
        {status === 'lädt' && <p className="text-white">Konto wird bestätigt...</p>}
        {status === 'erfolg' && <p className="text-green-400">Bestätigt! Du wirst weitergeleitet...</p>}
        {status === 'fehler' && (
          <p className="text-red-300">
            Bestätigung fehlgeschlagen. Bitte melde dich normal unter /login an, oder frag nach einem neuen
            Einladungslink.
          </p>
        )}
      </div>
      </div>
      <LegalLinks className="pt-8" />
    </div>
  )
}
