import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { validateCustomerInviteContracts } from '@/lib/invite-contracts'
import { validateLogoUpload } from '@/lib/onboarding-logo'
import {
  applyOnboardingAction,
  canRestartTour,
  customerSeesTeamTourContent,
  customerTourSteps,
  initialStepForKind,
  missingOnboardingSchema,
  onboardingIsClosed,
  resolveFirstTask,
  shouldForceOnboarding,
  teamTourSteps,
  tourStepsForRoles,
  type OnboardingRecord,
} from '@/lib/onboarding'

function record(overrides: Partial<OnboardingRecord> = {}): OnboardingRecord {
  return {
    user_id: 'user-1',
    kind: 'customer',
    company_id: 'company-1',
    status: 'pending',
    step: 'profile',
    tour_index: 0,
    ...overrides,
  }
}

describe('onboarding flow', () => {
  it('does not force existing users without a saved onboarding row', () => {
    assert.equal(shouldForceOnboarding(null), false)
    assert.equal(onboardingIsClosed(null), true)
  })

  it('forces only pending or in-progress rows', () => {
    assert.equal(shouldForceOnboarding(record()), true)
    assert.equal(shouldForceOnboarding(record({ status: 'in_progress', step: 'tour' })), true)
    assert.equal(shouldForceOnboarding(record({ status: 'done', step: 'done' })), false)
    assert.equal(shouldForceOnboarding(record({ status: 'skipped', step: 'done' })), false)
  })

  it('starts team members on the tour and customers on the profile', () => {
    assert.equal(initialStepForKind('team'), 'tour')
    assert.equal(initialStepForKind('customer'), 'profile')
  })

  it('saves skip and finish so the tour does not return', () => {
    const skipped = applyOnboardingAction(record({ status: 'in_progress', step: 'tour' }), 'skip', 3)
    assert.equal(skipped.status, 'skipped')
    assert.equal(shouldForceOnboarding(skipped), false)

    let current = record({ status: 'in_progress', step: 'tour', tour_index: 0 })
    current = applyOnboardingAction(current, 'advance', 3)
    current = applyOnboardingAction(current, 'advance', 3)
    current = applyOnboardingAction(current, 'advance', 3)
    assert.equal(current.step, 'first_task')
    current = applyOnboardingAction(current, 'advance', 3)
    assert.equal(current.status, 'done')
    assert.equal(shouldForceOnboarding(current), false)
  })

  it('resumes a saved tour index', () => {
    const resumed = applyOnboardingAction(record({ status: 'pending', step: 'tour', tour_index: 1 }), 'resume', 3)
    assert.equal(resumed.status, 'in_progress')
    assert.equal(resumed.tour_index, 1)
  })

  it('restarts the tour from Mehr without reopening a finished profile', () => {
    const restarted = applyOnboardingAction(record({ status: 'done', step: 'done', tour_index: 3 }), 'restart', 3)
    assert.equal(restarted.status, 'in_progress')
    assert.equal(restarted.step, 'tour')
    assert.equal(restarted.tour_index, 0)
  })

  it('keeps staff and existing customers out unless they start the tour themselves', () => {
    assert.equal(canRestartTour([{ role: 'awg_team', project_id: null }]), true)
    assert.equal(canRestartTour([{ role: 'awg_admin', project_id: null }]), true)
    assert.equal(canRestartTour([{ role: 'buchhaltung', project_id: null }]), false)
    assert.equal(canRestartTour([{ role: 'ansprechperson', project_id: 'p1' }]), true)
  })
})

describe('role-appropriate tour steps', () => {
  it('shows new AWG Team members dashboard, content calendar and documents, not team management', () => {
    const steps = teamTourSteps({ staffRole: 'awg_team' })
    assert.deepEqual(
      steps.map((step) => step.id),
      ['uebersicht', 'kalender', 'dokumente', 'chat'],
    )
    assert.equal(steps.some((step) => step.href.startsWith('/admin/team')), false)
  })

  it('adds team management only for admins', () => {
    const steps = teamTourSteps({ staffRole: 'awg_admin' })
    assert.equal(steps.some((step) => step.href === '/admin/team'), true)
    assert.equal(steps.at(-1)?.id, 'chat')
  })

  it('does not start a team tour for buchhaltung', () => {
    assert.deepEqual(teamTourSteps({ staffRole: 'buchhaltung' }), [])
  })

  it('never gives customers team content', () => {
    const steps = customerTourSteps({
      role: 'geschaeftsfuehrer',
      projectId: 'proj-1',
      companyId: 'comp-1',
      serviceType: 'social_media',
      showContentKalender: true,
    })
    assert.equal(customerSeesTeamTourContent(steps), false)
    assert.equal(steps.some((step) => step.href.includes('/admin')), false)
    const resolved = tourStepsForRoles([{ role: 'ansprechperson', project_id: 'proj-1' }], {
      projectId: 'proj-1',
      companyId: 'comp-1',
      serviceType: 'webdesign',
      showContentKalender: false,
    })
    assert.equal(resolved?.kind, 'customer')
    assert.equal(customerSeesTeamTourContent(resolved?.steps ?? []), false)
  })

  it('omits the calendar when the customer role cannot open it', () => {
    const steps = customerTourSteps({
      role: 'buchhaltung_kunde',
      projectId: 'proj-1',
      companyId: 'comp-1',
      serviceType: 'social_media',
      showContentKalender: true,
    })
    assert.equal(steps.some((step) => step.id === 'kalender'), false)
    assert.equal(steps.some((step) => step.id === 'dokumente'), true)
    assert.equal(steps.some((step) => step.id === 'freigabe'), false)
    assert.equal(steps.some((step) => step.id === 'projekte'), false)
  })

  it('orders customer tour steps and skips areas the role cannot open', () => {
    const full = customerTourSteps({
      role: 'geschaeftsfuehrer',
      projectId: 'proj-1',
      companyId: 'comp-1',
      serviceType: 'social_media',
      showContentKalender: true,
    })
    assert.deepEqual(
      full.map((step) => step.id),
      ['uebersicht', 'kalender', 'freigabe', 'dokumente', 'projekte', 'mehr', 'chat'],
    )

    const noCalendar = customerTourSteps({
      role: 'buchhaltung_kunde',
      projectId: 'proj-1',
      companyId: 'comp-1',
      serviceType: 'social_media',
      showContentKalender: true,
    })
    assert.deepEqual(
      noCalendar.map((step) => step.id),
      ['uebersicht', 'dokumente', 'mehr', 'chat'],
    )
    assert.equal(full.find((step) => step.id === 'chat')?.body, 'Hier schreibst du uns direkt.')
  })
})

describe('first task and signature confirmation', () => {
  it('prefers a real document over a meeting', () => {
    const task = resolveFirstTask({
      role: 'geschaeftsfuehrer',
      projectId: 'proj-1',
      document: { id: 'doc-1', label: 'Angebot' },
      meeting: { id: 'meet-1', title: 'Kickoff' },
    })
    assert.equal(task.kind, 'document')
    assert.equal(task.href, '/projekt/dokumente?project=proj-1')
  })

  it('opens the meeting when no document exists and does not invent a confirm action', () => {
    const task = resolveFirstTask({
      role: 'ansprechperson',
      projectId: 'proj-1',
      document: null,
      meeting: { id: 'meet-1', title: 'Kickoff' },
    })
    assert.equal(task.kind, 'meeting')
    assert.match(task.body, /Bestätigung gibt es im Portal noch nicht/)
    assert.equal(task.actionLabel, 'Meeting ansehen')
  })

  it('shows an honest end state when neither document nor meeting exists', () => {
    const task = resolveFirstTask({
      role: 'ansprechperson',
      projectId: 'proj-1',
      document: null,
      meeting: null,
    })
    assert.equal(task.kind, 'none')
    assert.equal(task.href, null)
    assert.equal(task.actionLabel, null)
  })

  it('requires the contract confirmation on the server for customer invites', () => {
    assert.equal(
      validateCustomerInviteContracts({
        projectId: 'proj-1',
        contractsConfirmed: false,
        schemaReady: true,
      }).ok,
      false,
    )
    assert.equal(
      validateCustomerInviteContracts({
        projectId: 'proj-1',
        contractsConfirmed: true,
        schemaReady: true,
      }).ok,
      true,
    )
    assert.equal(
      validateCustomerInviteContracts({
        projectId: null,
        contractsConfirmed: false,
        schemaReady: true,
      }).ok,
      true,
    )
  })

  it('keeps invitations working when the confirmation columns are missing', () => {
    assert.equal(
      validateCustomerInviteContracts({
        projectId: 'proj-1',
        contractsConfirmed: false,
        schemaReady: false,
      }).ok,
      true,
    )
    assert.equal(missingOnboardingSchema({ code: '42P01', message: 'relation user_onboarding does not exist' }), true)
    assert.equal(missingOnboardingSchema({ code: 'PGRST205', message: 'Could not find the table user_onboarding' }), true)
  })
})

describe('logo validation', () => {
  it('accepts PNG bytes and rejects SVG and oversized files', () => {
    const png = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0])
    assert.equal(validateLogoUpload({ size: png.length, declaredType: 'image/png', bytes: png }).ok, true)

    const svg = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"></svg>')
    assert.equal(validateLogoUpload({ size: svg.length, declaredType: 'image/svg+xml', bytes: svg }).ok, false)

    const big = new Uint8Array(2 * 1024 * 1024 + 1)
    big.set(png)
    assert.equal(validateLogoUpload({ size: big.length, declaredType: 'image/png', bytes: big }).ok, false)
  })
})
