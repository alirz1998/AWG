import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  desktopLinksForPortal,
  resolvePortalKind,
  rolesIndicateBuchhaltung,
  rolesIndicateStaff,
  shellShowsAdminSwitcher,
  tabsForPortal,
} from '@/lib/portal-shell-resolve'

describe('portal shell role resolution', () => {
  it('treats awg_admin and awg_team as staff even without a project', () => {
    assert.equal(rolesIndicateStaff([{ role: 'awg_admin', project_id: null }]), true)
    assert.equal(rolesIndicateStaff([{ role: 'awg_team', project_id: null }]), true)
    assert.equal(rolesIndicateStaff([{ role: 'ansprechperson', project_id: 'proj-1' }]), false)
  })

  it('keeps a signed-in admin on the staff shell and switcher', () => {
    const kind = resolvePortalKind({
      authenticated: true,
      staff: true,
      viewAsActive: false,
      buchhaltung: false,
    })
    assert.equal(kind, 'staff')
    assert.equal(shellShowsAdminSwitcher({ staff: true, kind }), true)
    assert.deepEqual(
      tabsForPortal({ kind, showContentKalender: true }).map((tab) => tab.label),
      ['Übersicht', 'Kunden', 'Projekte', 'Content', 'Mehr'],
    )
    assert.equal(
      desktopLinksForPortal({ kind, showContentKalender: true }).some((link) => link.href === '/admin/kunden'),
      true,
    )
  })

  it('switches staff into customer navigation while Kunden-Ansicht is active', () => {
    const kind = resolvePortalKind({
      authenticated: true,
      staff: true,
      viewAsActive: true,
      buchhaltung: false,
    })
    assert.equal(kind, 'customer')
    assert.equal(shellShowsAdminSwitcher({ staff: true, kind }), true)
    assert.deepEqual(
      tabsForPortal({
        kind,
        showContentKalender: false,
        projectId: 'proj-1',
        companyId: 'comp-1',
      }).map((tab) => tab.label),
      ['Übersicht', 'Projekte', 'Fragebogen', 'Mehr'],
    )
    assert.deepEqual(
      tabsForPortal({
        kind,
        showContentKalender: true,
        projectId: 'proj-1',
        companyId: 'comp-1',
      }).map((tab) => tab.label),
      ['Übersicht', 'Projekte', 'Content', 'Fragebogen', 'Mehr'],
    )
  })

  it('keeps a customer on customer tabs and hides the admin switcher', () => {
    const kind = resolvePortalKind({
      authenticated: true,
      staff: false,
      viewAsActive: false,
      buchhaltung: false,
    })
    assert.equal(kind, 'customer')
    assert.equal(shellShowsAdminSwitcher({ staff: false, kind }), false)
    assert.equal(rolesIndicateBuchhaltung([{ role: 'buchhaltung', project_id: null }]), true)
  })
})
