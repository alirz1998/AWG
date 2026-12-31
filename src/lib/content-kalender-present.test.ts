import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { parseApprovalWrite } from '@/lib/content-approvals'
import {
  approvalGroup,
  buildCalendarListPlan,
  calendarListPostIds,
  dayHasUpcomingPosts,
  filterPosts,
  LIST_PUBLISHED_RECENT_DAYS,
  postCardPresentation,
  postNeedsClientApproval,
  publishedRecentStartKey,
  reviewPresentation,
  splitPublishedByRecentWindow,
  upcomingPosts,
  weekMetricLabel,
} from '@/lib/content-kalender-present'
import type { ContentApproval } from '@/lib/content-kalender-types'
import { applyPublicationClock, isPublishedPost, wallTimeToUtcIso, type MetricoolPost } from '@/lib/metricool-model'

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
    publicationBlocked: false,
    ...patch,
  }
}

const BEFORE_POST = new Date('2026-12-21T08:00:00.000Z')
const AFTER_POST = new Date('2026-12-21T12:25:00.000Z')
const scheduled = makePost({ id: 'pending', status: 'Geplant', draft: false })
const published = makePost({ id: 'live', status: 'Veröffentlicht', draft: false })
const draft = makePost({ id: 'draft', status: 'Zur Freigabe', draft: true })
const entwurf = makePost({ id: 'entwurf', status: 'Entwurf', draft: true })

describe('approval grouping for scheduled posts', () => {
  it('counts scheduled and published posts as Freigegeben without a stored decision', () => {
    assert.equal(postNeedsClientApproval(scheduled, BEFORE_POST), false)
    assert.equal(approvalGroup(undefined, scheduled, BEFORE_POST), 'approved')
    assert.equal(reviewPresentation(undefined, scheduled, BEFORE_POST).label, 'Freigegeben')
    assert.equal(reviewPresentation(undefined, scheduled, BEFORE_POST).kind, 'approved')
    assert.equal(postNeedsClientApproval(published, BEFORE_POST), false)
    assert.equal(approvalGroup(undefined, published, BEFORE_POST), 'approved')
    assert.equal(reviewPresentation(undefined, published, BEFORE_POST).label, 'Veröffentlicht')
    assert.equal(postCardPresentation(undefined, published, BEFORE_POST).published, true)
  })

  it('keeps a scheduled post out of Zur Freigabe even after a mistaken rejection', () => {
    const rejected: ContentApproval = {
      postKey: 'pending',
      status: 'changes_requested',
      comment: 'Bitte kürzer.',
      updatedByName: 'Ali',
      updatedAt: '2026-12-18T10:00:00.000Z',
    }
    assert.equal(approvalGroup(rejected, scheduled, BEFORE_POST), 'approved')
    assert.equal(reviewPresentation(rejected, scheduled, BEFORE_POST).label, 'Freigegeben')
  })

  it('still asks for a decision on drafts and review posts', () => {
    assert.equal(postNeedsClientApproval(draft, AFTER_POST), true)
    assert.equal(postNeedsClientApproval(entwurf, AFTER_POST), true)
    assert.equal(approvalGroup(undefined, draft, AFTER_POST), 'needs')
    assert.equal(reviewPresentation(undefined, draft, AFTER_POST).label, 'Zur Freigabe')
    assert.equal(approvalGroup(undefined, entwurf, AFTER_POST), 'needs')
  })

  it('filters scheduled posts into Freigegeben and drafts into Zur Freigabe', () => {
    const posts = [scheduled, draft]
    const needs = filterPosts(posts, 'alle', 'alle', 'needs', {}, BEFORE_POST)
    const approved = filterPosts(posts, 'alle', 'alle', 'approved', {}, BEFORE_POST)
    assert.deepEqual(needs.map((item) => item.id), ['draft'])
    assert.deepEqual(approved.map((item) => item.id), ['pending'])
  })
})

describe('published posts stay out of upcoming views', () => {
  it('filters published posts out of upcoming lists and counts', () => {
    const posts = [scheduled, published, draft]
    assert.deepEqual(
      upcomingPosts(posts, BEFORE_POST).map((item) => item.id),
      ['pending', 'draft'],
    )
    assert.equal(dayHasUpcomingPosts([published], BEFORE_POST), false)
    assert.equal(dayHasUpcomingPosts([published, scheduled], BEFORE_POST), true)
  })

  it('counts only unpublished posts in the week metric', () => {
    const remaining = weekMetricLabel([scheduled, published], 'woche', '2026-12-21', '2026-12', BEFORE_POST)
    const noneOpen = weekMetricLabel([published], 'woche', '2026-12-21', '2026-12', BEFORE_POST)
    assert.match(remaining, /^1 Beitrag /)
    assert.match(noneOpen, /^0 Beiträge /)
  })

  it('treats a past scheduled post as published so today no longer stays upcoming', () => {
    const pastManual = applyPublicationClock(
      makePost({ id: 'today-manual', status: 'Geplant', draft: false, autoPublish: false }),
      AFTER_POST,
    )
    const nextDay = makePost({
      id: 'tomorrow',
      status: 'Geplant',
      draft: false,
      dateTime: '2026-12-22T09:00:00.000Z',
    })
    assert.equal(pastManual.status, 'Veröffentlicht')
    assert.equal(isPublishedPost(pastManual, AFTER_POST), true)
    assert.equal(dayHasUpcomingPosts([pastManual], AFTER_POST), false)
    assert.equal(dayHasUpcomingPosts([nextDay], AFTER_POST), true)
    assert.deepEqual(
      upcomingPosts([pastManual, nextDay], AFTER_POST).map((item) => item.id),
      ['tomorrow'],
    )
  })
})

describe('calendar list order', () => {
  const noonVienna = new Date('2026-12-25T11:00:00.000Z')

  function dated(
    id: string,
    local: string,
    status: MetricoolPost['status'] = 'Geplant',
    draft = false,
  ): MetricoolPost {
    const dateTime = wallTimeToUtcIso(`${local}:00`, 'Europe/Vienna')
    assert.ok(dateTime)
    return makePost({
      id,
      status,
      draft,
      dateTime,
    })
  }

  it('puts today and the next upcoming posts first and keeps published out of that block', () => {
    const posts = [
      dated('old', '2026-12-01T09:00'),
      dated('recent', '2026-12-20T09:00'),
      dated('today-live', '2026-12-25T08:00', 'Veröffentlicht'),
      dated('today-next', '2026-12-25T15:00'),
      dated('later', '2026-12-28T10:00'),
    ]
    const plan = buildCalendarListPlan(posts, noonVienna, 'aktuell', '2026-12')
    assert.deepEqual(calendarListPostIds(plan.leadDays), ['today-next'])
    assert.deepEqual(calendarListPostIds(plan.followDays), ['later'])
    assert.deepEqual(calendarListPostIds(plan.aboveRecentDays), ['recent', 'today-live'])
    assert.equal(plan.aboveRecentDays[0]?.day, '2026-12-20')
    assert.equal(plan.aboveRecentDays[1]?.day, '2026-12-25')
    assert.deepEqual(calendarListPostIds(plan.aboveOlderDays), ['old'])
    assert.deepEqual(plan.belowRecentDays, [])
  })

  it('keeps drafts and review posts in the upcoming block even after their clock time', () => {
    const posts = [
      dated('draft-late', '2026-12-24T09:00', 'Zur Freigabe', true),
      dated('next', '2026-12-27T09:00'),
    ]
    const plan = buildCalendarListPlan(posts, noonVienna, 'aktuell', '2026-12')
    assert.deepEqual(calendarListPostIds(plan.leadDays), ['draft-late'])
    assert.deepEqual(calendarListPostIds(plan.followDays), ['next'])
  })

  it('uses a 14-day Vienna window and leaves older published posts for a second reveal', () => {
    assert.equal(LIST_PUBLISHED_RECENT_DAYS, 14)
    assert.equal(publishedRecentStartKey(noonVienna), '2026-12-12')
    const recent = dated('in-window', '2026-12-12T09:00', 'Veröffentlicht')
    const older = dated('before-window', '2026-12-11T09:00', 'Veröffentlicht')
    const split = splitPublishedByRecentWindow([older, recent], noonVienna, true)
    assert.deepEqual(
      split.recent.map((post) => post.id),
      ['in-window'],
    )
    assert.deepEqual(
      split.older.map((post) => post.id),
      ['before-window'],
    )
  })

  it('shows the whole selected past month on the first reveal', () => {
    const posts = [
      dated('nov-old', '2026-11-02T09:00', 'Veröffentlicht'),
      dated('nov-late', '2026-11-28T09:00', 'Veröffentlicht'),
    ]
    const plan = buildCalendarListPlan(posts, noonVienna, 'aktuell', '2026-11')
    assert.deepEqual(plan.leadDays, [])
    assert.deepEqual(calendarListPostIds(plan.aboveRecentDays), ['nov-old', 'nov-late'])
    assert.deepEqual(plan.aboveOlderDays, [])
  })

  it('reverses the list around the current day without putting published posts first', () => {
    const posts = [
      dated('old', '2026-12-01T09:00', 'Veröffentlicht'),
      dated('recent', '2026-12-20T09:00', 'Veröffentlicht'),
      dated('today-next', '2026-12-25T15:00'),
      dated('later', '2026-12-28T10:00'),
      dated('last', '2026-12-30T10:00'),
    ]
    const plan = buildCalendarListPlan(posts, noonVienna, 'datum', '2026-12')
    assert.deepEqual(calendarListPostIds(plan.leadDays), ['today-next'])
    assert.deepEqual(plan.followDays, [])
    assert.deepEqual(calendarListPostIds(plan.aboveRecentDays), ['last', 'later'])
    assert.deepEqual(calendarListPostIds(plan.belowRecentDays), ['recent'])
    assert.deepEqual(calendarListPostIds(plan.belowOlderDays), ['old'])
  })

  it('moves a post from upcoming to earlier when the Vienna day and clock pass', () => {
    const evening = dated('evening', '2026-12-25T21:00')
    const nextMorning = dated('morning', '2026-12-26T08:00')
    const before = new Date('2026-12-25T19:30:00.000Z') // 20:30 in Wien
    const afterPost = new Date('2026-12-25T20:30:00.000Z') // 21:30 in Wien
    const afterMidnight = new Date('2026-12-25T23:30:00.000Z') // 00:30 in Wien am 26.

    const stillToday = buildCalendarListPlan([evening, nextMorning], before, 'aktuell', '2026-12')
    assert.deepEqual(calendarListPostIds(stillToday.leadDays), ['evening'])
    assert.deepEqual(calendarListPostIds(stillToday.followDays), ['morning'])

    const eveningDone = buildCalendarListPlan([evening, nextMorning], afterPost, 'aktuell', '2026-12')
    assert.deepEqual(calendarListPostIds(eveningDone.leadDays), ['morning'])
    assert.deepEqual(calendarListPostIds(eveningDone.aboveRecentDays), ['evening'])

    const nextDay = buildCalendarListPlan([evening, nextMorning], afterMidnight, 'aktuell', '2026-12')
    assert.equal(nextDay.leadDays[0]?.day, '2026-12-26')
    assert.deepEqual(calendarListPostIds(nextDay.leadDays), ['morning'])
    assert.deepEqual(calendarListPostIds(nextDay.aboveRecentDays), ['evening'])
  })

  it('applies channel and status filters before the list split', () => {
    const posts = [
      makePost({
        id: 'ig-live',
        status: 'Veröffentlicht',
        draft: false,
        dateTime: wallTimeToUtcIso('2026-12-20T09:00:00', 'Europe/Vienna') ?? '',
        networks: ['instagram'],
      }),
      makePost({
        id: 'fb-next',
        status: 'Geplant',
        draft: false,
        dateTime: wallTimeToUtcIso('2026-12-27T09:00:00', 'Europe/Vienna') ?? '',
        networks: ['facebook'],
        providers: [{ network: 'facebook', postType: 'Beitrag' }],
      }),
      makePost({
        id: 'ig-next',
        status: 'Geplant',
        draft: false,
        dateTime: wallTimeToUtcIso('2026-12-26T09:00:00', 'Europe/Vienna') ?? '',
        networks: ['instagram'],
      }),
    ]
    const filtered = filterPosts(posts, 'instagram', 'Geplant', 'alle', {}, noonVienna)
    const plan = buildCalendarListPlan(filtered, noonVienna, 'aktuell', '2026-12')
    assert.deepEqual(calendarListPostIds(plan.leadDays), ['ig-next'])
    assert.deepEqual(plan.aboveRecentDays, [])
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
