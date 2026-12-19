'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import AwgLogo from '@/components/AwgLogo'
import { createClient } from '@/lib/supabase/client'

export default function BestaetigtPage() {
  const { token } = useParams<{ token: string }>()
  const [status, setStatus] = useState<'lädt' | 'erfolg' | 'fehler'>('lädt')

  useEffect(() => {
    async function run() {
      const supabase = createClient()
      const {
        data: { session },
      } = await supabase.auth.getSession()

      if (!session) {
        setStatus('fehler')
        return
      }

      const { error } = await supabase.rpc('accept_invitation', {
        p_token: token,
      })

      if (error) {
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
    <div className="flex min-h-screen items-center justify-center bg-[var(--background)] px-4">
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
  )
}
