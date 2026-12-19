export const INVITATION_TOKEN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export const INVITE_MESSAGES = {
  invalid: 'Diese Einladung ist ungültig oder nicht mehr verfügbar.',
  expired: 'Diese Einladung ist abgelaufen.',
  accepted: 'Diese Einladung wurde bereits angenommen.',
  existingUser: 'Für diese E-Mail-Adresse gibt es bereits ein Konto. Bitte melde dich an, um die Einladung anzunehmen.',
  mismatch: 'Diese Einladung gehört zu einer anderen E-Mail-Adresse.',
  missingName: 'Bitte Vorname und Nachname angeben.',
  shortPassword: 'Das Passwort muss mindestens 8 Zeichen haben.',
  invalidEmail: 'Bitte eine gültige E-Mail-Adresse angeben.',
  unavailable: 'Die Registrierung ist serverseitig noch nicht eingerichtet.',
  failed: 'Das Konto konnte gerade nicht angelegt werden. Bitte versuch es gleich noch einmal.',
  assignedLogin: 'Das Konto wurde angelegt. Bitte melde dich mit deiner E-Mail-Adresse und deinem Passwort an.',
} as const

export type InvitationRecord = {
  id: string
  email: string
  role: string
  status: string
  expires_at: string
  company_id: string | null
  project_id: string | null
}

export type InviteRegistrationInput = {
  token: unknown
  email: unknown
  password: unknown
  firstName: unknown
  lastName: unknown
}

export type ValidInviteRegistration = {
  token: string
  email: string
  password: string
  firstName: string
  lastName: string
}

export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase()
}

export function emailsMatch(left: string, right: string): boolean {
  const a = normalizeEmail(left)
  const b = normalizeEmail(right)
  return a.length > 0 && a === b
}

export function isInvitationToken(value: unknown): value is string {
  return typeof value === 'string' && INVITATION_TOKEN.test(value)
}

export function invitationIsExpired(invite: Pick<InvitationRecord, 'status' | 'expires_at'>, now = new Date()): boolean {
  if (invite.status === 'abgelaufen') return true
  if (invite.status !== 'offen') return false
  return new Date(invite.expires_at).getTime() < now.getTime()
}

export function invitationIsAccepted(invite: Pick<InvitationRecord, 'status'>): boolean {
  return invite.status === 'angenommen'
}

export function invitationIsOpen(invite: Pick<InvitationRecord, 'status' | 'expires_at'>, now = new Date()): boolean {
  return invite.status === 'offen' && !invitationIsExpired(invite, now)
}

function asTrimmedString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

export function parseInviteRegistrationInput(input: InviteRegistrationInput):
  | { ok: true; data: ValidInviteRegistration }
  | { ok: false; error: string } {
  if (!isInvitationToken(input.token)) {
    return { ok: false, error: INVITE_MESSAGES.invalid }
  }

  const email = asTrimmedString(input.email)
  const password = typeof input.password === 'string' ? input.password : ''
  const firstName = asTrimmedString(input.firstName)
  const lastName = asTrimmedString(input.lastName)

  if (!firstName || !lastName) return { ok: false, error: INVITE_MESSAGES.missingName }
  if (firstName.length > 80 || lastName.length > 80) return { ok: false, error: INVITE_MESSAGES.missingName }
  if (!email || !email.includes('@') || email.length > 254) return { ok: false, error: INVITE_MESSAGES.invalidEmail }
  if (password.length < 8) return { ok: false, error: INVITE_MESSAGES.shortPassword }
  if (password.length > 128) return { ok: false, error: INVITE_MESSAGES.shortPassword }

  return {
    ok: true,
    data: {
      token: input.token,
      email,
      password,
      firstName,
      lastName,
    },
  }
}

export function validateInvitationForRegistration(
  invite: InvitationRecord | null,
  submittedEmail: string,
  now = new Date(),
): { ok: true; invite: InvitationRecord } | { ok: false; error: string; status: number } {
  if (!invite) return { ok: false, error: INVITE_MESSAGES.invalid, status: 404 }
  if (invitationIsAccepted(invite)) return { ok: false, error: INVITE_MESSAGES.accepted, status: 409 }
  if (!invitationIsOpen(invite, now)) return { ok: false, error: INVITE_MESSAGES.expired, status: 410 }
  if (!emailsMatch(invite.email, submittedEmail)) {
    return { ok: false, error: INVITE_MESSAGES.invalid, status: 400 }
  }
  return { ok: true, invite }
}

export function isExistingAuthUserError(error: { message?: string; code?: string; status?: number } | null): boolean {
  if (!error) return false
  const code = (error.code ?? '').toLowerCase()
  const message = (error.message ?? '').toLowerCase()
  return (
    code === 'email_exists' ||
    code === 'user_already_exists' ||
    message.includes('already been registered') ||
    message.includes('already registered') ||
    message.includes('user already exists')
  )
}

export function inviteUserMetadata(firstName: string, lastName: string) {
  return {
    vorname: firstName,
    nachname: lastName,
    first_name: firstName,
    last_name: lastName,
  }
}
