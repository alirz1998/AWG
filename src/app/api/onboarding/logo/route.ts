import { NextResponse } from 'next/server'
import { getAuthUser, getUserProjectRoles, unwrapOne } from '@/lib/auth-session'
import { companyLogoStoragePath, validateLogoUpload } from '@/lib/onboarding-logo'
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

  const form = await request.formData()
  const file = form.get('file')
  if (!(file instanceof File)) {
    return NextResponse.json({ error: 'Bitte eine Logo-Datei wählen.' }, { status: 400 })
  }

  const bytes = new Uint8Array(await file.arrayBuffer())
  const checked = validateLogoUpload({ size: file.size, declaredType: file.type, bytes })
  if (!checked.ok) return NextResponse.json({ error: checked.error }, { status: 400 })

  const project = unwrapOne(roles.find((row) => row.project_id)?.projects)
  const company = unwrapOne(project?.companies)
  if (!company?.id) {
    return NextResponse.json({ error: 'Keine Firma gefunden.' }, { status: 400 })
  }

  const supabase = await createClient()
  const path = companyLogoStoragePath(company.id, checked.extension)
  const upload = await supabase.storage.from('documents').upload(path, bytes, {
    contentType: checked.mime,
    upsert: true,
  })
  if (upload.error) {
    return NextResponse.json({ error: 'Das Logo konnte nicht hochgeladen werden.' }, { status: 500 })
  }

  const saved = await supabase.rpc('save_company_logo', { p_path: path })
  if (saved.error) {
    if (missingOnboardingSchema(saved.error)) {
      return NextResponse.json({ error: 'Onboarding ist hier noch nicht eingerichtet.' }, { status: 503 })
    }
    return NextResponse.json({ error: 'Das Logo konnte nicht gespeichert werden.' }, { status: 500 })
  }

  const signed = await supabase.storage.from('documents').createSignedUrl(path, 60 * 10)
  return NextResponse.json({ ok: true, logoUrl: signed.data?.signedUrl ?? null })
}
