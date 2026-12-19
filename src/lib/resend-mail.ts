import { invitationEmail, marketingConfirmEmail } from '@/lib/email/messages'

export function isResendConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY?.trim())
}

async function sendResendEmail(input: {
  to: string
  subject: string
  html: string
  text: string
}): Promise<'sent' | 'skipped' | 'failed'> {
  const apiKey = process.env.RESEND_API_KEY?.trim()
  if (!apiKey) return 'skipped'

  const from = process.env.RESEND_FROM_EMAIL?.trim() || 'AWG <onboarding@awgit.at>'

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [input.to],
        subject: input.subject,
        html: input.html,
        text: input.text,
      }),
    })
    if (!response.ok) {
      console.error('Resend-Versand fehlgeschlagen', response.status)
      return 'failed'
    }
    return 'sent'
  } catch (error) {
    console.error('Resend nicht erreichbar', error instanceof Error ? error.message : 'unbekannt')
    return 'failed'
  }
}

export async function sendConfirmationEmail(input: {
  to: string
  companyName: string
  confirmUrl: string
  newsletterOptIn: boolean
}): Promise<'sent' | 'skipped' | 'failed'> {
  const message = marketingConfirmEmail(input)
  return sendResendEmail({ to: input.to, ...message })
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
  return sendResendEmail({ to: input.to, ...message })
}
