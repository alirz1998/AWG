import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  canAccessContentKalender,
  hasActiveSocialMediaProject,
  hasLinkedMetricoolBrand,
} from '@/lib/content-kalender-access'
import {
  STAFF_MORE_LINKS,
  STAFF_NAV_ITEMS,
  getClientNavItems,
  getCustomerTabs,
  getStaffTabs,
} from '@/lib/navigation'

describe('content kalender access', () => {
  it('lets staff admins and the demo preview through', () => {
    assert.equal(
      canAccessContentKalender({
        staffAdmin: true,
        demoPreview: false,
        projects: [],
        metricoolBlogIds: [],
      }),
      true,
    )
    assert.equal(
      canAccessContentKalender({
        staffAdmin: false,
        demoPreview: true,
        projects: [{ service_type: 'webdesign', status: 'aktiv' }],
        metricoolBlogIds: [],
      }),
      true,
    )
  })

  it('unlocks customers with an active social media project or a linked brand', () => {
    assert.equal(hasActiveSocialMediaProject([{ service_type: 'social_media', status: 'aktiv' }]), true)
    assert.equal(hasLinkedMetricoolBrand('4012170'), true)
    assert.equal(
      canAccessContentKalender({
        staffAdmin: false,
        demoPreview: false,
        projects: [{ service_type: 'webdesign', status: 'aktiv' }],
        metricoolBlogIds: ['4012170'],
      }),
      true,
    )
    assert.equal(
      canAccessContentKalender({
        staffAdmin: false,
        demoPreview: false,
        projects: [
          { service_type: 'webdesign', status: 'aktiv' },
          { service_type: 'social_media', status: 'onboarding' },
        ],
        metricoolBlogIds: [null],
      }),
      true,
    )
  })

  it('hides the calendar for website-only clients and finished social retainers without a brand', () => {
    assert.equal(
      canAccessContentKalender({
        staffAdmin: false,
        demoPreview: false,
        projects: [{ service_type: 'webdesign', status: 'aktiv' }],
        metricoolBlogIds: [null],
      }),
      false,
    )
    assert.equal(
      canAccessContentKalender({
        staffAdmin: false,
        demoPreview: false,
        projects: [{ service_type: 'social_media', status: 'abgeschlossen' }],
        metricoolBlogIds: ['  '],
      }),
      false,
    )
  })
})

describe('navigation cleanup', () => {
  it('removes the redundant Fragebogen-Vorschau admin entry', () => {
    assert.equal(
      STAFF_NAV_ITEMS.some((item) => item.label === 'Fragebogen-Vorschau' || item.href === '/fragebogen'),
      false,
    )
  })

  it('omits Content-Kalender from customer navigation when access is denied', () => {
    const hidden = getClientNavItems('proj-1', 'webdesign', 'comp-1', false)
    const shown = getClientNavItems('proj-1', 'social_media', 'comp-1', true)
    assert.equal(hidden.some((item) => item.href.startsWith('/content-kalender')), false)
    assert.equal(shown.some((item) => item.href.startsWith('/content-kalender')), true)
  })

  it('keeps admin tabs short and without nested groups', () => {
    const tabs = getStaffTabs(true)
    assert.deepEqual(
      tabs.map((tab) => tab.label),
      ['Übersicht', 'Kunden', 'Projekte', 'Content', 'Mehr'],
    )
    assert.equal(
      STAFF_NAV_ITEMS.some((item) => item.group),
      false,
    )
    assert.deepEqual(
      STAFF_MORE_LINKS.map((item) => item.label),
      ['Chat', 'Kalender', 'Team', 'Buchhaltung', 'Tour starten'],
    )
  })

  it('hides the customer Content tab when the calendar is unavailable', () => {
    const hidden = getCustomerTabs({ showContentKalender: false, projectId: 'proj-1', companyId: 'comp-1' })
    const shown = getCustomerTabs({ showContentKalender: true, projectId: 'proj-1', companyId: 'comp-1' })
    assert.equal(hidden.some((tab) => tab.id === 'content'), false)
    assert.equal(shown.some((tab) => tab.id === 'content'), true)
  })
})
