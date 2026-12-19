'use client'

import { createClient } from '@/lib/supabase/client'

export default function LogoutButton({ tone = 'default' }: { tone?: 'default' | 'editorial' }) {
  async function handleLogout() {
    const supabase = createClient()
    await supabase.auth.signOut()
    window.location.href = '/login'
  }

  return (
    <button
      onClick={handleLogout}
      className={
        tone === 'editorial'
          ? 'text-sm text-[var(--awg-muted-strong)] underline hover:text-[var(--awg-dark)]'
          : 'text-sm text-white/60 underline hover:text-white/90'
      }
    >
      Ausloggen
    </button>
  )
}
