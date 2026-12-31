import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  canSeeConversation,
  chatNotificationCopy,
  chatNotifyRecipientIds,
  conversationPairKey,
  customerMayStartChatWith,
  customerStaffChoices,
  findExistingConversationId,
  parseChatBody,
  sortConversationsUnreadFirst,
  staffMayStartCustomerChat,
  staffMayStartInternalChat,
  unreadChatCount,
  unreadCustomerConversationsByCompany,
  canDeleteOwnNote,
  canHideConversation,
  conversationVisibleInInbox,
  messagesAfterHide,
} from '@/lib/customer-chat'

const CUSTOMER_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const CUSTOMER_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
const STAFF_1 = '11111111-1111-4111-8111-111111111111'
const STAFF_2 = '22222222-2222-4222-8222-222222222222'
const ADMIN_1 = '33333333-3333-4333-8333-333333333333'
const COMPANY_A = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'
const COMPANY_B = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd'

describe('chat access', () => {
  it('lässt nur Teilnehmer eine Unterhaltung sehen', () => {
    assert.equal(canSeeConversation(CUSTOMER_A, [CUSTOMER_A, STAFF_1]), true)
    assert.equal(canSeeConversation(CUSTOMER_B, [CUSTOMER_A, STAFF_1]), false)
    assert.equal(canSeeConversation(STAFF_2, [STAFF_1, ADMIN_1]), false)
    assert.equal(canSeeConversation(STAFF_1, [STAFF_1]), true)
    assert.equal(canSeeConversation(STAFF_2, [STAFF_1]), false)
  })

  it('öffnet dieselbe 1:1-Unterhaltung statt einer doppelten', () => {
    const key = conversationPairKey({
      kind: 'customer',
      companyId: COMPANY_A,
      userA: STAFF_1,
      userB: CUSTOMER_A,
    })
    const same = conversationPairKey({
      kind: 'customer',
      companyId: COMPANY_A,
      userA: CUSTOMER_A,
      userB: STAFF_1,
    })
    const otherCompany = conversationPairKey({
      kind: 'customer',
      companyId: COMPANY_B,
      userA: CUSTOMER_A,
      userB: STAFF_1,
    })
    assert.equal(key, same)
    assert.notEqual(key, otherCompany)
    assert.equal(
      findExistingConversationId(
        [
          { id: 'conv-1', pair_key: key },
          { id: 'conv-2', pair_key: otherCompany },
        ],
        same,
      ),
      'conv-1',
    )
    assert.equal(findExistingConversationId([{ id: 'conv-1', pair_key: key }], 'note:' + STAFF_1), null)
  })

  it('hält interne Paare und Notizen getrennt', () => {
    assert.equal(
      conversationPairKey({ kind: 'internal', companyId: null, userA: STAFF_2, userB: STAFF_1 }),
      conversationPairKey({ kind: 'internal', companyId: null, userA: STAFF_1, userB: STAFF_2 }),
    )
    assert.equal(conversationPairKey({ kind: 'note', companyId: null, userA: STAFF_1, userB: STAFF_1 }), `note:${STAFF_1}`)
    assert.equal(staffMayStartInternalChat({
      actorId: STAFF_1,
      actorIsInternalStaff: true,
      targetId: STAFF_2,
      targetIsInternalStaff: true,
    }), true)
    assert.equal(staffMayStartInternalChat({
      actorId: STAFF_1,
      actorIsInternalStaff: true,
      targetId: STAFF_1,
      targetIsInternalStaff: true,
    }), false)
    assert.equal(staffMayStartCustomerChat({
      actorIsInternalStaff: true,
      targetIsCompanyCustomer: true,
    }), true)
    assert.equal(staffMayStartCustomerChat({
      actorIsInternalStaff: true,
      targetIsCompanyCustomer: false,
    }), false)
  })
})

describe('chat unread and recipients', () => {
  it('zählt nur fremde Nachrichten nach dem letzten Lesen', () => {
    const messages = [
      { senderId: CUSTOMER_A, createdAt: '2026-12-31T10:00:00.000Z' },
      { senderId: STAFF_1, createdAt: '2026-12-31T10:05:00.000Z' },
      { senderId: CUSTOMER_A, createdAt: '2026-12-31T10:10:00.000Z' },
    ]
    assert.equal(unreadChatCount(messages, null, STAFF_1), 2)
    assert.equal(unreadChatCount(messages, '2026-12-31T10:05:00.000Z', STAFF_1), 1)
    assert.equal(unreadChatCount(messages, '2026-12-31T10:10:00.000Z', STAFF_1), 0)
    assert.equal(unreadChatCount(messages, '2026-12-31T10:00:00.000Z', CUSTOMER_A), 1)
  })

  it('legt ungelesene Unterhaltungen nach oben und summiert Kunden-Badges', () => {
    const sorted = sortConversationsUnreadFirst([
      { id: 'old', unreadCount: 0, lastMessageAt: '2026-12-31T12:00:00.000Z' },
      { id: 'unread', unreadCount: 2, lastMessageAt: '2026-12-31T09:00:00.000Z' },
      { id: 'newer', unreadCount: 0, lastMessageAt: '2026-12-31T13:00:00.000Z' },
    ])
    assert.deepEqual(sorted.map((row) => row.id), ['unread', 'newer', 'old'])
    assert.deepEqual(
      unreadCustomerConversationsByCompany([
        { kind: 'customer', companyId: COMPANY_A, unreadCount: 2 },
        { kind: 'customer', companyId: COMPANY_A, unreadCount: 1 },
        { kind: 'internal', companyId: null, unreadCount: 4 },
        { kind: 'customer', companyId: COMPANY_B, unreadCount: 0 },
      ]),
      { [COMPANY_A]: 3 },
    )
  })

  it('wählt für Kunden Zuständige oder sonst alle Admins', () => {
    assert.deepEqual(
      customerStaffChoices({
        assigneeIds: [STAFF_1, STAFF_2],
        staffIds: [STAFF_1, STAFF_2, ADMIN_1],
        adminIds: [ADMIN_1],
      }),
      { ids: [STAFF_1, STAFF_2], fallbackAdmins: false },
    )
    assert.deepEqual(
      customerStaffChoices({
        assigneeIds: [],
        staffIds: [STAFF_1, ADMIN_1],
        adminIds: [ADMIN_1],
      }),
      { ids: [ADMIN_1], fallbackAdmins: true },
    )
    assert.equal(
      customerMayStartChatWith({
        staffUserId: STAFF_1,
        assigneeIds: [STAFF_1],
        staffIds: [STAFF_1, ADMIN_1],
        adminIds: [ADMIN_1],
      }),
      true,
    )
    assert.equal(
      customerMayStartChatWith({
        staffUserId: ADMIN_1,
        assigneeIds: [STAFF_1],
        staffIds: [STAFF_1, ADMIN_1],
        adminIds: [ADMIN_1],
      }),
      false,
    )
    assert.equal(
      customerMayStartChatWith({
        staffUserId: ADMIN_1,
        assigneeIds: [],
        staffIds: [STAFF_1, ADMIN_1],
        adminIds: [ADMIN_1],
      }),
      true,
    )
  })

  it('benachrichtigt nur die Gegenperson und lässt den Nachrichtentext weg', () => {
    assert.deepEqual(
      chatNotifyRecipientIds({
        kind: 'customer',
        senderId: CUSTOMER_A,
        participantIds: [CUSTOMER_A, STAFF_1],
      }),
      [STAFF_1],
    )
    assert.deepEqual(
      chatNotifyRecipientIds({
        kind: 'note',
        senderId: STAFF_1,
        participantIds: [STAFF_1],
      }),
      [],
    )
    const copy = chatNotificationCopy({
      senderName: 'Lena Hofer',
      conversationId: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
    })
    assert.equal(copy.title, 'Neue Nachricht von Lena Hofer')
    assert.equal(copy.body.includes('Bitte das Logo'), false)
    assert.equal(copy.body, 'Öffne den Chat in der AWG-App.')
    assert.equal(copy.href, '/chat/eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee')
    assert.equal(parseChatBody('  Hallo  ').ok, true)
    assert.equal(parseChatBody('').ok, false)
    assert.equal(parseChatBody('x'.repeat(2001)).ok, false)
  })
})

describe('chat hide and delete', () => {
  it('blendet ein Gespräch nur für die eigene Liste aus', () => {
    assert.equal(
      canHideConversation({ userId: CUSTOMER_A, participantIds: [CUSTOMER_A, STAFF_1], kind: 'customer' }),
      true,
    )
    assert.equal(
      canHideConversation({ userId: CUSTOMER_B, participantIds: [CUSTOMER_A, STAFF_1], kind: 'customer' }),
      false,
    )
    assert.equal(
      canHideConversation({ userId: STAFF_1, participantIds: [STAFF_1], kind: 'note' }),
      false,
    )
    assert.equal(conversationVisibleInInbox({ hiddenAt: null, lastMessageAt: '2026-12-31T10:00:00.000Z' }), true)
    assert.equal(
      conversationVisibleInInbox({
        hiddenAt: '2026-12-31T11:00:00.000Z',
        lastMessageAt: '2026-12-31T10:00:00.000Z',
      }),
      false,
    )
  })

  it('lässt ein ausgeblendetes Gespräch bei neuer Nachricht wieder auftauchen und zeigt nur neue Texte', () => {
    assert.equal(
      conversationVisibleInInbox({
        hiddenAt: '2026-12-31T11:00:00.000Z',
        lastMessageAt: '2026-12-31T11:05:00.000Z',
      }),
      true,
    )
    assert.deepEqual(
      messagesAfterHide(
        [
          { id: 'old', createdAt: '2026-12-31T10:00:00.000Z' },
          { id: 'new', createdAt: '2026-12-31T11:05:00.000Z' },
        ],
        '2026-12-31T11:00:00.000Z',
      ).map((row) => row.id),
      ['new'],
    )
  })

  it('löscht eine Notiz nur für den Ersteller und zählt ausgeblendete Gespräche nicht im Badge', () => {
    assert.equal(canDeleteOwnNote({ userId: STAFF_1, participantIds: [STAFF_1], kind: 'note' }), true)
    assert.equal(canDeleteOwnNote({ userId: STAFF_2, participantIds: [STAFF_1], kind: 'note' }), false)
    assert.equal(canDeleteOwnNote({ userId: STAFF_1, participantIds: [STAFF_1, ADMIN_1], kind: 'internal' }), false)

    const messages = [
      { senderId: CUSTOMER_A, createdAt: '2026-12-31T10:00:00.000Z' },
      { senderId: CUSTOMER_A, createdAt: '2026-12-31T12:00:00.000Z' },
    ]
    assert.equal(unreadChatCount(messages, null, STAFF_1, '2026-12-31T11:00:00.000Z'), 1)
    assert.deepEqual(
      unreadCustomerConversationsByCompany([
        { kind: 'customer', companyId: COMPANY_A, unreadCount: 0 },
        { kind: 'customer', companyId: COMPANY_A, unreadCount: 1 },
      ]),
      { [COMPANY_A]: 1 },
    )
  })
})
