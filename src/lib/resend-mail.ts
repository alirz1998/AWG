import { invitationEmail, marketingConfirmEmail } from '@/lib/email/messages'
import { isResendConfigured, isSmtpConfigured, sendAppEmail, selectEmailTransport } from '@/lib/email/transport'

export { isResendConfigured, isSmtpConfigured, selectEmailTransport }

export function isEmailConfigured(): boolean {
  return selectEmailTransport() !== 'none'
}

export async function sendConfirmationEmail(input: {
  to: string
  companyName: string
  confirmUrl: string
  newsletterOptIn: boolean
}): Promise<'sent' | 'skipped' | 'failed'> {
  const message = marketingConfirmEmail(input)
  return sendAppEmail({ to: input.to, ...message })
}

export async function sendInvitationEmail(input: {
  to: string
  inviteUrl: string
  kind: 'customer' | 'team'
  companyName?: string | null
  projectLabel?: string | null
  roleLabel?: string | null
  origin?: string
}): Promise<'sent' | 'skipped' | 'failed'> {
  const message = invitationEmail(input)
  return sendAppEmail({ to: input.to, ...message })
}
