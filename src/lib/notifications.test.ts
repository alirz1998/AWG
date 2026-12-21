import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  collectPublishedNotices,
  cronBearerAuthorized,
  formatNotificationTime,
  isRecentlyPublishedPost,
  publishedNoticeTitle,
  publishedPostNotice,
  safeNotificationHref,
  staffRecipientIds,
} from '@/lib/notifications'
import type { MetricoolPost } from '@/lib/metricool-model'
import { isExpiredPushStatus, sendWebPushToSubscriptions, vapidConfig } from '@/lib/web-push'

const NOW = new Date('2026-12-21T12:00:00.000Z')
const BRAND = {
  companyId: '11111111-1111-4111-8111-111111111111',
  companyName: 'Muster GmbH',
  blogId: '4012170',
}

function makePost(patch: Partial<MetricoolPost> & Pick<MetricoolPost, 'id'>): MetricoolPost {
  return {
    uuid: patch.id,
    dateTime: '2026-12-21T10:00:00.000Z',
    timezone: 'Europe/Vienna',
    text: 'Hallo',
    providers: [{ network: 'instagram', postType: 'Beitrag' }],
    networks: ['instagram'],
    media: [],
    draft: false,
    status: 'Veröffentlicht',
    tags: [],
    autoPublish: true,
    isAiGenerated: null,
    publicationBlocked: false,
    ...patch,
  }
}

describe('notification helpers', () => {
  it('nimmt nur AWG Admin und AWG Team als Empfänger', () => {
    assert.deepEqual(
      staffRecipientIds([
        { user_id: 'admin-1', role: 'awg_admin' },
        { user_id: 'team-1', role: 'awg_team' },
        { user_id: 'books-1', role: 'buchhaltung' },
        { user_id: 'client-1', role: 'geschaeftsfuehrer' },
        { user_id: 'admin-1', role: 'awg_admin' },
      ]),
      ['admin-1', 'team-1'],
    )
  })

  it('unterscheidet Reel, Story und Beitrag im Titel', () => {
    assert.equal(
      publishedNoticeTitle(makePost({ id: 'reel', providers: [{ network: 'instagram', postType: 'Reel' }] })),
      'Reel veröffentlicht',
    )
    assert.equal(
      publishedNoticeTitle(makePost({ id: 'story', providers: [{ network: 'instagram', postType: 'Story' }] })),
      'Story veröffentlicht',
    )
    assert.equal(publishedNoticeTitle(makePost({ id: 'post' })), 'Beitrag veröffentlicht')
  })

  it('meldet nur kürzlich veröffentlichte Beiträge und keine Entwürfe oder Fehler', () => {
    const live = makePost({ id: 'live' })
    const old = makePost({ id: 'old', dateTime: '2026-12-19T10:00:00.000Z' })
    const draft = makePost({ id: 'draft', draft: true, status: 'Entwurf' })
    const review = makePost({ id: 'review', status: 'Zur Freigabe' })
    const failed = makePost({ id: 'failed', status: 'Geplant', publicationBlocked: true })
    const scheduledPast = makePost({ id: 'clock', status: 'Geplant', dateTime: '2026-12-21T11:00:00.000Z' })

    assert.equal(isRecentlyPublishedPost(live, NOW), true)
    assert.equal(isRecentlyPublishedPost(scheduledPast, NOW), true)
    assert.equal(isRecentlyPublishedPost(old, NOW), false)
    assert.equal(isRecentlyPublishedPost(draft, NOW), false)
    assert.equal(isRecentlyPublishedPost(review, NOW), false)
    assert.equal(isRecentlyPublishedPost(failed, NOW), false)
  })

  it('baut Text, Deep-Link und Deduplizierung für einen veröffentlichten Beitrag', () => {
    const notice = publishedPostNotice(
      BRAND,
      makePost({
        id: 'post-1',
        uuid: 'uuid-1',
        providers: [{ network: 'instagram', postType: 'Reel' }],
        networks: ['instagram'],
      }),
      NOW,
    )
    assert.ok(notice)
    assert.equal(notice?.title, 'Reel veröffentlicht')
    assert.match(notice?.body ?? '', /Muster GmbH/)
    assert.match(notice?.body ?? '', /Instagram/)
    assert.match(notice?.body ?? '', /Uhr/)
    assert.equal(
      notice?.href,
      '/content-kalender?month=2026-12&companyId=11111111-1111-4111-8111-111111111111&ansicht=liste',
    )
    assert.equal(notice?.dedupeKey, 'published:4012170:uuid-1')

    const collected = collectPublishedNotices(
      BRAND,
      [
        makePost({ id: 'post-1', uuid: 'uuid-1' }),
        makePost({ id: 'post-1', uuid: 'uuid-1' }),
        makePost({ id: 'old', dateTime: '2026-12-01T10:00:00.000Z' }),
      ],
      NOW,
    )
    assert.equal(collected.length, 1)
  })

  it('zeigt relative Zeiten in Europe/Vienna und lässt unsichere Links weg', () => {
    assert.equal(formatNotificationTime('2026-12-21T11:59:40.000Z', NOW), 'Gerade eben')
    assert.equal(formatNotificationTime('2026-12-21T11:40:00.000Z', NOW), 'vor 20 Min.')
    assert.match(formatNotificationTime('2026-12-20T18:15:00.000Z', NOW), /^Gestern, /)
    assert.equal(safeNotificationHref('/content-kalender?companyId=abc'), '/content-kalender?companyId=abc')
    assert.equal(safeNotificationHref('https://evil.example'), null)
    assert.equal(safeNotificationHref('//evil.example'), null)
  })

  it('prüft den Cron-Bearer ohne den Schlüssel zu verraten', () => {
    assert.equal(cronBearerAuthorized('Bearer secret-value', 'secret-value'), true)
    assert.equal(cronBearerAuthorized('Bearer other', 'secret-value'), false)
    assert.equal(cronBearerAuthorized(null, 'secret-value'), false)
    assert.equal(cronBearerAuthorized('Bearer secret-value', undefined), false)
  })
})

describe('web push helpers', () => {
  it('bleibt ohne VAPID-Schlüssel ein No-Op', async () => {
    assert.equal(vapidConfig({}), null)
    const result = await sendWebPushToSubscriptions(
      [{ endpoint: 'https://push.example/1', p256dh: 'p256dh-key', auth: 'auth-key' }],
      { title: 'Test', body: 'Hallo', href: '/dashboard' },
      { env: {}, send: async () => undefined },
    )
    assert.equal(result.skipped, true)
    assert.equal(result.sent, 0)
  })

  it('räumt abgelaufene Abos nach 404 und 410 auf', async () => {
    assert.equal(isExpiredPushStatus(404), true)
    assert.equal(isExpiredPushStatus(410), true)
    assert.equal(isExpiredPushStatus(500), false)

    const result = await sendWebPushToSubscriptions(
      [
        { endpoint: 'https://push.example/gone', p256dh: 'p256dh-key', auth: 'auth-key' },
        { endpoint: 'https://push.example/ok', p256dh: 'p256dh-key', auth: 'auth-key' },
      ],
      { title: 'Reel veröffentlicht', body: 'Muster GmbH', href: '/content-kalender' },
      {
        env: {
          NEXT_PUBLIC_VAPID_PUBLIC_KEY: 'public',
          VAPID_PRIVATE_KEY: 'private',
          VAPID_SUBJECT: 'mailto:ali@example.com',
        },
        send: async (subscription) => {
          if (subscription.endpoint.endsWith('/gone')) {
            const error = new Error('gone') as Error & { statusCode: number }
            error.statusCode = 410
            throw error
          }
        },
      },
    )
    assert.equal(result.skipped, false)
    assert.equal(result.sent, 1)
    assert.deepEqual(result.expiredEndpoints, ['https://push.example/gone'])
  })
})
