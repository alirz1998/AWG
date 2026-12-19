'use client'

import { createClient } from '@/lib/supabase/client'

export default function LogoutButton({ className }: { className?: string }) {
  async function handleLogout() {
    const supabase = createClient()
    await supabase.auth.signOut()
    window.location.href = '/login'
  }

  return (
    <button
      onClick={handleLogout}
      className={className ?? 'text-sm text-[var(--muted)] underline underline-offset-4 hover:text-white'}
    >
      Ausloggen
    </button>
  )
}
