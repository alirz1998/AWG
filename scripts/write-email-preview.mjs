import { mkdirSync, writeFileSync } from 'node:fs'
import { invitationEmail } from '../src/lib/email/messages.ts'

const message = invitationEmail({
  inviteUrl: 'https://awg-phi.vercel.app/einladung/11111111-1111-4111-8111-111111111111',
  kind: 'customer',
  companyName: 'Muster GmbH',
  projectLabel: 'Social Media Betreuung',
  roleLabel: 'Ansprechperson',
  origin: 'https://awg-phi.vercel.app',
})

mkdirSync('/tmp/awg-email-preview', { recursive: true })
writeFileSync('/tmp/awg-email-preview/invitation.html', message.html)
console.log('wrote /tmp/awg-email-preview/invitation.html')
