import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { parseApprovalWrite } from '@/lib/content-approvals'
import {
  approvalGroup,
  filterPosts,
  postNeedsClientApproval,
  reviewPresentation,
} from '@/lib/content-kalender-present'
import type { ContentApproval } from '@/lib/content-kalender-types'
import type { MetricoolPost } from '@/lib/metricool-model'

const COMPANY = '11111111-1111-4111-8111-111111111111'

function makePost(patch: Partial<MetricoolPost> & Pick<MetricoolPost, 'id' | 'status' | 'draft'>): MetricoolPost {
  return {
    uuid: patch.id,
    dateTime: '2026-12-21T09:00:00.000Z',
    timezone: 'Europe/Vienna',
    text: 'Beitrag',
    providers: [{ network: 'instagram', postType: 'Beitrag' }],
    networks: ['instagram'],
    media: [],
    tags: [],
    autoPublish: false,
    isAiGenerated: null,
    ...patch,
  }
}

const scheduled = makePost({ id: 'pending', status: 'Geplant', draft: false })
const draft = makePost({ id: 'draft', status: 'Zur Freigabe', draft: true })
const entwurf = makePost({ id: 'entwurf', status: 'Entwurf', draft: true })

describe('approval grouping for scheduled posts', () => {
  it('counts scheduled and published posts as Freigegeben without a stored decision', () => {
    assert.equal(postNeedsClientApproval(scheduled), false)
    assert.equal(approvalGroup(undefined, scheduled), 'approved')
    assert.equal(reviewPresentation(undefined, scheduled).label, 'Freigegeben')
    assert.equal(reviewPresentation(undefined, scheduled).kind, 'approved')
  })

  it('keeps a scheduled post out of Zur Freigabe even after a mistaken rejection', () => {
    const rejected: ContentApproval = {
      postKey: 'pending',
      status: 'changes_requested',
      comment: 'Bitte kürzer.',
      updatedByName: 'Ali',
      updatedAt: '2026-12-18T10:00:00.000Z',
    }
    assert.equal(approvalGroup(rejected, scheduled), 'approved')
    assert.equal(reviewPresentation(rejected, scheduled).label, 'Freigegeben')
  })

  it('still asks for a decision on drafts and review posts', () => {
    assert.equal(postNeedsClientApproval(draft), true)
    assert.equal(postNeedsClientApproval(entwurf), true)
    assert.equal(approvalGroup(undefined, draft), 'needs')
    assert.equal(reviewPresentation(undefined, draft).label, 'Zur Freigabe')
    assert.equal(approvalGroup(undefined, entwurf), 'needs')
  })

  it('filters scheduled posts into Freigegeben and drafts into Zur Freigabe', () => {
    const posts = [scheduled, draft]
    const needs = filterPosts(posts, 'alle', 'alle', 'needs', {})
    const approved = filterPosts(posts, 'alle', 'alle', 'approved', {})
    assert.deepEqual(needs.map((item) => item.id), ['draft'])
    assert.deepEqual(approved.map((item) => item.id), ['pending'])
  })
})

describe('approval notes', () => {
  it('accepts a note without changing the approval status', () => {
    const parsed = parseApprovalWrite({
      companyId: COMPANY,
      postKey: 'metricool-uuid',
      status: null,
      comment: 'Bitte den Hashtag prüfen.',
    })
    assert.equal(parsed.ok, true)
    if (!parsed.ok) return
    assert.equal(parsed.value.status, null)
    assert.equal(parsed.value.comment, 'Bitte den Hashtag prüfen.')
  })
})
