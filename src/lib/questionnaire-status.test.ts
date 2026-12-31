import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  customerCanEditQuestionnaire,
  customerCanUnlockQuestionnaire,
  customerQuestionnairePlacement,
  questionnaireIsSubmitted,
  questionnaireMoreLabel,
  staffCanUnlockQuestionnaire,
} from '@/lib/questionnaire-status'
import { getCustomerTabs } from '@/lib/navigation'
import { desktopLinksForPortal, moreLinksForPortal, tabsForPortal } from '@/lib/portal-shell-resolve'

describe('questionnaire status visibility', () => {
  it('keeps the questionnaire in the main menu while it is still open', () => {
    assert.equal(customerQuestionnairePlacement({ submitted: false, hasCapability: true }), 'tab')
    assert.deepEqual(
      getCustomerTabs({ showContentKalender: true, projectId: 'proj-1', companyId: 'comp-1' }).map((tab) => tab.label),
      ['Übersicht', 'Projekte', 'Content', 'Fragebogen', 'Mehr'],
    )
    assert.equal(
      moreLinksForPortal('customer', null, { questionnaireSubmitted: false, projectId: 'proj-1' }).some(
        (link) => link.label === questionnaireMoreLabel(),
      ),
      false,
    )
  })

  it('moves a submitted questionnaire out of the main menu and onto Mehr as read-only', () => {
    assert.equal(customerQuestionnairePlacement({ submitted: true, hasCapability: true }), 'more-readonly')
    assert.deepEqual(
      tabsForPortal({
        kind: 'customer',
        showContentKalender: true,
        projectId: 'proj-1',
        companyId: 'comp-1',
        questionnaireSubmitted: true,
      }).map((tab) => tab.label),
      ['Übersicht', 'Projekte', 'Content', 'Mehr'],
    )
    assert.equal(
      moreLinksForPortal('customer', null, {
        questionnaireSubmitted: true,
        projectId: 'proj-1',
        customerRole: 'inhaber',
      }).some((link) => link.label === 'Fragebogen (ausgefüllt)' && link.href === '/fragebogen?project=proj-1'),
      true,
    )
    assert.equal(
      desktopLinksForPortal({
        kind: 'customer',
        showContentKalender: false,
        projectId: 'proj-1',
        questionnaireSubmitted: true,
      }).some((link) => link.label === 'Fragebogen (ausgefüllt)'),
      true,
    )
    assert.equal(
      desktopLinksForPortal({
        kind: 'customer',
        showContentKalender: false,
        projectId: 'proj-1',
        questionnaireSubmitted: true,
      }).some((link) => link.label === 'Fragebogen'),
      false,
    )
    assert.equal(
      desktopLinksForPortal({
        kind: 'customer',
        showContentKalender: false,
        projectId: 'proj-1',
        questionnaireSubmitted: true,
      }).some((link) => link.href === '/chat' || link.label === 'Chat'),
      false,
    )
    assert.equal(
      moreLinksForPortal('customer', null, {
        questionnaireSubmitted: true,
        projectId: 'proj-1',
        customerRole: 'inhaber',
      }).some((link) => link.href === '/chat' || link.label === 'Chat'),
      false,
    )
  })

  it('hides the questionnaire for roles without access', () => {
    assert.equal(customerQuestionnairePlacement({ submitted: false, hasCapability: false }), 'hidden')
    assert.equal(
      moreLinksForPortal('customer', null, {
        questionnaireSubmitted: true,
        projectId: 'proj-1',
        customerRole: 'buchhaltung_kunde',
      }).some((link) => link.label === 'Fragebogen (ausgefüllt)'),
      false,
    )
  })
})

describe('questionnaire lock and unlock', () => {
  it('blocks the customer from editing after submit', () => {
    assert.equal(questionnaireIsSubmitted('2026-12-31T12:00:00.000Z'), true)
    assert.equal(customerCanEditQuestionnaire(true), false)
    assert.equal(customerCanEditQuestionnaire(false), true)
    assert.equal(questionnaireIsSubmitted(null), false)
  })

  it('lets only AWG staff unlock a submitted questionnaire', () => {
    assert.equal(staffCanUnlockQuestionnaire('awg_admin'), true)
    assert.equal(staffCanUnlockQuestionnaire('awg_team'), true)
    assert.equal(staffCanUnlockQuestionnaire('buchhaltung'), false)
    assert.equal(staffCanUnlockQuestionnaire('inhaber'), false)
    assert.equal(staffCanUnlockQuestionnaire(null), false)
    assert.equal(customerCanUnlockQuestionnaire(), false)
  })
})
