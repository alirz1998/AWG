import { NextResponse } from 'next/server'
import { brandKitStoragePath } from '@/lib/brand-kit'
import { getCallerAccess } from '@/lib/permissions-server'
import { rolesHaveCapability } from '@/lib/permissions'
import { isMissingRelationError } from '@/lib/schema-missing'
import { createClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

const ALLOWED_TYPES = new Set(['image/png', 'image/svg+xml', 'image/jpeg', 'application/pdf'])

export async function POST(request: Request) {
  const access = await getCallerAccess()
  if (!access) return NextResponse.json({ error: 'Nicht angemeldet.' }, { status: 401 })
  if (!rolesHaveCapability(access.roles, 'brandKit.write')) {
    return NextResponse.json({ error: 'Keine Berechtigung.' }, { status: 403 })
  }

  const form = await request.formData()
  const companyId = String(form.get('companyId') ?? '')
  const title = String(form.get('title') ?? '').trim()
  const kind = String(form.get('kind') ?? 'logo')
  const file = form.get('file')
  if (!companyId || !(file instanceof File)) {
    return NextResponse.json({ error: 'Datei oder Firma fehlt.' }, { status: 400 })
  }
  if (file.type && !ALLOWED_TYPES.has(file.type)) {
    return NextResponse.json({ error: 'Bitte PNG, SVG, JPG oder PDF hochladen.' }, { status: 400 })
  }

  const supabase = await createClient()
  const path = brandKitStoragePath(companyId, file.name)
  const upload = await supabase.storage.from('documents').upload(path, file, { contentType: file.type || undefined })
  if (upload.error) {
    return NextResponse.json({ error: 'Datei konnte nicht hochgeladen werden.' }, { status: 500 })
  }

  const insert = await supabase.from('brand_kit_assets').insert({
    company_id: companyId,
    title: title || file.name,
    kind: ['logo', 'photo', 'template', 'other'].includes(kind) ? kind : 'other',
    file_path: path,
    mime_type: file.type || null,
    uploaded_by: access.userId,
  })

  if (insert.error) {
    await supabase.storage.from('documents').remove([path])
    if (isMissingRelationError(insert.error, 'brand_kit_assets')) {
      return NextResponse.json({ error: 'Das Brand-Kit ist in dieser Umgebung noch nicht eingerichtet.' }, { status: 503 })
    }
    return NextResponse.json({ error: 'Datei konnte nicht gespeichert werden.' }, { status: 500 })
  }

  return NextResponse.json({ ok: true })
}

export async function DELETE(request: Request) {
  const access = await getCallerAccess()
  if (!access) return NextResponse.json({ error: 'Nicht angemeldet.' }, { status: 401 })
  if (!rolesHaveCapability(access.roles, 'brandKit.write')) {
    return NextResponse.json({ error: 'Keine Berechtigung.' }, { status: 403 })
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Die Angaben konnten nicht gelesen werden.' }, { status: 400 })
  }
  const id = body && typeof body === 'object' && 'id' in body ? (body as { id?: unknown }).id : null
  if (typeof id !== 'string') return NextResponse.json({ error: 'Datei fehlt.' }, { status: 400 })

  const supabase = await createClient()
  const existing = await supabase.from('brand_kit_assets').select('id, file_path').eq('id', id).maybeSingle()
  if (existing.error || !existing.data) {
    return NextResponse.json({ error: 'Datei nicht gefunden.' }, { status: 404 })
  }

  await supabase.storage.from('documents').remove([existing.data.file_path])
  const removed = await supabase.from('brand_kit_assets').delete().eq('id', id)
  if (removed.error) {
    return NextResponse.json({ error: 'Datei konnte nicht gelöscht werden.' }, { status: 500 })
  }
  return NextResponse.json({ ok: true })
}
