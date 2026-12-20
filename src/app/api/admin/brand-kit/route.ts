import { NextResponse } from 'next/server'
import { parseBrandColors } from '@/lib/brand-kit'
import { getCallerAccess } from '@/lib/permissions-server'
import { rolesHaveCapability } from '@/lib/permissions'
import { isMissingRelationError } from '@/lib/schema-missing'
import { createClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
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

  const input = body && typeof body === 'object' ? (body as Record<string, unknown>) : {}
  const companyId = typeof input.companyId === 'string' ? input.companyId : ''
  if (!companyId) return NextResponse.json({ error: 'Firma fehlt.' }, { status: 400 })

  const supabase = await createClient()
  const payload = {
    company_id: companyId,
    colors: parseBrandColors(input.colors),
    primary_font: typeof input.primaryFont === 'string' && input.primaryFont.trim() ? input.primaryFont.trim() : null,
    secondary_font: typeof input.secondaryFont === 'string' && input.secondaryFont.trim() ? input.secondaryFont.trim() : null,
    font_notes: typeof input.fontNotes === 'string' && input.fontNotes.trim() ? input.fontNotes.trim() : null,
    guidelines: typeof input.guidelines === 'string' && input.guidelines.trim() ? input.guidelines.trim() : null,
    updated_at: new Date().toISOString(),
    updated_by: access.userId,
  }

  const { error } = await supabase.from('brand_kits').upsert(payload, { onConflict: 'company_id' })
  if (error) {
    if (isMissingRelationError(error, 'brand_kits')) {
      return NextResponse.json({ error: 'Das Brand-Kit ist in dieser Umgebung noch nicht eingerichtet.' }, { status: 503 })
    }
    return NextResponse.json({ error: 'Brand-Kit konnte nicht gespeichert werden.' }, { status: 500 })
  }

  return NextResponse.json({ ok: true })
}
