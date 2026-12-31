import { NextResponse } from 'next/server'
import { getAuthUser, getUserProjectRoles } from '@/lib/auth-session'
import { normalizeMoodboardLink, parseCustomerBrandColors } from '@/lib/customer-branding'
import { missingOnboardingSchema } from '@/lib/onboarding'
import { primaryCustomerRole, primaryStaffRole } from '@/lib/permissions'
import { createClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  const user = await getAuthUser()
  if (!user) return NextResponse.json({ error: 'Nicht angemeldet.' }, { status: 401 })
  const roles = await getUserProjectRoles()
  if (primaryStaffRole(roles) || !primaryCustomerRole(roles)) {
    return NextResponse.json({ error: 'Keine Berechtigung.' }, { status: 403 })
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Die Angaben konnten nicht gelesen werden.' }, { status: 400 })
  }
  const payload = body && typeof body === 'object' ? (body as Record<string, unknown>) : {}
  const colors = parseCustomerBrandColors(payload.colors).map((hex, index) => ({
    name: `Farbe ${index + 1}`,
    hex,
  }))
  const moodboardUrl = typeof payload.moodboardUrl === 'string' ? normalizeMoodboardLink(payload.moodboardUrl) : null
  if (typeof payload.moodboardUrl === 'string' && payload.moodboardUrl.trim() && !moodboardUrl) {
    return NextResponse.json({ error: 'Bitte einen gültigen Link angeben.' }, { status: 400 })
  }

  const supabase = await createClient()
  const saved = await supabase.rpc('save_customer_branding', {
    p_colors: colors,
    p_moodboard_url: moodboardUrl,
    p_moodboard_path: null,
  })
  if (saved.error) {
    if (missingOnboardingSchema(saved.error)) {
      return NextResponse.json({ error: 'Branding ist hier noch nicht eingerichtet.' }, { status: 503 })
    }
    return NextResponse.json({ error: 'Branding konnte nicht gespeichert werden.' }, { status: 500 })
  }
  return NextResponse.json({ ok: true })
}
