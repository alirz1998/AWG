export async function sendInviteEmail(token: string): Promise<'sent' | 'skipped' | 'failed'> {
  try {
    const response = await fetch('/api/admin/invitations/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token }),
    })
    const body = (await response.json().catch(() => null)) as { delivery?: 'sent' | 'skipped' | 'failed' } | null
    if (!response.ok) return 'failed'
    return body?.delivery ?? 'failed'
  } catch {
    return 'failed'
  }
}

export function inviteDeliveryHint(delivery: 'sent' | 'skipped' | 'failed'): string {
  if (delivery === 'sent') return 'Die Einladungs-E-Mail wurde versendet.'
  if (delivery === 'skipped') return 'Es ist kein E-Mail-Versand eingerichtet. Bitte den Link kopieren und selbst senden.'
  return 'Die Einladung wurde angelegt, die E-Mail konnte aber nicht versendet werden. Bitte den Link kopieren.'
}
