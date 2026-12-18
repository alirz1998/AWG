import { NextResponse } from 'next/server'
import { validateSubmission } from '@/lib/marketing-analysis'
import { insertMarketingLead } from '@/lib/marketing-leads-db'
import { clientIp, rateLimit } from '@/lib/rate-limit'
import { sendConfirmationEmail } from '@/lib/resend-mail'
import { runWebsiteCheck } from '@/lib/website-check-server'

export const dynamic = 'force-dynamic'

function json(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { 'Cache-Control': 'no-store' },
  })
}

export async function POST(request: Request) {
  const ip = clientIp(request)
  const burst = rateLimit(`analyse:burst:${ip}`, 8, 60_000)
  const hourly = rateLimit(`analyse:hour:${ip}`, 40, 60 * 60_000)
  if (!burst.ok || !hourly.ok) {
    const retryAfterSec = !burst.ok ? burst.retryAfterSec : !hourly.ok ? hourly.retryAfterSec : 60
    return NextResponse.json(
      { error: 'Zu viele Anfragen. Bitte warte einen Moment und versuch es dann noch einmal.' },
      { status: 429, headers: { 'Cache-Control': 'no-store', 'Retry-After': String(retryAfterSec) } }
    )
  }

  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return json({ error: 'Die Analyse ist serverseitig noch nicht eingerichtet.' }, 503)
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return json({ error: 'Die Angaben konnten nicht gelesen werden.' }, 400)
  }

  const parsed = validateSubmission(body)
  if (!parsed.ok) return json({ error: parsed.error }, 400)
  if (parsed.honeypot) return json({ ok: true })

  try {
    const websiteCheck = parsed.data.website ? await runWebsiteCheck(parsed.data.website) : null
    const { reportToken, confirmationToken } = await insertMarketingLead(parsed.data, websiteCheck)
    const origin = new URL(request.url).origin
    const confirmUrl = `${origin}/analyse/bestaetigen/${confirmationToken}`
    const delivery = await sendConfirmationEmail({
      to: parsed.data.email,
      companyName: parsed.data.companyName,
      confirmUrl,
      newsletterOptIn: parsed.data.newsletterOptIn,
    })

    const hinweis = delivery === 'sent' ? '?hinweis=mail' : delivery === 'failed' ? '?hinweis=mailfehler' : ''
    return json({
      ok: true,
      reportUrl: `/analyse/bericht/${reportToken}${hinweis}`,
      emailDelivery: delivery,
    })
  } catch (error) {
    console.error('Marketinganalyse speichern fehlgeschlagen', error instanceof Error ? error.message : 'unbekannt')
    return json({ error: 'Die Analyse konnte gerade nicht gespeichert werden. Bitte versuch es gleich noch einmal.' }, 500)
  }
}
