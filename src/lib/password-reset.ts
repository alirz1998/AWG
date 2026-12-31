export const PASSWORD_RESET_CONFIRMATION =
  'Wenn ein Konto zu dieser E-Mail gehört, schicken wir dir einen Link zum Zurücksetzen.'

export function isValidResetEmail(value: string): boolean {
  const email = value.trim()
  return email.includes('@') && email.length >= 5 && email.length <= 254
}

export function passwordResetRedirect(origin: string): string {
  const base = origin.replace(/\/$/, '')
  return `${base}/auth/callback?next=${encodeURIComponent('/passwort-neu')}`
}

export function safeInternalPath(value: string | null | undefined, fallback = '/dashboard'): string {
  if (!value || !value.startsWith('/') || value.startsWith('//')) return fallback
  return value
}

export function validateNewPassword(password: string, repeat: string): string | null {
  if (password.length < 8) return 'Das Passwort muss mindestens 8 Zeichen haben.'
  if (password.length > 128) return 'Das Passwort ist zu lang.'
  if (password !== repeat) return 'Die Passwörter stimmen nicht überein.'
  return null
}
