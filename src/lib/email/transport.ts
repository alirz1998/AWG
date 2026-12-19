import nodemailer from 'nodemailer'

export type EmailDelivery = 'sent' | 'skipped' | 'failed'
export type EmailTransportKind = 'smtp' | 'resend' | 'none'

export type OutgoingEmail = {
  to: string
  subject: string
  html: string
  text: string
}

function envValue(name: string): string {
  return process.env[name]?.trim() ?? ''
}

export function smtpPort(): number {
  const raw = envValue('SMTP_PORT')
  if (!raw) return 465
  const parsed = Number(raw)
  return Number.isInteger(parsed) && parsed > 0 && parsed <= 65535 ? parsed : 465
}

export function isSmtpConfigured(): boolean {
  return Boolean(envValue('SMTP_HOST') && envValue('SMTP_USER') && envValue('SMTP_PASS'))
}

export function isResendConfigured(): boolean {
  return Boolean(envValue('RESEND_API_KEY'))
}

export function selectEmailTransport(): EmailTransportKind {
  if (isSmtpConfigured()) return 'smtp'
  if (isResendConfigured()) return 'resend'
  return 'none'
}

export function smtpFromAddress(): string {
  return envValue('SMTP_FROM') || envValue('SMTP_USER')
}

export function resendFromAddress(): string {
  return envValue('RESEND_FROM_EMAIL') || 'AWG <onboarding@awgit.at>'
}

function smtpSecure(port: number): boolean {
  return port === 465
}

async function sendSmtpEmail(input: OutgoingEmail): Promise<EmailDelivery> {
  const host = envValue('SMTP_HOST')
  const user = envValue('SMTP_USER')
  const pass = envValue('SMTP_PASS')
  if (!host || !user || !pass) return 'skipped'

  const port = smtpPort()
  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: smtpSecure(port),
    auth: { user, pass },
  })

  try {
    await transporter.sendMail({
      from: smtpFromAddress(),
      to: input.to,
      subject: input.subject,
      html: input.html,
      text: input.text,
    })
    return 'sent'
  } catch (error) {
    console.error('SMTP-Versand fehlgeschlagen', error instanceof Error ? error.message : 'unbekannt')
    return 'failed'
  } finally {
    transporter.close()
  }
}

async function sendResendEmail(input: OutgoingEmail): Promise<EmailDelivery> {
  const apiKey = envValue('RESEND_API_KEY')
  if (!apiKey) return 'skipped'

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: resendFromAddress(),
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

export async function sendAppEmail(input: OutgoingEmail): Promise<EmailDelivery> {
  const transport = selectEmailTransport()
  if (transport === 'smtp') return sendSmtpEmail(input)
  if (transport === 'resend') return sendResendEmail(input)
  return 'skipped'
}
