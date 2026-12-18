import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'

// Session hängt an den Request-Cookies. Ohne dynamisches Rendering würde
// `next build` `/` statisch prerendern (und ohne Supabase-Env abbrechen).
export const dynamic = 'force-dynamic'

export default async function Home() {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (user) {
    redirect('/dashboard')
  }

  redirect('/login')
}
