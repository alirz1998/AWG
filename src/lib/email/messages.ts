import { escapeHtml, publicAppOrigin, renderAwgEmailHtml, renderAwgEmailText, type AwgEmailContent } from '@/lib/email/layout'

export function marketingConfirmEmail(input: {
  companyName: string
  confirmUrl: string
  newsletterOptIn: boolean
  origin?: string
}): { subject: string; html: string; text: string } {
  const newsletterLine = input.newsletterOptIn
    ? 'Du hast den Newsletter angekreuzt. Mit dem Klick bestätigst du auch, dass du gelegentlich Marketing-Tipps von AWG bekommen möchtest. Eine Abmeldung ist jederzeit möglich.'
    : 'Du hast den Newsletter nicht angekreuzt. Wir nutzen diese Adresse nur für deine Analyse und eine mögliche Rückmeldung zu deiner Anfrage.'

  const content: AwgEmailContent = {
    origin: input.origin ?? publicAppOrigin(),
    preheader: 'Bitte bestätige deine E-Mail-Adresse für die AWG Marketinganalyse.',
    eyebrow: 'Marketinganalyse',
    title: 'E-Mail bestätigen',
    paragraphs: [
      'Hallo,',
      `danke für deine Anfrage zur kostenlosen Marketinganalyse für <strong>${escapeHtml(input.companyName)}</strong>.`,
      'Bitte bestätige deine E-Mail-Adresse. Danach kannst du deine Auswertung jederzeit wieder öffnen.',
      escapeHtml(newsletterLine),
    ],
    cta: { label: 'E-Mail bestätigen', href: input.confirmUrl },
    footnote: 'Wenn du diese Anfrage nicht gestellt hast, kannst du diese E-Mail ignorieren.',
    transactional: true,
  }

  return {
    subject: 'Bitte bestätige deine E-Mail — deine AWG Marketinganalyse',
    html: renderAwgEmailHtml(content),
    text: renderAwgEmailText({
      ...content,
      paragraphs: [
        'Hallo,',
        `danke für deine Anfrage zur kostenlosen Marketinganalyse für ${input.companyName}.`,
        'Bitte bestätige deine E-Mail-Adresse. Danach kannst du deine Auswertung jederzeit wieder öffnen.',
        newsletterLine,
      ],
    }),
  }
}

export function invitationEmail(input: {
  inviteUrl: string
  kind: 'customer' | 'team'
  companyName?: string | null
  projectLabel?: string | null
  roleLabel?: string | null
  origin?: string
}): { subject: string; html: string; text: string } {
  const isTeam = input.kind === 'team'
  const company = input.companyName?.trim()
  const project = input.projectLabel?.trim()
  const role = input.roleLabel?.trim()

  const intro = isTeam
    ? 'du wurdest eingeladen, dem AWG-Team im Kundenportal beizutreten.'
    : company
      ? `du wurdest eingeladen, dem AWG-Kundenportal für <strong>${escapeHtml(company)}</strong> beizutreten.`
      : 'du wurdest eingeladen, dem AWG-Kundenportal beizutreten.'

  const details = [project ? `Projekt: ${project}` : null, role ? `Rolle: ${role}` : null]
    .filter(Boolean)
    .join(' · ')

  const content: AwgEmailContent = {
    origin: input.origin ?? publicAppOrigin(),
    preheader: isTeam ? 'Einladung ins AWG-Team' : 'Einladung ins AWG-Kundenportal',
    eyebrow: isTeam ? 'Team-Einladung' : 'Kundenportal',
    title: isTeam ? 'Einladung ins AWG-Team' : 'Einladung ins Kundenportal',
    paragraphs: [
      'Hallo,',
      intro,
      details ? escapeHtml(details) : 'Über den folgenden Link legst du dein Konto an und startest das Onboarding.',
      'Danach bist du direkt im Portal angemeldet. Eine zweite Bestätigungs-E-Mail brauchst du nicht.',
    ].filter((paragraph) => paragraph.length > 0),
    cta: { label: 'Einladung annehmen', href: input.inviteUrl },
    footnote: 'Wenn du diese Einladung nicht erwartet hast, kannst du diese E-Mail ignorieren.',
    transactional: true,
  }

  return {
    subject: isTeam ? 'Einladung ins AWG-Team' : `Einladung ins AWG-Kundenportal${company ? ` — ${company}` : ''}`,
    html: renderAwgEmailHtml(content),
    text: renderAwgEmailText({
      ...content,
      paragraphs: [
        'Hallo,',
        isTeam
          ? 'du wurdest eingeladen, dem AWG-Team im Kundenportal beizutreten.'
          : company
            ? `du wurdest eingeladen, dem AWG-Kundenportal für ${company} beizutreten.`
            : 'du wurdest eingeladen, dem AWG-Kundenportal beizutreten.',
        details || 'Über den folgenden Link legst du dein Konto an und startest das Onboarding.',
        'Danach bist du direkt im Portal angemeldet. Eine zweite Bestätigungs-E-Mail brauchst du nicht.',
      ],
    }),
  }
}
