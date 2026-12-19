import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  INVITE_MESSAGES,
  emailsMatch,
  invitationIsOpen,
  inviteUserMetadata,
  parseInviteRegistrationInput,
  validateInvitationForRegistration,
  type InvitationRecord,
} from '@/lib/invitation-registration'

const TOKEN = '11111111-1111-4111-8111-111111111111'

function invite(overrides: Partial<InvitationRecord> = {}): InvitationRecord {
  return {
    id: 'invite-1',
    email: 'Kunde@Example.com',
    role: 'ansprechperson',
    status: 'offen',
    expires_at: '2099-01-01T00:00:00.000Z',
    company_id: 'company-1',
    project_id: 'project-1',
    ...overrides,
  }
}

describe('invitation registration validation', () => {
  it('matches invited emails case-insensitively after trimming', () => {
    assert.equal(emailsMatch('  Kunde@Example.com ', 'kunde@example.com'), true)
    assert.equal(emailsMatch('andere@example.com', 'kunde@example.com'), false)
  })

  it('accepts a complete registration payload', () => {
    const parsed = parseInviteRegistrationInput({
      token: TOKEN,
      email: '  kunde@example.com ',
      password: 'sicheres-passwort',
      firstName: ' Lena ',
      lastName: 'Hofer',
    })
    assert.equal(parsed.ok, true)
    if (parsed.ok) {
      assert.equal(parsed.data.email, 'kunde@example.com')
      assert.equal(parsed.data.firstName, 'Lena')
    }
  })

  it('rejects short passwords, missing names and invalid tokens', () => {
    assert.equal(
      parseInviteRegistrationInput({
        token: TOKEN,
        email: 'kunde@example.com',
        password: 'kurz',
        firstName: 'Lena',
        lastName: 'Hofer',
      }).ok,
      false,
    )
    assert.equal(
      parseInviteRegistrationInput({
        token: TOKEN,
        email: 'kunde@example.com',
        password: 'sicheres-passwort',
        firstName: '',
        lastName: 'Hofer',
      }).ok,
      false,
    )
    assert.equal(
      parseInviteRegistrationInput({
        token: 'not-a-token',
        email: 'kunde@example.com',
        password: 'sicheres-passwort',
        firstName: 'Lena',
        lastName: 'Hofer',
      }).ok,
      false,
    )
  })

  it('requires an unused, unexpired invitation and the invited email', () => {
    const valid = validateInvitationForRegistration(invite(), ' kunde@example.com ')
    assert.equal(valid.ok, true)

    const mismatch = validateInvitationForRegistration(invite(), 'andere@example.com')
    assert.equal(mismatch.ok, false)
    if (!mismatch.ok) {
      assert.equal(mismatch.error, INVITE_MESSAGES.invalid)
      assert.equal(mismatch.error.includes('bereits ein Konto'), false)
    }

    const expired = validateInvitationForRegistration(
      invite({ expires_at: '2020-01-01T00:00:00.000Z' }),
      'kunde@example.com',
    )
    assert.equal(expired.ok, false)
    if (!expired.ok) assert.equal(expired.error, INVITE_MESSAGES.expired)

    const accepted = validateInvitationForRegistration(invite({ status: 'angenommen' }), 'kunde@example.com')
    assert.equal(accepted.ok, false)
    if (!accepted.ok) assert.equal(accepted.error, INVITE_MESSAGES.accepted)

    const missing = validateInvitationForRegistration(null, 'kunde@example.com')
    assert.equal(missing.ok, false)
    if (!missing.ok) assert.equal(missing.error, INVITE_MESSAGES.invalid)
  })

  it('treats only open invitations as usable and stores both name metadata shapes', () => {
    assert.equal(invitationIsOpen(invite()), true)
    assert.equal(invitationIsOpen(invite({ status: 'angenommen' })), false)
    assert.deepEqual(inviteUserMetadata('Lena', 'Hofer'), {
      vorname: 'Lena',
      nachname: 'Hofer',
      first_name: 'Lena',
      last_name: 'Hofer',
    })
  })
})
