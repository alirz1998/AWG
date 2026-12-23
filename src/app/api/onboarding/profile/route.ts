import { NextResponse } from 'next/server'
import { getAuthUser } from '@/lib/auth-session'
import { missingOnboardingSchema } from '@/lib/onboarding'
import { createClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  const user = await getAuthUser()
  if (!user) return NextResponse.json({ error: 'Nicht angemeldet.' }, { status: 401 })

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Die Angaben konnten nicht gelesen werden.' }, { status: 400 })
  }
  const payload = body && typeof body === 'object' ? (body as Record<string, unknown>) : {}
  const firstName = typeof payload.firstName === 'string' ? payload.firstName.trim() : ''
  const lastName = typeof payload.lastName === 'string' ? payload.lastName.trim() : ''
  const companyName = typeof payload.companyName === 'string' ? payload.companyName.trim() : ''
  const contactFirstName = typeof payload.contactFirstName === 'string' ? payload.contactFirstName.trim() : ''
  const contactLastName = typeof payload.contactLastName === 'string' ? payload.contactLastName.trim() : ''

  if (!firstName || !lastName) {
    return NextResponse.json({ error: 'Bitte Vorname und Nachname angeben.' }, { status: 400 })
  }
  if (!companyName) {
    return NextResponse.json({ error: 'Bitte den Firmennamen angeben.' }, { status: 400 })
  }
  if (!contactFirstName || !contactLastName) {
    return NextResponse.json({ error: 'Bitte die erste Ansprechperson angeben.' }, { status: 400 })
  }

  const supabase = await createClient()
  const named = await supabase.auth.updateUser({
    data: { vorname: firstName, nachname: lastName, first_name: firstName, last_name: lastName },
  })
  if (named.error) {
    return NextResponse.json({ error: 'Der Name konnte nicht gespeichert werden.' }, { status: 500 })
  }

  const saved = await supabase.rpc('save_onboarding_profile', {
    p_company_name: companyName,
    p_contact_first_name: contactFirstName,
    p_contact_last_name: contactLastName,
  })
  if (saved.error) {
    if (missingOnboardingSchema(saved.error)) {
      return NextResponse.json({ error: 'Onboarding ist hier noch nicht eingerichtet.' }, { status: 503 })
    }
    return NextResponse.json({ error: 'Das Profil konnte nicht gespeichert werden.' }, { status: 500 })
  }

  const progress = await supabase
    .from('user_onboarding')
    .update({ status: 'in_progress', step: 'tour', tour_index: 0 })
    .eq('user_id', user.id)
    .eq('kind', 'customer')
  if (progress.error) {
    return NextResponse.json({ error: 'Der Fortschritt konnte nicht gespeichert werden.' }, { status: 500 })
  }

  return NextResponse.json({ ok: true })
}
