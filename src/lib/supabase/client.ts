import { createBrowserClient } from '@supabase/ssr'

// Client-Komponenten erzeugen den Browser-Client schon beim ersten Render.
// `next build` prerendert diese Seiten. Fehlen NEXT_PUBLIC_SUPABASE_URL und
// NEXT_PUBLIC_SUPABASE_ANON_KEY (kein .env.local), wirft @supabase/ssr und
// bricht den Build ab. Gesetzte Werte werden unverändert verwendet. Der
// Platzhalter ist keine erreichbare Projekt-URL und enthält kein Secret.
// Auf Vercel stehen die echten Werte beim Build bereit und werden inlined.
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.invalid'
const supabaseAnonKey =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'build-time-placeholder-anon-key'

export function createClient() {
  return createBrowserClient(supabaseUrl, supabaseAnonKey)
}
