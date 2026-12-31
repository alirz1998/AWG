import { NextResponse } from 'next/server'
import { getAuthUser, getUserProjectRoles, unwrapOne } from '@/lib/auth-session'
import { missingOnboardingSchema } from '@/lib/onboarding'
import { primaryCustomerRole, primaryStaffRole } from '@/lib/permissions'
import { createClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

const MAX_BYTES = 8 * 1024 * 1024

export async function POST(request: Request) {
  const user = await getAuthUser()
  if (!user) return NextResponse.json({ error: 'Nicht angemeldet.' }, { status: 401 })
  const roles = await getUserProjectRoles()
  if (primaryStaffRole(roles) || !primaryCustomerRole(roles)) {
    return NextResponse.json({ error: 'Keine Berechtigung.' }, { status: 403 })
  }

  const form = await request.formData()
  const file = form.get('file')
  if (!(file instanceof File)) {
    return NextResponse.json({ error: 'Bitte eine Datei wählen.' }, { status: 400 })
  }
  if (file.size <= 0 || file.size > MAX_BYTES) {
    return NextResponse.json({ error: 'Die Datei darf höchstens 8 MB groß sein.' }, { status: 400 })
  }
  const allowed = new Set(['image/png', 'image/jpeg', 'image/webp', 'application/pdf'])
  if (file.type && !allowed.has(file.type)) {
    return NextResponse.json({ error: 'Bitte PNG, JPG, WebP oder PDF hochladen.' }, { status: 400 })
  }

  const project = unwrapOne(roles.find((row) => row.project_id)?.projects)
  const company = unwrapOne(project?.companies)
  if (!company?.id) return NextResponse.json({ error: 'Keine Firma gefunden.' }, { status: 400 })

  const ext = file.type === 'application/pdf' ? 'pdf' : file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg'
  const path = `company-moodboard/${company.id}/moodboard.${ext}`
  const supabase = await createClient()
  const bytes = new Uint8Array(await file.arrayBuffer())
  const upload = await supabase.storage.from('documents').upload(path, bytes, {
    contentType: file.type || undefined,
    upsert: true,
  })
  if (upload.error) {
    return NextResponse.json({ error: 'Moodboard konnte nicht hochgeladen werden.' }, { status: 500 })
  }

  const saved = await supabase.rpc('save_customer_branding', {
    p_colors: [],
    p_moodboard_url: null,
    p_moodboard_path: path,
  })
  if (saved.error) {
    if (missingOnboardingSchema(saved.error)) {
      return NextResponse.json({ error: 'Branding ist hier noch nicht eingerichtet.' }, { status: 503 })
    }
    return NextResponse.json({ error: 'Moodboard konnte nicht gespeichert werden.' }, { status: 500 })
  }

  const signed = await supabase.storage.from('documents').createSignedUrl(path, 60 * 10)
  return NextResponse.json({ ok: true, viewUrl: signed.data?.signedUrl ?? null })
}
