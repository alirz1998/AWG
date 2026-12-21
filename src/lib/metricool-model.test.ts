import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { isPublishedPost, normalizeMetricoolPosts } from '@/lib/metricool-model'

/** 09:00 in Wien, vor dem Standard-Termin 10:00. */
const BEFORE_POST = new Date('2026-12-21T08:00:00.000Z')
/** 13:25 in Wien, nach dem Standard-Termin 10:00. */
const AFTER_POST = new Date('2026-12-21T12:25:00.000Z')

function post(raw: Record<string, unknown>, now: Date = BEFORE_POST) {
  const posts = normalizeMetricoolPosts(
    [
      {
        id: '1',
        publicationDate: { dateTime: '2026-12-21T10:00:00', timezone: 'Europe/Vienna' },
        text: 'Ein guter Abend',
        providers: [{ network: 'instagram' }],
        ...raw,
      },
    ],
    now,
  )
  assert.equal(posts.length, 1)
  return posts[0]
}

describe('normalizeMetricoolPosts status', () => {
  it('treats Metricool PENDING as scheduled, not awaiting approval', () => {
    const scheduled = post({ draft: false, providers: [{ network: 'instagram', status: 'PENDING' }] })
    assert.equal(scheduled.status, 'Geplant')
    assert.equal(scheduled.draft, false)
  })

  it('treats a top-level PENDING publication status as scheduled', () => {
    const scheduled = post({ draft: false, publicationStatus: 'PENDING' })
    assert.equal(scheduled.status, 'Geplant')
    assert.equal(scheduled.draft, false)
  })

  it('treats PUBLISHED posts as published, not awaiting approval', () => {
    const published = post({
      draft: false,
      providers: [{ network: 'instagram', status: 'PUBLISHED', detailedStatus: 'SENT' }],
    })
    assert.equal(published.status, 'Veröffentlicht')
    assert.equal(published.draft, false)
  })

  it('keeps mixed-network posts scheduled while any channel is still pending', () => {
    const mixed = post({
      draft: false,
      providers: [
        { network: 'instagram', status: 'PUBLISHED', detailedStatus: 'SENT', publicUrl: 'https://instagram.com/p/abc' },
        { network: 'facebook', status: 'PENDING' },
      ],
    })
    assert.equal(mixed.status, 'Geplant')
  })

  it('treats a manual PUBLISHED post without a public link as live', () => {
    const live = post({
      draft: false,
      autoPublish: false,
      providers: [{ network: 'instagram', status: 'PUBLISHED', detailedStatus: 'SENT' }],
    })
    assert.equal(live.status, 'Veröffentlicht')
    assert.equal(isPublishedPost(live, BEFORE_POST), true)
  })

  it('treats a manual post as published once Metricool returns a public link', () => {
    const live = post({
      draft: false,
      autoPublish: false,
      providers: [
        {
          network: 'instagram',
          status: 'PUBLISHED',
          detailedStatus: 'SENT',
          publicUrl: 'https://instagram.com/p/live',
        },
      ],
    })
    assert.equal(live.status, 'Veröffentlicht')
  })

  it('marks past scheduled auto and manual posts as published', () => {
    const auto = post(
      { draft: false, autoPublish: true, providers: [{ network: 'instagram', status: 'PENDING' }] },
      AFTER_POST,
    )
    const manual = post(
      { draft: false, autoPublish: false, providers: [{ network: 'instagram', status: 'PENDING' }] },
      AFTER_POST,
    )
    assert.equal(auto.status, 'Veröffentlicht')
    assert.equal(manual.status, 'Veröffentlicht')
    assert.equal(isPublishedPost(auto, AFTER_POST), true)
    assert.equal(isPublishedPost(manual, AFTER_POST), true)
  })

  it('keeps future scheduled posts upcoming', () => {
    const auto = post(
      { draft: false, autoPublish: true, providers: [{ network: 'instagram', status: 'PENDING' }] },
      BEFORE_POST,
    )
    const manual = post(
      { draft: false, autoPublish: false, providers: [{ network: 'instagram', status: 'PENDING' }] },
      BEFORE_POST,
    )
    assert.equal(auto.status, 'Geplant')
    assert.equal(manual.status, 'Geplant')
    assert.equal(isPublishedPost(auto, BEFORE_POST), false)
    assert.equal(isPublishedPost(manual, BEFORE_POST), false)
  })

  it('does not mark past drafts, review posts, or errors as published', () => {
    const draft = post({ draft: true, providers: [{ network: 'instagram', status: 'PENDING' }] }, AFTER_POST)
    const review = post({ draft: false, inReview: true }, AFTER_POST)
    const error = post({ draft: false, providers: [{ network: 'instagram', status: 'ERROR' }] }, AFTER_POST)
    const failed = post({ draft: false, providers: [{ network: 'instagram', status: 'FAILED' }] }, AFTER_POST)
    assert.equal(draft.status, 'Zur Freigabe')
    assert.equal(review.status, 'Zur Freigabe')
    assert.equal(error.status, 'Geplant')
    assert.equal(failed.status, 'Geplant')
    assert.equal(isPublishedPost(draft, AFTER_POST), false)
    assert.equal(isPublishedPost(review, AFTER_POST), false)
    assert.equal(isPublishedPost(error, AFTER_POST), false)
    assert.equal(isPublishedPost(failed, AFTER_POST), false)
    assert.equal(error.publicationBlocked, true)
  })

  it('keeps publishing, confirmation, and error states out of Veröffentlicht', () => {
    assert.equal(post({ draft: false, providers: [{ network: 'instagram', status: 'PUBLISHING' }] }).status, 'Geplant')
    assert.equal(
      post({ draft: false, providers: [{ network: 'tiktok', status: 'AWAITING_CONFIRMATION' }] }).status,
      'Geplant',
    )
    assert.equal(post({ draft: false, providers: [{ network: 'instagram', status: 'ERROR' }] }).status, 'Geplant')
    assert.equal(
      post({ draft: false, providers: [{ network: 'instagram', detailedStatus: 'AWAITING_PUBLICATION' }] }).status,
      'Geplant',
    )
  })

  it('does not treat a past publishing post as live', () => {
    const publishing = post({ draft: false, providers: [{ network: 'instagram', status: 'PUBLISHING' }] }, AFTER_POST)
    assert.equal(publishing.status, 'Geplant')
    assert.equal(isPublishedPost(publishing, AFTER_POST), false)
  })

  it('keeps real review statuses awaiting approval', () => {
    const review = post({ draft: false, providers: [{ network: 'instagram', status: 'PENDING_APPROVAL' }] })
    assert.equal(review.status, 'Zur Freigabe')
  })

  it('keeps drafts and explicit review flags awaiting approval', () => {
    assert.equal(post({ draft: true, providers: [{ network: 'instagram', status: 'PENDING' }] }).status, 'Zur Freigabe')
    assert.equal(post({ draft: false, inReview: true }).status, 'Zur Freigabe')
    assert.equal(post({ draft: false, pendingApproval: true }).status, 'Zur Freigabe')
    assert.equal(post({ draft: false, status: 'DRAFT' }).status, 'Entwurf')
    assert.equal(post({ draft: false, status: 'DRAFT' }).draft, true)
  })

  it('keeps every carousel image, in order, and skips thumbnails of the same slide', () => {
    const carousel = post({
      draft: false,
      providers: [{ network: 'instagram', status: 'PENDING' }],
      media: [
        'https://cdn.example.com/slide-1.jpg',
        { url: 'https://cdn.example.com/slide-2.jpg', thumbnailUrl: 'https://cdn.example.com/slide-2-thumb.jpg' },
        { mediaUrl: 'https://cdn.example.com/slide-3.jpg', thumbnail: 'https://cdn.example.com/slide-3-thumb.jpg' },
      ],
      instagramData: { type: 'POST' },
    })
    assert.deepEqual(carousel.media, [
      'https://cdn.example.com/slide-1.jpg',
      'https://cdn.example.com/slide-2.jpg',
      'https://cdn.example.com/slide-3.jpg',
    ])
  })

  it('reads carousel URLs nested on the network block when the top-level list is empty', () => {
    const carousel = post({
      draft: false,
      media: undefined,
      instagramData: {
        type: 'CAROUSEL',
        media: ['https://cdn.example.com/nested-1.jpg', 'https://cdn.example.com/nested-2.jpg'],
      },
    })
    assert.deepEqual(carousel.media, [
      'https://cdn.example.com/nested-1.jpg',
      'https://cdn.example.com/nested-2.jpg',
    ])
  })

  it('does not treat awaiting publication as a client review', () => {
    const scheduled = post({
      draft: false,
      providers: [{ network: 'instagram', status: 'PENDING', detailedStatus: 'AWAITING_PUBLICATION' }],
    })
    assert.equal(scheduled.status, 'Geplant')
    assert.equal(scheduled.draft, false)
  })
})
