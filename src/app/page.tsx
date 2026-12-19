import { redirect } from 'next/navigation'
import { getAuthUser } from '@/lib/auth-session'

// Session hängt an den Request-Cookies. Ohne dynamisches Rendering würde
// `next build` `/` statisch prerendern (und ohne Supabase-Env abbrechen).
export const dynamic = 'force-dynamic'

export default async function Home() {
  const user = await getAuthUser()
  if (user) {
    redirect('/dashboard')
  }

  redirect('/login')
}
