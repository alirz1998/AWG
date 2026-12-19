import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { invitationEmail, marketingConfirmEmail } from '@/lib/email/messages'
import { renderAwgEmailHtml } from '@/lib/email/layout'

describe('AWG email layout', () => {
  it('renders a branded invitation with logo, CTA and footer', () => {
    const message = invitationEmail({
      inviteUrl: 'https://awg-phi.vercel.app/einladung/11111111-1111-4111-8111-111111111111',
      kind: 'customer',
      companyName: 'Muster GmbH',
      projectLabel: 'Social Media Betreuung',
      roleLabel: 'Ansprechperson',
      origin: 'https://awg-phi.vercel.app',
    })
    assert.match(message.html, /AWG_logo_weis\.png/)
    assert.match(message.html, /Einladung annehmen/)
    assert.match(message.html, /Muster GmbH/)
    assert.match(message.html, /Application World GmbH/)
    assert.match(message.text, /einladung\/11111111-1111-4111-8111-111111111111/)
    assert.match(message.html, /awgit\.at\/kontakt/)
    assert.equal(message.html.includes('kontact'), false)
    assert.equal(message.html.includes('🎉'), false)
  })

  it('keeps marketing confirmation copy in German without emoji', () => {
    const message = marketingConfirmEmail({
      companyName: 'Muster GmbH',
      confirmUrl: 'https://awg-phi.vercel.app/analyse/bestaetigen/token',
      newsletterOptIn: false,
      origin: 'https://awg-phi.vercel.app',
    })
    assert.match(message.subject, /Marketinganalyse/)
    assert.match(message.html, /E-Mail bestätigen/)
    const html = renderAwgEmailHtml({
      preheader: 'Test',
      title: 'Test',
      paragraphs: ['Hallo'],
      origin: 'https://awg-phi.vercel.app',
    })
    assert.match(html, /#1d1c15/)
    assert.match(html, /#25241b/)
  })
})
