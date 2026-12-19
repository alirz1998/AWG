import assert from 'node:assert/strict'
import { afterEach, describe, it } from 'node:test'
import {
  isResendConfigured,
  isSmtpConfigured,
  selectEmailTransport,
  sendAppEmail,
  smtpFromAddress,
  smtpPort,
} from '@/lib/email/transport'

const KEYS = ['SMTP_HOST', 'SMTP_PORT', 'SMTP_USER', 'SMTP_PASS', 'SMTP_FROM', 'RESEND_API_KEY', 'RESEND_FROM_EMAIL'] as const

const original = Object.fromEntries(KEYS.map((key) => [key, process.env[key]]))

function clearMailEnv() {
  for (const key of KEYS) delete process.env[key]
}

afterEach(() => {
  for (const key of KEYS) {
    const value = original[key]
    if (value === undefined) delete process.env[key]
    else process.env[key] = value
  }
})

describe('email transport selection', () => {
  it('prefers SMTP when host, user and password are set', () => {
    clearMailEnv()
    process.env.SMTP_HOST = 'smtp.easyname.com'
    process.env.SMTP_USER = 'office@awgit.at'
    process.env.SMTP_PASS = 'secret-password'
    process.env.RESEND_API_KEY = 're_test'
    assert.equal(isSmtpConfigured(), true)
    assert.equal(isResendConfigured(), true)
    assert.equal(selectEmailTransport(), 'smtp')
  })

  it('falls back to Resend when SMTP is not configured', () => {
    clearMailEnv()
    process.env.SMTP_HOST = 'smtp.easyname.com'
    process.env.RESEND_API_KEY = 're_test'
    assert.equal(isSmtpConfigured(), false)
    assert.equal(selectEmailTransport(), 'resend')
  })

  it('returns none when neither SMTP nor Resend is configured', async () => {
    clearMailEnv()
    assert.equal(selectEmailTransport(), 'none')
    const delivery = await sendAppEmail({
      to: 'kunde@example.com',
      subject: 'Test',
      html: '<p>Test</p>',
      text: 'Test',
    })
    assert.equal(delivery, 'skipped')
  })

  it('defaults SMTP port to 465 and uses SMTP_USER when SMTP_FROM is empty', () => {
    clearMailEnv()
    process.env.SMTP_USER = 'office@awgit.at'
    assert.equal(smtpPort(), 465)
    assert.equal(smtpFromAddress(), 'office@awgit.at')
    process.env.SMTP_PORT = '587'
    process.env.SMTP_FROM = 'AWG <office@awgit.at>'
    assert.equal(smtpPort(), 587)
    assert.equal(smtpFromAddress(), 'AWG <office@awgit.at>')
  })
})
