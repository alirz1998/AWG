import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  buildSetupChecklist,
  customerCanInviteTeamMembers,
  profileIsComplete,
} from '@/lib/setup-checklist'

describe('setup checklist', () => {
  it('counts required items and keeps the logo optional', () => {
    const checklist = buildSetupChecklist({
      profileDone: true,
      logoDone: false,
      canInviteTeam: false,
      hasDocument: true,
      hasMeeting: true,
      documentViewed: false,
      meetingViewed: false,
      projectId: 'proj-1',
    })
    assert.equal(checklist.progressLabel, '1 von 2 erledigt')
    assert.equal(checklist.complete, false)
    assert.equal(checklist.items.some((item) => item.id === 'logo' && item.optional), true)
    assert.equal(checklist.items.some((item) => item.label.includes('Team')), false)
  })

  it('uses the meeting when no document exists', () => {
    const checklist = buildSetupChecklist({
      profileDone: true,
      logoDone: true,
      canInviteTeam: false,
      hasDocument: false,
      hasMeeting: true,
      documentViewed: false,
      meetingViewed: true,
      projectId: 'proj-1',
    })
    assert.equal(checklist.items.some((item) => item.id === 'meeting'), true)
    assert.equal(checklist.complete, true)
  })

  it('does not invent customer invite rights', () => {
    assert.equal(customerCanInviteTeamMembers(), false)
  })

  it('treats a saved profile as complete', () => {
    assert.equal(
      profileIsComplete({
        firstName: 'Lena',
        lastName: 'Hofer',
        companyName: 'Testfirma',
        contactFirstName: 'Lena',
        contactLastName: 'Hofer',
        profileCompletedAt: null,
      }),
      true,
    )
  })
})
