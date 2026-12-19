export const AWG_EMAIL = {
  canvas: '#25241b',
  header: '#1d1c15',
  card: '#f7f5ee',
  cardText: '#1d1c15',
  muted: '#5c594c',
  hairline: '#d9d4c5',
  cta: '#3f3d30',
  ctaText: '#f7f5ee',
  footer: '#b5b2a3',
  siteUrl: 'https://awgit.at',
  contactUrl: 'https://awgit.at/kontakt',
  impressumUrl: 'https://awgit.at/impressum',
} as const

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

export function publicAppOrigin(fallbackOrigin?: string): string {
  const fromEnv = process.env.NEXT_PUBLIC_APP_URL?.trim() || process.env.NEXT_PUBLIC_SITE_URL?.trim()
  if (fromEnv) return fromEnv.replace(/\/$/, '')
  if (fallbackOrigin) return fallbackOrigin.replace(/\/$/, '')
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim()
  if (vercel) return `https://${vercel.replace(/^https?:\/\//, '').replace(/\/$/, '')}`
  return 'https://awg-phi.vercel.app'
}

export function awgLogoUrl(origin = publicAppOrigin()): string {
  return `${origin.replace(/\/$/, '')}/AWG_logo_weis.png`
}

export type AwgEmailContent = {
  preheader: string
  eyebrow?: string
  title: string
  paragraphs: string[]
  cta?: { label: string; href: string }
  footnote?: string
  transactional?: boolean
  origin?: string
}

export function renderAwgEmailHtml(content: AwgEmailContent): string {
  const origin = content.origin ?? publicAppOrigin()
  const logo = escapeHtml(awgLogoUrl(origin))
  const paragraphs = content.paragraphs
    .map(
      (paragraph) =>
        `<p style="margin:0 0 16px;font-size:16px;line-height:1.65;color:${AWG_EMAIL.cardText};">${paragraph}</p>`,
    )
    .join('')

  const cta = content.cta
    ? `<table role="presentation" cellspacing="0" cellpadding="0" style="margin:8px 0 24px;">
        <tr>
          <td bgcolor="${AWG_EMAIL.cta}" style="border-radius:999px;background:${AWG_EMAIL.cta};">
            <a href="${escapeHtml(content.cta.href)}" style="display:inline-block;padding:14px 28px;font-family:Georgia,'Times New Roman',serif;font-size:15px;line-height:1;color:${AWG_EMAIL.ctaText};text-decoration:none;border-radius:999px;">${escapeHtml(content.cta.label)}</a>
          </td>
        </tr>
      </table>
      <p style="margin:0 0 16px;font-size:13px;line-height:1.6;color:${AWG_EMAIL.muted};">Falls der Button nicht funktioniert, kopiere diesen Link in deinen Browser:<br /><a href="${escapeHtml(content.cta.href)}" style="color:${AWG_EMAIL.cta};word-break:break-all;">${escapeHtml(content.cta.href)}</a></p>`
    : ''

  const footnote = content.footnote
    ? `<p style="margin:0;font-size:13px;line-height:1.6;color:${AWG_EMAIL.muted};">${content.footnote}</p>`
    : ''

  const replyNote = content.transactional === false
    ? `Fragen? Schreib uns über <a href="${AWG_EMAIL.contactUrl}" style="color:${AWG_EMAIL.footer};">awgit.at/kontakt</a>.`
    : `Bitte antworte nicht auf diese E-Mail. Bei Fragen erreichst du uns unter <a href="${AWG_EMAIL.contactUrl}" style="color:${AWG_EMAIL.footer};">awgit.at/kontakt</a>.`

  return `<!DOCTYPE html>
<html lang="de">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <meta name="color-scheme" content="light dark" />
    <meta name="supported-color-schemes" content="light dark" />
    <title>${escapeHtml(content.title)}</title>
  </head>
  <body style="margin:0;padding:0;background:${AWG_EMAIL.canvas};">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${escapeHtml(content.preheader)}</div>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="${AWG_EMAIL.canvas}" style="background:${AWG_EMAIL.canvas};">
      <tr>
        <td align="center" style="padding:32px 16px;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;">
            <tr>
              <td bgcolor="${AWG_EMAIL.header}" style="background:${AWG_EMAIL.header};padding:28px 32px;border-radius:20px 20px 0 0;">
                <img src="${logo}" alt="AWG" width="92" height="52" style="display:block;width:92px;height:auto;border:0;" />
              </td>
            </tr>
            <tr>
              <td bgcolor="${AWG_EMAIL.card}" style="background:${AWG_EMAIL.card};padding:36px 32px 28px;border-radius:0 0 20px 20px;">
                ${content.eyebrow ? `<p style="margin:0 0 10px;font-family:Arial,Helvetica,sans-serif;font-size:11px;letter-spacing:0.16em;text-transform:uppercase;color:${AWG_EMAIL.muted};">${escapeHtml(content.eyebrow)}</p>` : ''}
                <h1 style="margin:0 0 20px;font-family:Georgia,'Times New Roman',serif;font-size:28px;line-height:1.25;font-weight:400;color:${AWG_EMAIL.cardText};">${escapeHtml(content.title)}</h1>
                <div style="font-family:Arial,Helvetica,sans-serif;">
                  ${paragraphs}
                  ${cta}
                  ${footnote}
                </div>
              </td>
            </tr>
            <tr>
              <td style="padding:22px 8px 0;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.7;color:${AWG_EMAIL.footer};">
                Application World GmbH · AWG Werbeagentur<br />
                <a href="${AWG_EMAIL.siteUrl}" style="color:${AWG_EMAIL.footer};">awgit.at</a>
                · <a href="${AWG_EMAIL.impressumUrl}" style="color:${AWG_EMAIL.footer};">Impressum</a><br />
                ${replyNote}
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`
}

export function renderAwgEmailText(content: AwgEmailContent): string {
  const lines = [
    'AWG',
    '',
    content.title,
    '',
    ...content.paragraphs.map((paragraph) => paragraph.replace(/<[^>]+>/g, '')),
  ]
  if (content.cta) {
    lines.push('', `${content.cta.label}: ${content.cta.href}`)
  }
  if (content.footnote) {
    lines.push('', content.footnote.replace(/<[^>]+>/g, ''))
  }
  lines.push(
    '',
    'Application World GmbH · AWG Werbeagentur',
    'https://awgit.at',
    content.transactional === false
      ? 'Kontakt: https://awgit.at/kontakt'
      : 'Bitte antworte nicht auf diese E-Mail. Kontakt: https://awgit.at/kontakt',
  )
  return lines.join('\n')
}
