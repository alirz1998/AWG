export const LOGO_MAX_BYTES = 2 * 1024 * 1024
export const LOGO_ALLOWED_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const

export type LogoCheck =
  | { ok: true; mime: (typeof LOGO_ALLOWED_TYPES)[number]; extension: 'png' | 'jpg' | 'webp' }
  | { ok: false; error: string }

function startsWith(bytes: Uint8Array, signature: number[]): boolean {
  return signature.every((value, index) => bytes[index] === value)
}

export function detectLogoMime(bytes: Uint8Array): (typeof LOGO_ALLOWED_TYPES)[number] | null {
  if (bytes.length >= 8 && startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return 'image/png'
  }
  if (bytes.length >= 3 && startsWith(bytes, [0xff, 0xd8, 0xff])) {
    return 'image/jpeg'
  }
  if (
    bytes.length >= 12 &&
    startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return 'image/webp'
  }
  return null
}

export function looksLikeSvg(bytes: Uint8Array): boolean {
  const head = new TextDecoder('utf-8', { fatal: false }).decode(bytes.slice(0, 256)).trim().toLowerCase()
  return head.startsWith('<svg') || head.startsWith('<?xml') || head.includes('<svg')
}

export function validateLogoUpload(input: {
  size: number
  declaredType?: string | null
  bytes: Uint8Array
}): LogoCheck {
  if (input.size <= 0 || input.bytes.length === 0) {
    return { ok: false, error: 'Bitte eine Logo-Datei wählen.' }
  }
  if (input.size > LOGO_MAX_BYTES || input.bytes.length > LOGO_MAX_BYTES) {
    return { ok: false, error: 'Das Logo darf höchstens 2 MB groß sein.' }
  }
  if (looksLikeSvg(input.bytes) || (input.declaredType ?? '').includes('svg')) {
    return { ok: false, error: 'SVG-Logos sind hier nicht erlaubt. Bitte PNG, JPG oder WebP verwenden.' }
  }
  const mime = detectLogoMime(input.bytes)
  if (!mime) {
    return { ok: false, error: 'Bitte ein Logo als PNG, JPG oder WebP hochladen.' }
  }
  return {
    ok: true,
    mime,
    extension: mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg',
  }
}

export function companyLogoStoragePath(companyId: string, extension: string): string {
  return `company-logo/${companyId}/logo.${extension}`
}
