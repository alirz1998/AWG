import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  adminPathCapability,
  allowedDocumentTypes,
  canViewDocumentType,
  filterDocumentsByRole,
  primaryCustomerRole,
  primaryStaffRole,
  roleHasCapability,
  rolesHaveCapability,
  validateStaffRoleChange,
} from '@/lib/permissions'

describe('permissions matrix', () => {
  it('gives AWG Admin every capability', () => {
    assert.equal(roleHasCapability('awg_admin', 'team.manage'), true)
    assert.equal(roleHasCapability('awg_admin', 'accounting'), true)
    assert.equal(roleHasCapability('awg_admin', 'customers.delete'), true)
    assert.equal(roleHasCapability('awg_admin', 'brandKit.write'), true)
  })

  it('keeps AWG Team on project work without accounting, team admin, or customer deletes', () => {
    assert.equal(roleHasCapability('awg_team', 'projects'), true)
    assert.equal(roleHasCapability('awg_team', 'brandKit.write'), true)
    assert.equal(roleHasCapability('awg_team', 'accounting'), false)
    assert.equal(roleHasCapability('awg_team', 'team.manage'), false)
    assert.equal(roleHasCapability('awg_team', 'customers.delete'), false)
  })

  it('limits AWG Buchhaltung to accounting', () => {
    assert.equal(roleHasCapability('buchhaltung', 'accounting'), true)
    assert.equal(roleHasCapability('buchhaltung', 'leads'), false)
    assert.equal(roleHasCapability('buchhaltung', 'credentials'), false)
    assert.equal(roleHasCapability('buchhaltung', 'contentCalendar'), false)
    assert.equal(roleHasCapability('buchhaltung', 'team.manage'), false)
  })

  it('scopes customer roles to company work', () => {
    assert.equal(roleHasCapability('geschaeftsfuehrer', 'credentials'), true)
    assert.equal(roleHasCapability('inhaber', 'documents.commercial'), true)
    assert.equal(roleHasCapability('marketingabteilung', 'brandKit.read'), true)
    assert.equal(roleHasCapability('marketingabteilung', 'credentials'), false)
    assert.equal(roleHasCapability('marketingabteilung', 'documents.commercial'), false)
    assert.equal(roleHasCapability('ansprechperson', 'meetings'), true)
    assert.equal(roleHasCapability('ansprechperson', 'credentials'), false)
    assert.equal(roleHasCapability('buchhaltung_kunde', 'documents.commercial'), true)
    assert.equal(roleHasCapability('buchhaltung_kunde', 'brandKit.read'), false)
    assert.equal(roleHasCapability('buchhaltung_kunde', 'contentCalendar'), false)
    assert.equal(roleHasCapability('buchhaltung_kunde', 'credentials'), false)
  })

  it('filters document types per customer role', () => {
    assert.equal(allowedDocumentTypes('buchhaltung_kunde').includes('rechnung'), true)
    assert.equal(canViewDocumentType('buchhaltung_kunde', 'vertrag'), false)
    assert.equal(canViewDocumentType('marketingabteilung', 'rechnung'), false)
    assert.equal(canViewDocumentType('marketingabteilung', 'dokument'), true)
    assert.equal(canViewDocumentType('ansprechperson', 'vertrag'), false)
    assert.deepEqual(
      filterDocumentsByRole(
        [
          { doc_type: 'rechnung' },
          { doc_type: 'dokument' },
          { doc_type: 'vertrag' },
        ],
        'buchhaltung_kunde',
      ).map((doc) => doc.doc_type),
      ['rechnung'],
    )
  })

  it('resolves the strongest staff and customer role', () => {
    assert.equal(
      primaryStaffRole([
        { role: 'awg_team', project_id: null },
        { role: 'awg_admin', project_id: null },
      ]),
      'awg_admin',
    )
    assert.equal(primaryStaffRole([{ role: 'buchhaltung', project_id: null }]), 'buchhaltung')
    assert.equal(
      primaryCustomerRole([
        { role: 'ansprechperson', project_id: 'p1' },
        { role: 'geschaeftsfuehrer', project_id: 'p1' },
      ]),
      'geschaeftsfuehrer',
    )
    assert.equal(rolesHaveCapability([{ role: 'awg_team', project_id: null }], 'accounting'), false)
  })

  it('blocks last-admin and self-demotion', () => {
    assert.equal(
      validateStaffRoleChange({
        actorUserId: 'a',
        actorRole: 'awg_team',
        targetUserId: 'b',
        currentRole: 'awg_team',
        nextRole: 'buchhaltung',
        adminCount: 2,
      }).ok,
      false,
    )
    assert.equal(
      validateStaffRoleChange({
        actorUserId: 'a',
        actorRole: 'awg_admin',
        targetUserId: 'a',
        currentRole: 'awg_admin',
        nextRole: 'awg_team',
        adminCount: 2,
      }).ok,
      false,
    )
    assert.equal(
      validateStaffRoleChange({
        actorUserId: 'a',
        actorRole: 'awg_admin',
        targetUserId: 'b',
        currentRole: 'awg_admin',
        nextRole: 'awg_team',
        adminCount: 1,
      }).ok,
      false,
    )
    assert.equal(
      validateStaffRoleChange({
        actorUserId: 'a',
        actorRole: 'awg_admin',
        targetUserId: 'b',
        currentRole: 'awg_team',
        nextRole: 'buchhaltung',
        adminCount: 1,
      }).ok,
      true,
    )
  })

  it('maps admin paths to capabilities', () => {
    assert.equal(adminPathCapability('/admin/buchhaltung'), 'accounting')
    assert.equal(adminPathCapability('/admin/team'), 'team.manage')
    assert.equal(adminPathCapability('/admin/kunden/abc/brand-kit'), 'customers.read')
    assert.equal(adminPathCapability('/dashboard'), null)
  })
})
