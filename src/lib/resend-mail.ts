function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

export function isResendConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY?.trim())
}

export async function sendConfirmationEmail(input: {
  to: string
  companyName: string
  confirmUrl: string
  newsletterOptIn: boolean
}): Promise<'sent' | 'skipped' | 'failed'> {
  const apiKey = process.env.RESEND_API_KEY?.trim()
  if (!apiKey) return 'skipped'

  const from = process.env.RESEND_FROM_EMAIL?.trim() || 'AWG <onboarding@awgit.at>'
  const company = escapeHtml(input.companyName)
  const confirmUrl = escapeHtml(input.confirmUrl)
  const newsletterLine = input.newsletterOptIn
    ? 'Du hast den Newsletter angekreuzt. Mit dem Klick bestätigst du auch, dass du gelegentlich Marketing-Tipps von AWG bekommen möchtest. Abmelden geht jederzeit.'
    : 'Du hast den Newsletter nicht angekreuzt. Wir nutzen diese Adresse nur für deine Analyse und eine mögliche Rückmeldung zu deiner Anfrage.'

  const text = [
    `Hallo,`,
    ``,
    `danke für deine Anfrage zur kostenlosen Marketinganalyse für ${input.companyName}.`,
    ``,
    `Bitte bestätige deine E-Mail-Adresse. Danach kannst du deine Auswertung jederzeit wieder öffnen:`,
    input.confirmUrl,
    ``,
    newsletterLine,
    ``,
    `Wenn du diese Anfrage nicht gestellt hast, kannst du diese E-Mail ignorieren.`,
    ``,
    `AWG`,
    `https://awgit.at`,
  ].join('\n')

  const html = `<!DOCTYPE html>
<html lang="de">
  <body style="margin:0;padding:24px;background:#f4f3ee;color:#1c1b16;font-family:Arial,Helvetica,sans-serif;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" style="max-width:520px;background:#ffffff;border-radius:20px;padding:32px;">
            <tr>
              <td>
                <p style="margin:0 0 8px;font-size:13px;letter-spacing:0.08em;">AWG</p>
                <h1 style="margin:0 0 16px;font-size:22px;font-weight:400;">E-Mail bestätigen</h1>
                <p style="margin:0 0 12px;font-size:15px;line-height:1.5;">Hallo,</p>
                <p style="margin:0 0 12px;font-size:15px;line-height:1.5;">danke für deine Anfrage zur kostenlosen Marketinganalyse für <strong>${company}</strong>.</p>
                <p style="margin:0 0 20px;font-size:15px;line-height:1.5;">Bitte bestätige deine E-Mail-Adresse. Danach kannst du deine Auswertung jederzeit wieder öffnen.</p>
                <p style="margin:0 0 20px;">
                  <a href="${confirmUrl}" style="display:inline-block;background:#2a2920;color:#ffffff;text-decoration:none;border-radius:999px;padding:12px 20px;font-size:15px;">E-Mail bestätigen</a>
                </p>
                <p style="margin:0 0 12px;font-size:14px;line-height:1.5;color:#3d3b2e;">${escapeHtml(newsletterLine)}</p>
                <p style="margin:0;font-size:13px;line-height:1.5;color:#6b6758;">Wenn du diese Anfrage nicht gestellt hast, kannst du diese E-Mail ignorieren.</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`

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
        subject: 'Bitte bestätige deine E-Mail — deine AWG Marketinganalyse',
        html,
        text,
      }),
    })
    if (!response.ok) {
      console.error('Resend-Bestätigung fehlgeschlagen', response.status)
      return 'failed'
    }
    return 'sent'
  } catch (error) {
    console.error('Resend-Bestätigung nicht erreichbar', error instanceof Error ? error.message : 'unbekannt')
    return 'failed'
  }
}
