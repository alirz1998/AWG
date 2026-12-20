import type { createClient } from '@/lib/supabase/server'
import { isMissingRelationError } from '@/lib/schema-missing'

type SupabaseServerClient = Awaited<ReturnType<typeof createClient>>

export type BrandColor = {
  name: string
  hex: string
}

export type BrandKitRecord = {
  company_id: string
  colors: BrandColor[]
  primary_font: string | null
  secondary_font: string | null
  font_notes: string | null
  guidelines: string | null
}

export type BrandKitAsset = {
  id: string
  company_id: string
  title: string
  kind: string
  file_path: string
  mime_type: string | null
  uploaded_at: string
  viewUrl: string | null
  downloadUrl: string | null
}

export type BrandKitLoad =
  | { status: 'ready'; kit: BrandKitRecord; assets: BrandKitAsset[] }
  | { status: 'missing-schema' }
  | { status: 'error' }

const HEX = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/

export function parseBrandColors(value: unknown): BrandColor[] {
  if (!Array.isArray(value)) return []
  return value.flatMap((item) => {
    if (!item || typeof item !== 'object') return []
    const name = 'name' in item && typeof item.name === 'string' ? item.name.trim() : ''
    const hex = 'hex' in item && typeof item.hex === 'string' ? item.hex.trim() : ''
    if (!name || !HEX.test(hex)) return []
    return [{ name, hex: hex.toUpperCase() }]
  })
}

export function emptyBrandKit(companyId: string): BrandKitRecord {
  return {
    company_id: companyId,
    colors: [],
    primary_font: null,
    secondary_font: null,
    font_notes: null,
    guidelines: null,
  }
}

export async function loadBrandKit(
  supabase: SupabaseServerClient,
  companyId: string,
): Promise<BrandKitLoad> {
  const kitQuery = await supabase
    .from('brand_kits')
    .select('company_id, colors, primary_font, secondary_font, font_notes, guidelines')
    .eq('company_id', companyId)
    .maybeSingle()

  if (kitQuery.error) {
    if (isMissingRelationError(kitQuery.error, 'brand_kits')) return { status: 'missing-schema' }
    return { status: 'error' }
  }

  const assetsQuery = await supabase
    .from('brand_kit_assets')
    .select('id, company_id, title, kind, file_path, mime_type, uploaded_at')
    .eq('company_id', companyId)
    .order('uploaded_at', { ascending: false })

  if (assetsQuery.error) {
    if (isMissingRelationError(assetsQuery.error, 'brand_kit_assets')) return { status: 'missing-schema' }
    return { status: 'error' }
  }

  const kitRow = kitQuery.data
  const kit: BrandKitRecord = kitRow
    ? {
        company_id: kitRow.company_id,
        colors: parseBrandColors(kitRow.colors),
        primary_font: kitRow.primary_font,
        secondary_font: kitRow.secondary_font,
        font_notes: kitRow.font_notes,
        guidelines: kitRow.guidelines,
      }
    : emptyBrandKit(companyId)

  const assets = await Promise.all(
    (assetsQuery.data ?? []).map(async (asset) => {
      const [{ data: viewSigned }, { data: downloadSigned }] = await Promise.all([
        supabase.storage.from('documents').createSignedUrl(asset.file_path, 60 * 10),
        supabase.storage.from('documents').createSignedUrl(asset.file_path, 60 * 10, { download: true }),
      ])
      return {
        ...asset,
        viewUrl: viewSigned?.signedUrl ?? null,
        downloadUrl: downloadSigned?.signedUrl ?? null,
      }
    }),
  )

  return { status: 'ready', kit, assets }
}

export function brandKitStoragePath(companyId: string, fileName: string): string {
  const safe = fileName.replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/^-+|-+$/g, '') || 'datei'
  return `brand-kit/${companyId}/${Date.now()}-${safe}`
}
