import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { normalizeMetricoolPosts } from '@/lib/metricool-model'

function post(raw: Record<string, unknown>) {
  const posts = normalizeMetricoolPosts([
    {
      id: '1',
      publicationDate: { dateTime: '2026-12-21T10:00:00', timezone: 'Europe/Vienna' },
      text: 'Ein guter Abend',
      providers: [{ network: 'instagram' }],
      ...raw,
    },
  ])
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

  it('treats PUBLISHED posts as scheduled/live, not awaiting approval', () => {
    const published = post({
      draft: false,
      providers: [{ network: 'instagram', status: 'PUBLISHED', detailedStatus: 'SENT' }],
    })
    assert.equal(published.status, 'Geplant')
    assert.equal(published.draft, false)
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
