import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  isValidResetEmail,
  PASSWORD_RESET_CONFIRMATION,
  passwordResetRedirect,
  safeInternalPath,
  validateNewPassword,
} from '@/lib/password-reset'

describe('password reset helpers', () => {
  it('uses one confirmation that does not reveal whether the email exists', () => {
    assert.match(PASSWORD_RESET_CONFIRMATION, /Wenn ein Konto zu dieser E-Mail gehört/)
  })

  it('builds the recovery redirect from the current origin', () => {
    assert.equal(
      passwordResetRedirect('https://portal.example.test/'),
      'https://portal.example.test/auth/callback?next=%2Fpasswort-neu',
    )
  })

  it('rejects open redirects and short passwords', () => {
    assert.equal(safeInternalPath('https://evil.test'), '/dashboard')
    assert.equal(safeInternalPath('/passwort-neu'), '/passwort-neu')
    assert.equal(isValidResetEmail('test-kunde@example.com'), true)
    assert.equal(validateNewPassword('kurz', 'kurz'), 'Das Passwort muss mindestens 8 Zeichen haben.')
    assert.equal(validateNewPassword('sicheres-passwort', 'anders'), 'Die Passwörter stimmen nicht überein.')
    assert.equal(validateNewPassword('sicheres-passwort', 'sicheres-passwort'), null)
  })
})
