'use client'

import { createContext, useCallback, useContext, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  buildMonthGrid,
  formatCalendarDay,
  formatMonthLabel,
  formatViennaTime,
  formatWeekRange,
  applyPublicationClockToAll,
  isPublishedPost,
  isVideoUrl,
  networkMeta,
  previewImage,
  shiftDateKey,
  shiftMonth,
  viennaDateKey,
  viennaMondayKey,
  viennaMonthKey,
  postApprovalKey,
  viennaTodayKey,
  weekDateKeys,
  weekForMonth,
  type MetricoolPost,
  type MetricoolPostStatus,
} from '@/lib/metricool-model'
import {
  contentKalenderHref,
  type ApprovalStatus,
  type CalendarAnsicht,
  type ContentApproval,
  type ContentCalendarPayload,
} from '@/lib/content-kalender-types'
import {
  aiText,
  autoCardLabel,
  buildCalendarListPlan,
  channelLabel,
  channelsIn,
  filterPosts,
  postCardPresentation,
  postFormat,
  postNeedsClientApproval,
  publishText,
  reviewPresentation,
  seedDemoApprovals,
  statusesIn,
  weekMetricLabel,
  type ApprovalFilter,
  type CalendarListDay,
  type ListSortMode,
  type PostFormatId,
} from '@/lib/content-kalender-present'

const WEEKDAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So']
const MONTH_CARD_LIMIT = 3

type HrefPatch = {
  month?: string
  week?: string | null
  companyId?: string | null
  ansicht?: CalendarAnsicht
  refresh?: boolean
}

type DayBundle = { day: string; posts: MetricoolPost[] }

type DrawerState =
  | { kind: 'post'; post: MetricoolPost; back?: DayBundle }
  | { kind: 'day'; day: string; posts: MetricoolPost[] }

type SaveInput = { postKey: string; status: ApprovalStatus | null; comment: string | null }
type SaveResult = { ok: true; approval: ContentApproval } | { ok: false; error: string }

type ApprovalApi = {
  approvals: Record<string, ContentApproval>
  demo: boolean
  save: (input: SaveInput) => Promise<SaveResult>
}

const ApprovalApiContext = createContext<ApprovalApi | null>(null)

function useApprovals(): ApprovalApi {
  const value = useContext(ApprovalApiContext)
  if (!value) throw new Error('Freigabe fehlt')
  return value
}

const HINTS: Record<string, string> = {
  neu: 'Aktualisiert. Die Beiträge wurden neu von Metricool geladen.',
  warte: 'Bitte einen Moment warten. Die Beiträge wurden gerade erst abgefragt, damit das Abrufkontingent geschont wird.',
  fehler: 'Die Aktualisierung ist fehlgeschlagen.',
  kontingent: 'Das heutige Abrufkontingent für diese Marke ist erreicht. Bitte morgen wieder versuchen.',
}

export default function ContentKalender({
  payload,
  ansicht,
  week,
  hinweis,
}: {
  payload: ContentCalendarPayload
  ansicht: CalendarAnsicht
  week: string | null
  hinweis: string | null
}) {
  const router = useRouter()
  const [channel, setChannel] = useState('alle')
  const [status, setStatus] = useState<MetricoolPostStatus | 'alle'>('alle')
  const [approvalFilter, setApprovalFilter] = useState<ApprovalFilter>('alle')
  const [drawer, setDrawer] = useState<DrawerState | null>(null)
  const syncKey = approvalSyncKey(payload)
  const [seenKey, setSeenKey] = useState(syncKey)
  const [approvals, setApprovals] = useState<Record<string, ContentApproval>>(() => initialApprovals(payload))
  if (seenKey !== syncKey) {
    setSeenKey(syncKey)
    setApprovals(initialApprovals(payload))
  }
  const closeDrawer = useCallback(() => setDrawer(null), [])
  const [nowMs, setNowMs] = useState<number | null>(null)
  useEffect(() => {
    const tick = () => setNowMs(Date.now())
    tick()
    const timer = window.setInterval(tick, 15_000)
    function onVisible() {
      if (document.visibilityState === 'visible') tick()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [])
  const clockNow = useMemo(() => (nowMs == null ? new Date(0) : new Date(nowMs)), [nowMs])
  const livePosts = useMemo(
    () => (nowMs == null ? payload.posts : applyPublicationClockToAll(payload.posts, clockNow)),
    [payload.posts, nowMs, clockNow],
  )
  const saveApproval = useCallback(
    async (input: SaveInput): Promise<SaveResult> => {
      if (payload.demo) {
        const current = approvals[input.postKey]
        const approval: ContentApproval = {
          postKey: input.postKey,
          status: input.status ?? current?.status ?? 'pending',
          comment: input.comment,
          updatedByName: 'Lena Hofer',
          updatedAt: new Date().toISOString(),
        }
        setApprovals((prev) => ({ ...prev, [input.postKey]: approval }))
        return { ok: true, approval }
      }
      if (!payload.selectedCompanyId) return { ok: false, error: 'Keine Firma ausgewählt.' }
      try {
        const response = await fetch('/api/content-kalender/approval', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            companyId: payload.selectedCompanyId,
            postKey: input.postKey,
            status: input.status,
            comment: input.comment,
          }),
        })
        const body = (await response.json().catch(() => null)) as { error?: unknown; approval?: unknown } | null
        const approval = body?.approval
        if (!response.ok || !isApprovalPayload(approval)) {
          const message = body && typeof body.error === 'string' ? body.error : 'Die Freigabe konnte nicht gespeichert werden.'
          return { ok: false, error: message }
        }
        setApprovals((prev) => ({ ...prev, [approval.postKey]: approval }))
        return { ok: true, approval }
      } catch {
        return { ok: false, error: 'Die Freigabe konnte nicht gespeichert werden.' }
      }
    },
    [approvals, payload.demo, payload.selectedCompanyId],
  )
  const approvalApi = useMemo<ApprovalApi>(
    () => ({ approvals, demo: payload.demo, save: saveApproval }),
    [approvals, payload.demo, saveApproval],
  )
  const hint = hinweis && HINTS[hinweis] ? HINTS[hinweis] : null
  const showToolbar = payload.schemaReady && payload.linked && payload.configured && Boolean(payload.selectedCompanyId)
  const channels = useMemo(() => channelsIn(livePosts), [livePosts])
  const statuses = useMemo(() => statusesIn(livePosts, clockNow), [livePosts, clockNow])
  const activeChannel = channel !== 'alle' && channels.includes(channel) ? channel : 'alle'
  const activeStatus = status !== 'alle' && statuses.includes(status) ? status : 'alle'
  const filtered = useMemo(
    () => filterPosts(livePosts, activeChannel, activeStatus, approvalFilter, approvals, clockNow),
    [livePosts, activeChannel, activeStatus, approvalFilter, approvals, clockNow],
  )
  const postsByDay = groupByDay(filtered)
  const filtersActive = activeChannel !== 'alle' || activeStatus !== 'alle' || approvalFilter !== 'alle'
  const adminPicker = payload.isStaff && !payload.preview && payload.companies.length > 0
  const clientPicker = !payload.isStaff && payload.companies.length > 1
  const metric = weekMetricLabel(livePosts, ansicht, week, payload.month, clockNow)

  function href(patch: HrefPatch) {
    const nextAnsicht = patch.ansicht ?? ansicht
    const nextMonth = patch.month ?? payload.month
    const knownWeek = patch.week === undefined ? week : patch.week
    const nextWeek = nextAnsicht === 'woche' ? (knownWeek ?? weekForMonth(nextMonth)) : null
    return contentKalenderHref({
      month: nextWeek ? nextWeek.slice(0, 7) : nextMonth,
      week: nextWeek,
      companyId: patch.companyId === undefined ? payload.selectedCompanyId : patch.companyId,
      ansicht: nextAnsicht,
      refresh: patch.refresh,
    })
  }

  function openPost(post: MetricoolPost, back?: DayBundle) {
    setDrawer({ kind: 'post', post, back })
  }

  function openDay(day: string, posts: MetricoolPost[]) {
    setDrawer({ kind: 'day', day, posts })
  }

  return (
    <ApprovalApiContext.Provider value={approvalApi}>
    <div data-calendar-view={ansicht} className="mx-auto w-full max-w-7xl px-3 pb-28 pt-5 sm:px-5 sm:pt-7">
      <Link href="/dashboard" className="text-sm text-white/55 underline decoration-white/30 underline-offset-2">
        ← Zurück zur Übersicht
      </Link>

      <header className="mb-5 mt-4 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-light tracking-tight">Content-Kalender</h1>
          {payload.selectedCompanyName && !adminPicker ? (
            <p className="mt-1 text-sm text-white/70">{payload.selectedCompanyName}</p>
          ) : null}
          {!payload.demo && payload.linked ? (
            <p className="mt-1 text-[11px] text-white/40">Synchronisiert über Metricool</p>
          ) : null}
        </div>
        {adminPicker ? (
          <CompanySelect
            companies={payload.companies}
            value={payload.selectedCompanyId ?? ''}
            allowEmpty={!payload.selectedCompanyId}
            metric={showToolbar ? metric : null}
            onChange={(companyId) => router.push(href({ companyId }))}
          />
        ) : null}
        {clientPicker ? (
          <CompanySelect
            companies={payload.companies}
            value={payload.selectedCompanyId ?? ''}
            allowEmpty={false}
            metric={null}
            onChange={(companyId) => router.push(href({ companyId }))}
          />
        ) : null}
      </header>

      {hint ? (
        <p className="mb-4 rounded-2xl bg-[var(--card)] px-4 py-3 text-sm text-white/80" role="status">
          {hint}
        </p>
      ) : null}

      <CalendarBody
        payload={payload}
        ansicht={ansicht}
        week={week}
        showToolbar={showToolbar}
        postsByDay={postsByDay}
        filteredPosts={filtered}
        filteredCount={filtered.length}
        filtersActive={filtersActive}
        channels={channels}
        statuses={statuses}
        channel={activeChannel}
        status={activeStatus}
        approval={approvalFilter}
        clockNow={clockNow}
        onChannel={setChannel}
        onStatus={setStatus}
        onApproval={setApprovalFilter}
        href={href}
        onOpenPost={(post) => openPost(post)}
        onOpenDay={openDay}
      />

      {drawer ? (
        <DetailDrawer
          state={drawer}
          clockNow={clockNow}
          onClose={closeDrawer}
          onOpenPost={(post, back) => openPost(post, back)}
          onBack={(day) => setDrawer({ kind: 'day', day: day.day, posts: day.posts })}
        />
      ) : null}
    </div>
    </ApprovalApiContext.Provider>
  )
}

function CompanySelect({
  companies,
  value,
  allowEmpty,
  metric,
  onChange,
}: {
  companies: ContentCalendarPayload['companies']
  value: string
  allowEmpty: boolean
  metric: string | null
  onChange: (companyId: string | null) => void
}) {
  return (
    <div className="flex w-full flex-col gap-1 sm:w-auto sm:items-end">
      <label className="block w-full text-sm sm:w-64">
        <span className="mb-1 block text-[11px] uppercase tracking-[0.14em] text-white/45">Kunde</span>
        <select
          value={value}
          onChange={(event) => onChange(event.target.value || null)}
          className="min-h-11 w-full rounded-full border border-white/10 bg-[var(--field)] px-4 text-sm text-white"
        >
          {allowEmpty ? <option value="">Firma wählen</option> : null}
          {companies.map((company) => (
            <option key={company.id} value={company.id}>
              {company.name}
              {company.linked ? '' : ' · nicht verknüpft'}
            </option>
          ))}
        </select>
      </label>
      {metric ? <p className="text-xs text-white/55">{metric}</p> : null}
    </div>
  )
}

function CalendarBody({
  payload,
  ansicht,
  week,
  showToolbar,
  postsByDay,
  filteredPosts,
  filteredCount,
  filtersActive,
  channels,
  statuses,
  channel,
  status,
  approval,
  clockNow,
  onChannel,
  onStatus,
  onApproval,
  href,
  onOpenPost,
  onOpenDay,
}: {
  payload: ContentCalendarPayload
  ansicht: CalendarAnsicht
  week: string | null
  showToolbar: boolean
  postsByDay: Map<string, MetricoolPost[]>
  filteredPosts: MetricoolPost[]
  filteredCount: number
  filtersActive: boolean
  channels: string[]
  statuses: MetricoolPostStatus[]
  channel: string
  status: MetricoolPostStatus | 'alle'
  approval: ApprovalFilter
  clockNow: Date
  onChannel: (value: string) => void
  onStatus: (value: MetricoolPostStatus | 'alle') => void
  onApproval: (value: ApprovalFilter) => void
  href: (patch: HrefPatch) => string
  onOpenPost: (post: MetricoolPost) => void
  onOpenDay: (day: string, posts: MetricoolPost[]) => void
}) {
  if (!payload.schemaReady) {
    return payload.isStaff ? (
      <Notice>
        Die Spalte <span className="font-medium">metricool_blog_id</span> fehlt noch. Bitte{' '}
        <span className="font-medium">supabase/migration_metricool.sql</span> im Supabase SQL-Editor ausführen.
        Bestehende Daten bleiben unverändert.
      </Notice>
    ) : (
      <ConnectingNotice />
    )
  }

  if (payload.needsCompany) {
    return (
      <Notice>
        {payload.error ??
          (payload.companies.length === 0
            ? 'Noch keine Kundenfirma angelegt.'
            : 'Wähle eine Kundenfirma, um den Content-Kalender anzusehen.')}
      </Notice>
    )
  }

  if (!payload.selectedCompanyId) {
    return <Notice>Dein Konto ist noch keiner Firma zugewiesen. Bitte wende dich an dein AWG-Kontakt.</Notice>
  }

  if (!payload.linked) {
    return payload.isStaff ? (
      <Notice>
        Für diese Firma ist noch keine Metricool-Brand verknüpft.{' '}
        <Link href={`/admin/kunden/${payload.selectedCompanyId}`} className="underline">
          In der Kundenverwaltung verbinden
        </Link>
      </Notice>
    ) : (
      <ConnectingNotice />
    )
  }

  if (!payload.configured) {
    return payload.isStaff ? (
      <Notice>
        Metricool ist serverseitig noch nicht eingerichtet. Bitte METRICOOL_API_TOKEN und METRICOOL_USER_ID als
        Server-Umgebungsvariablen setzen. Die Werte werden nicht an den Browser ausgeliefert.
      </Notice>
    ) : (
      <Notice>Euer Content-Kalender wird gerade vorbereitet. Bitte schau später noch einmal vorbei.</Notice>
    )
  }

  const empty =
    filteredCount === 0 && !payload.error
      ? filtersActive
        ? 'Keine Beiträge für diese Auswahl.'
        : ansicht === 'woche'
          ? 'In dieser Woche sind noch keine Beiträge geplant.'
          : 'In diesem Monat sind noch keine Beiträge geplant.'
      : null

  return (
    <div>
      {showToolbar ? (
        <Toolbar
          month={payload.month}
          week={week}
          ansicht={ansicht}
          href={href}
          channels={channels}
          statuses={statuses}
          channel={channel}
          status={status}
          approval={approval}
          onChannel={onChannel}
          onStatus={onStatus}
          onApproval={onApproval}
        />
      ) : null}

      {payload.error ? (
        <p className="mb-4 rounded-2xl border border-[var(--hairline)] bg-[var(--card)] px-4 py-3 text-sm text-white" role="alert">
          {payload.error}
        </p>
      ) : null}

      {empty ? <Notice>{empty}</Notice> : null}

      {!empty && ansicht === 'liste' ? (
        <PostList
          posts={filteredPosts}
          month={payload.month}
          clockNow={clockNow}
          onOpenPost={onOpenPost}
        />
      ) : null}

      {!empty && ansicht === 'woche' && week ? (
        <WeekView week={week} postsByDay={postsByDay} clockNow={clockNow} onOpenPost={onOpenPost} />
      ) : null}

      {!empty && ansicht === 'monat' ? (
        <MonthGrid
          month={payload.month}
          postsByDay={postsByDay}
          clockNow={clockNow}
          onOpenPost={onOpenPost}
          onOpenDay={onOpenDay}
        />
      ) : null}
    </div>
  )
}

function Toolbar({
  month,
  week,
  ansicht,
  href,
  channels,
  statuses,
  channel,
  status,
  approval,
  onChannel,
  onStatus,
  onApproval,
}: {
  month: string
  week: string | null
  ansicht: CalendarAnsicht
  href: (patch: HrefPatch) => string
  channels: string[]
  statuses: MetricoolPostStatus[]
  channel: string
  status: MetricoolPostStatus | 'alle'
  approval: ApprovalFilter
  onChannel: (value: string) => void
  onStatus: (value: MetricoolPostStatus | 'alle') => void
  onApproval: (value: ApprovalFilter) => void
}) {
  const currentMonth = viennaMonthKey()
  const monday = ansicht === 'woche' ? (week ?? viennaMondayKey()) : null
  const previousWeek = monday ? shiftDateKey(monday, -7) : null
  const nextWeek = monday ? shiftDateKey(monday, 7) : null
  const todayMonday = viennaMondayKey()
  const todayHref = monday
    ? href({ week: todayMonday, month: todayMonday.slice(0, 7) })
    : href({ month: currentMonth })

  return (
    <div className="mb-4 flex flex-col gap-3">
      {monday && previousWeek && nextWeek ? (
        <div className="flex items-center justify-between gap-2">
          <StepLink href={href({ week: previousWeek, month: previousWeek.slice(0, 7) })} label="Vorherige Woche">
            ←
          </StepLink>
          <h2 className="min-w-0 flex-1 text-balance text-center text-sm font-medium leading-snug sm:text-base">
            {formatWeekRange(monday)}
          </h2>
          <StepLink href={href({ week: nextWeek, month: nextWeek.slice(0, 7) })} label="Nächste Woche">
            →
          </StepLink>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-2">
          <StepLink href={href({ month: shiftMonth(month, -1) })} label="Vorheriger Monat">
            ‹
          </StepLink>
          <h2 className="min-w-0 flex-1 text-center text-base font-medium capitalize sm:text-lg">
            {formatMonthLabel(month)}
          </h2>
          <StepLink href={href({ month: shiftMonth(month, 1) })} label="Nächster Monat">
            ›
          </StepLink>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex rounded-full bg-[var(--field)] p-1" role="group" aria-label="Kalenderansicht">
          <AnsichtLink href={href({ ansicht: 'monat' })} current={ansicht === 'monat'}>
            Monat
          </AnsichtLink>
          <AnsichtLink href={href({ ansicht: 'woche' })} current={ansicht === 'woche'}>
            Woche
          </AnsichtLink>
          <AnsichtLink href={href({ ansicht: 'liste' })} current={ansicht === 'liste'}>
            Liste
          </AnsichtLink>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2" aria-label="Freigabe">
        <FilterChip
          pressed={approval === 'needs'}
          tone="amber"
          onClick={() => onApproval(approval === 'needs' ? 'alle' : 'needs')}
        >
          Zur Freigabe
        </FilterChip>
        <FilterChip
          pressed={approval === 'approved'}
          onClick={() => onApproval(approval === 'approved' ? 'alle' : 'approved')}
        >
          Freigegeben
        </FilterChip>
      </div>

      <div className="flex flex-wrap items-center gap-2" aria-label="Filter">
        <div className="flex shrink-0 items-center gap-1" role="group" aria-label="Kanal">
          <FilterChip pressed={channel === 'alle'} onClick={() => onChannel('alle')}>
            Alle
          </FilterChip>
          {channels.map((network) => (
            <FilterChip key={network} pressed={channel === network} onClick={() => onChannel(network)}>
              {channelLabel(network)}
            </FilterChip>
          ))}
        </div>
        <label className="sr-only" htmlFor="status-filter">
          Status
        </label>
        <select
          id="status-filter"
          value={status}
          onChange={(event) => onStatus(event.target.value as MetricoolPostStatus | 'alle')}
          className="h-9 shrink-0 rounded-full border border-white/10 bg-[var(--field)] px-3 text-sm text-white"
        >
          <option value="alle">Alle Status</option>
          {statuses.map((item) => (
            <option key={item} value={item}>
              {item === 'Zur Freigabe' ? 'Freigabe' : item}
            </option>
          ))}
        </select>
        <Link
          href={todayHref}
          prefetch={false}
          className="ml-auto inline-flex h-9 shrink-0 items-center rounded-full bg-white/15 px-3 text-sm font-medium transition active:scale-95"
        >
          Heute
        </Link>
      </div>
    </div>
  )
}

function StepLink({ href, label, children }: { href: string; label: string; children: string }) {
  return (
    <Link
      href={href}
      prefetch={false}
      aria-label={label}
      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--card)] text-lg transition active:scale-95"
    >
      {children}
    </Link>
  )
}

function FilterChip({
  pressed,
  onClick,
  children,
}: {
  pressed: boolean
  onClick: () => void
  tone?: 'neutral' | 'amber'
  children: string
}) {
  const idle = 'border border-[var(--hairline)] bg-[var(--field)] text-[var(--muted)]'
  const active = 'border border-white/30 bg-white/10 font-medium text-white'
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={`inline-flex h-9 items-center rounded-full px-3 text-sm transition active:scale-95 ${pressed ? active : idle}`}
    >
      {children}
    </button>
  )
}

function AnsichtLink({ href, current, children }: { href: string; current: boolean; children: string }) {
  return (
    <Link
      href={href}
      prefetch={false}
      aria-current={current ? 'page' : undefined}
      className={`inline-flex min-h-11 items-center whitespace-nowrap rounded-full px-3 py-1.5 text-sm transition active:scale-95 ${
        current ? 'bg-[var(--card)] font-medium' : 'text-white/70'
      }`}
    >
      {children}
    </Link>
  )
}

function WeekView({
  week,
  postsByDay,
  clockNow,
  onOpenPost,
}: {
  week: string
  postsByDay: Map<string, MetricoolPost[]>
  clockNow: Date
  onOpenPost: (post: MetricoolPost) => void
}) {
  const today = viennaTodayKey()
  const days = weekDateKeys(week)
  return (
    <div aria-label={`Wochenkalender ${formatWeekRange(week)}`}>
      <div className="hidden gap-2 lg:grid lg:grid-cols-7">
        {days.map((day, index) => (
          <WeekColumn
            key={day}
            day={day}
            weekday={WEEKDAYS[index]}
            today={day === today}
            posts={postsByDay.get(day) ?? []}
            clockNow={clockNow}
            onOpenPost={onOpenPost}
          />
        ))}
      </div>
      <div className="flex flex-col gap-4 lg:hidden">
        {days.map((day) => {
          const posts = postsByDay.get(day) ?? []
          if (posts.length === 0) return null
          return (
            <section key={day} aria-current={day === today ? 'date' : undefined}>
              <h3 className={`mb-2 text-base font-medium ${day === today ? 'text-white' : 'text-white/80'}`}>
                {day === today ? 'Heute' : formatCalendarDay(day)}
                {day === today ? <span className="ml-2 text-sm font-normal text-white/60">{formatCalendarDay(day)}</span> : null}
              </h3>
              <ul className="space-y-2">
                {posts.map((post) => (
                  <li key={postKey(post)}>
                    <VisualCard post={post} density="list" clockNow={clockNow} onOpen={onOpenPost} />
                  </li>
                ))}
              </ul>
            </section>
          )
        })}
      </div>
    </div>
  )
}

function WeekColumn({
  day,
  weekday,
  today,
  posts,
  clockNow,
  onOpenPost,
}: {
  day: string
  weekday: string
  today: boolean
  posts: MetricoolPost[]
  clockNow: Date
  onOpenPost: (post: MetricoolPost) => void
}) {
  return (
    <section
      aria-current={today ? 'date' : undefined}
      className={`flex min-w-0 flex-col gap-2 rounded-2xl p-2 ${
        today ? 'bg-white/10 ring-1 ring-white/25' : posts.length > 0 ? 'bg-[var(--card)]/70' : 'bg-transparent'
      }`}
    >
      <h3 className="flex items-baseline gap-1 px-0.5">
        <span className="text-[10px] uppercase tracking-wide text-white/45">{weekday}</span>
        <span className={`text-sm ${today ? 'font-medium' : 'text-white/80'}`}>{Number(day.slice(8))}</span>
        {today ? <span className="text-[10px] text-white/60">Heute</span> : null}
      </h3>
      {posts.length > 0 ? (
        <ul className="flex flex-col gap-2">
          {posts.map((post) => (
            <li key={postKey(post)}>
              <VisualCard post={post} density="week" clockNow={clockNow} onOpen={onOpenPost} />
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  )
}

function MonthGrid({
  month,
  postsByDay,
  clockNow,
  onOpenPost,
  onOpenDay,
}: {
  month: string
  postsByDay: Map<string, MetricoolPost[]>
  clockNow: Date
  onOpenPost: (post: MetricoolPost) => void
  onOpenDay: (day: string, posts: MetricoolPost[]) => void
}) {
  const today = viennaTodayKey()
  const cells = buildMonthGrid(month)

  return (
    <div aria-label={`Monatskalender ${formatMonthLabel(month)}`}>
      <div className="mb-1 grid grid-cols-7 gap-1 text-center text-[10px] uppercase tracking-wide text-white/45 sm:text-xs">
        {WEEKDAYS.map((day) => (
          <div key={day}>{day}</div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {cells.map((cell) => {
          const posts = cell.inMonth ? (postsByDay.get(cell.date) ?? []) : []
          const dayNumber = Number(cell.date.slice(8))
          if (!cell.inMonth) {
            return (
              <div key={cell.date} className="py-1 text-center text-[11px] text-white/25 sm:text-sm">
                {dayNumber}
              </div>
            )
          }
          const visible = posts.slice(0, MONTH_CARD_LIMIT)
          const hidden = posts.length - visible.length
          return (
            <div
              key={cell.date}
              className={`min-w-0 overflow-hidden rounded-xl p-1 ${
                cell.date === today ? 'bg-white/10 ring-1 ring-white/30' : posts.length > 0 ? 'bg-[var(--card)]/40' : ''
              }`}
            >
              <p className="mb-1 text-center text-[11px] font-medium sm:text-left sm:px-0.5 sm:text-xs">{dayNumber}</p>
              {visible.length > 0 ? (
                <ul className="flex flex-col gap-1">
                  {visible.map((post) => (
                    <li key={postKey(post)}>
                      <VisualCard post={post} density="month" clockNow={clockNow} onOpen={onOpenPost} />
                    </li>
                  ))}
                </ul>
              ) : null}
              {hidden > 0 ? (
                <button
                  type="button"
                  onClick={() => onOpenDay(cell.date, posts)}
                  className="mt-1 w-full rounded-full bg-white/10 px-1 py-1 text-[10px] text-white/80 transition hover:bg-white/15"
                >
                  +{hidden} weitere
                </button>
              ) : null}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function PostList({
  posts,
  month,
  clockNow,
  onOpenPost,
}: {
  posts: MetricoolPost[]
  month: string
  clockNow: Date
  onOpenPost: (post: MetricoolPost) => void
}) {
  const today = viennaTodayKey(clockNow.getTime() === 0 ? new Date() : clockNow)
  const [sort, setSort] = useState<ListSortMode>('aktuell')
  const [aboveLevel, setAboveLevel] = useState<0 | 1 | 2>(0)
  const [belowLevel, setBelowLevel] = useState<0 | 1 | 2>(0)
  const anchorRef = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const pendingAnchorTop = useRef<number | null>(null)
  const plan = useMemo(() => buildCalendarListPlan(posts, clockNow, sort, month), [posts, clockNow, sort, month])
  const postStamp = `${month}:${posts.map((post) => post.id).join('|')}`
  const [seenStamp, setSeenStamp] = useState(postStamp)
  if (seenStamp !== postStamp) {
    setSeenStamp(postStamp)
    setAboveLevel(0)
    setBelowLevel(0)
  }

  useLayoutEffect(() => {
    const previousTop = pendingAnchorTop.current
    const anchor = anchorRef.current
    if (previousTop == null || !anchor) return
    pendingAnchorTop.current = null
    keepAnchorInPlace(anchor, previousTop, listRef.current)
  }, [aboveLevel, belowLevel, sort])

  useLayoutEffect(() => {
    if (listRef.current) listRef.current.style.paddingBottom = ''
  }, [postStamp])

  function rememberAnchor() {
    const anchor = anchorRef.current
    pendingAnchorTop.current = anchor ? anchor.getBoundingClientRect().top : null
  }

  function revealAbove() {
    rememberAnchor()
    setAboveLevel((level) => {
      if (level === 0) return 1
      if (level === 1 && plan.aboveOlderDays.length > 0) return 2
      return level
    })
  }

  function revealBelow() {
    rememberAnchor()
    setBelowLevel((level) => {
      if (level === 0) return 1
      if (level === 1 && plan.belowOlderDays.length > 0) return 2
      return level
    })
  }

  const aboveDays =
    aboveLevel === 0
      ? []
      : aboveLevel === 1
        ? plan.aboveRecentDays
        : [...plan.aboveOlderDays, ...plan.aboveRecentDays]
  const belowDays =
    belowLevel === 0
      ? []
      : belowLevel === 1
        ? plan.belowRecentDays
        : [...plan.belowRecentDays, ...plan.belowOlderDays]
  const canRevealAbove =
    plan.aboveRecentDays.length > 0 || plan.aboveOlderDays.length > 0
      ? aboveLevel === 0 || (aboveLevel === 1 && plan.aboveOlderDays.length > 0)
      : false
  const canRevealBelow =
    plan.belowRecentDays.length > 0 || plan.belowOlderDays.length > 0
      ? belowLevel === 0 || (belowLevel === 1 && plan.belowOlderDays.length > 0)
      : false
  const aboveLabel =
    sort === 'datum'
      ? 'Spätere Beiträge anzeigen'
      : aboveLevel === 0
        ? 'Frühere Beiträge anzeigen'
        : 'Ältere Beiträge anzeigen'
  const belowLabel = belowLevel === 0 ? 'Frühere Beiträge anzeigen' : 'Ältere Beiträge anzeigen'
  const focusDay = plan.leadDays[0]?.day ?? null
  const hasUpcoming = plan.leadDays.length > 0 || plan.followDays.length > 0

  return (
    <div ref={listRef} className="space-y-4" style={{ overflowAnchor: 'none' }}>
      <div className="flex justify-end">
        <button
          type="button"
          aria-pressed={sort === 'datum'}
          onClick={() => {
            rememberAnchor()
            setAboveLevel(0)
            setBelowLevel(0)
            setSort((current) => (current === 'aktuell' ? 'datum' : 'aktuell'))
          }}
          className="inline-flex min-h-11 items-center rounded-full border border-[var(--hairline)] bg-[var(--field)] px-4 text-sm text-white transition active:scale-95"
        >
          {sort === 'aktuell' ? 'Nach Datum' : 'Aktuelles zuerst'}
        </button>
      </div>

      {canRevealAbove ? (
        <button
          type="button"
          aria-expanded={aboveLevel > 0}
          onClick={revealAbove}
          className="flex min-h-11 w-full items-center justify-center rounded-full border border-[var(--hairline)] bg-[var(--card)] px-4 text-sm text-white/85 transition active:scale-95"
        >
          {aboveLabel}
        </button>
      ) : null}

      {aboveDays.length > 0 ? (
        <ListDaySections
          days={aboveDays}
          today={today}
          focusDay={null}
          clockNow={clockNow}
          onOpenPost={onOpenPost}
          dateHeadings={sort === 'aktuell'}
        />
      ) : null}

      <div ref={anchorRef} data-list-anchor="">
        {!hasUpcoming ? (
          <Notice>
            {month === viennaMonthKey(clockNow.getTime() === 0 ? new Date() : clockNow)
              ? 'Keine anstehenden Beiträge. Veröffentlichte Beiträge bleiben auf Wunsch erreichbar.'
              : 'In diesem Monat stehen keine Beiträge mehr an. Veröffentlichte Beiträge bleiben auf Wunsch erreichbar.'}
          </Notice>
        ) : (
          <ListDaySections
            days={[...plan.leadDays, ...plan.followDays]}
            today={today}
            focusDay={focusDay}
            clockNow={clockNow}
            onOpenPost={onOpenPost}
          />
        )}
      </div>

      {belowDays.length > 0 ? (
        <ListDaySections
          days={belowDays}
          today={today}
          focusDay={null}
          clockNow={clockNow}
          onOpenPost={onOpenPost}
          dateHeadings
        />
      ) : null}

      {canRevealBelow ? (
        <button
          type="button"
          aria-expanded={belowLevel > 0}
          onClick={revealBelow}
          className="flex min-h-11 w-full items-center justify-center rounded-full border border-[var(--hairline)] bg-[var(--card)] px-4 text-sm text-white/85 transition active:scale-95"
        >
          {belowLabel}
        </button>
      ) : null}
    </div>
  )
}

function ListDaySections({
  days,
  today,
  focusDay,
  clockNow,
  onOpenPost,
  dateHeadings = false,
}: {
  days: CalendarListDay[]
  today: string
  focusDay: string | null
  clockNow: Date
  onOpenPost: (post: MetricoolPost) => void
  dateHeadings?: boolean
}) {
  return (
    <div className="space-y-6">
      {days.map((entry) => {
        const prominent = entry.day === focusDay
        const heading =
          !dateHeadings && entry.day === today ? 'Heute' : prominent ? 'Als Nächstes' : formatCalendarDay(entry.day)
        return (
          <section
            key={entry.day}
            className={prominent ? 'rounded-3xl bg-white/10 p-3 ring-1 ring-white/15 sm:p-4' : undefined}
          >
            <h2 className={`mb-2 ${prominent ? 'text-lg font-medium' : 'text-sm font-medium text-white/75'}`}>
              {heading}
              {prominent ? (
                <span className="ml-2 text-sm font-normal text-white/60">{formatCalendarDay(entry.day)}</span>
              ) : null}
            </h2>
            <ul className="space-y-2">
              {entry.posts.map((post) => (
                <li key={postKey(post)}>
                  <VisualCard post={post} density="list" clockNow={clockNow} onOpen={onOpenPost} />
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </div>
  )
}

function keepAnchorInPlace(anchor: HTMLElement, previousTop: number, list: HTMLElement | null) {
  let active = true
  const stop = () => {
    active = false
  }
  if (list) list.style.paddingBottom = ''
  const adjust = () => {
    if (!active || !anchor.isConnected) return
    const nextTop = anchor.getBoundingClientRect().top
    const delta = nextTop - previousTop
    if (Math.abs(delta) <= 0.5) return
    // Kurze Seiten mit Mindesthöhe lassen sich sonst nicht weit genug scrollen.
    const maxScroll = document.documentElement.scrollHeight - window.innerHeight
    const target = window.scrollY + delta
    if (list && target > maxScroll + 0.5) {
      const currentPad = Number.parseFloat(list.style.paddingBottom || '0') || 0
      list.style.paddingBottom = `${currentPad + (target - maxScroll)}px`
    }
    window.scrollBy(0, delta)
  }
  adjust()
  window.requestAnimationFrame(() => {
    adjust()
    window.requestAnimationFrame(adjust)
  })
  // iOS Safari hat oft kein Scroll-Anchoring; Layout und Bildhöhen können nachziehen.
  window.setTimeout(adjust, 0)
  window.setTimeout(adjust, 50)
  window.setTimeout(adjust, 160)
  const started = performance.now()
  const observer = new ResizeObserver(() => {
    if (performance.now() - started > 900) {
      observer.disconnect()
      return
    }
    adjust()
  })
  observer.observe(document.documentElement)
  if (anchor.parentElement) observer.observe(anchor.parentElement)
  window.addEventListener('wheel', stop, { passive: true, once: true })
  window.addEventListener('touchmove', stop, { passive: true, once: true })
  window.setTimeout(() => {
    observer.disconnect()
    window.removeEventListener('wheel', stop)
    window.removeEventListener('touchmove', stop)
    active = false
  }, 900)
}

function VisualCard({
  post,
  density,
  clockNow,
  onOpen,
}: {
  post: MetricoolPost
  density: 'month' | 'week' | 'list'
  clockNow: Date
  onOpen: (post: MetricoolPost) => void
}) {
  const { approvals } = useApprovals()
  const approval = approvals[postApprovalKey(post)]
  const review = postCardPresentation(approval, post, clockNow)
  const published = review.published
  const format = postFormat(post)
  const time = formatViennaTime(post.dateTime)
  const caption = post.text.trim()
  const auto = autoCardLabel(post, density === 'month')
  const label = [
    time && `${time} Uhr`,
    review.label,
    auto,
    post.isAiGenerated ? 'KI' : null,
    format.label,
    caption.slice(0, 90),
  ]
    .filter(Boolean)
    .join(', ')
  const timeClass = published ? 'text-white/35' : 'text-white/80'
  const captionClass = published ? 'text-white/30' : 'text-white/60'

  if (density === 'month') {
    return (
      <button
        type="button"
        onClick={() => onOpen(post)}
        aria-label={label}
        className={`flex w-full min-w-0 flex-col overflow-hidden rounded-lg text-left transition hover:brightness-110 active:scale-[0.99] sm:flex-row sm:items-center sm:gap-1 sm:p-1 ${
          published
            ? 'border border-dashed border-white/12 bg-[#12110d] opacity-70'
            : `border-l-2 bg-black/25 ${review.bar}`
        }`}
      >
        <Thumb post={post} ratio="square" muted={published} className="mx-auto w-11 shrink-0 sm:mx-0 sm:w-12" />
        <span className="min-w-0 flex-1 px-1 py-0.5 sm:px-0">
          <span className={`flex items-center gap-1 text-[9px] sm:text-[10px] ${timeClass}`}>
            <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${review.dot}`} aria-hidden="true" />
            <span className="truncate">{time}</span>
            <ChannelMarks post={post} limit={1} muted={published} />
          </span>
          <span className="mt-0.5 flex flex-wrap items-center gap-1">
            <ReviewChip review={review} compact />
            <QuietMarks auto={auto} ai={post.isAiGenerated === true} />
          </span>
          {caption ? (
            <span className={`mt-0.5 hidden text-[10px] leading-tight sm:line-clamp-2 ${captionClass}`}>{caption}</span>
          ) : null}
        </span>
      </button>
    )
  }

  if (density === 'week') {
    return (
      <button
        type="button"
        onClick={() => onOpen(post)}
        aria-label={label}
        className={`flex w-full min-w-0 flex-col overflow-hidden rounded-xl text-left transition hover:brightness-110 active:scale-[0.99] ${
          published
            ? 'border border-dashed border-white/12 bg-[#12110d] opacity-70'
            : `border-l-2 bg-black/25 ${review.bar}`
        }`}
      >
        <Thumb post={post} ratio="portrait" muted={published} />
        <span className={`flex flex-wrap items-center gap-1 px-1.5 pt-1 text-[11px] ${published ? 'text-white/35' : 'text-white/85'}`}>
          <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${review.dot}`} aria-hidden="true" />
          <span>{time}</span>
          <ChannelMarks post={post} muted={published} />
          <QuietMarks auto={auto} ai={post.isAiGenerated === true} />
        </span>
        <span className="px-1.5 pt-1">
          <ReviewChip review={review} />
        </span>
        {caption ? (
          <span className={`line-clamp-2 px-1.5 pb-1.5 pt-0.5 text-[11px] leading-snug ${published ? 'text-white/30' : 'text-white/70'}`}>
            {caption}
          </span>
        ) : null}
      </button>
    )
  }

  return (
    <button
      type="button"
      onClick={() => onOpen(post)}
      aria-label={label}
      className={`flex w-full gap-3 rounded-2xl p-2.5 text-left transition hover:brightness-110 active:scale-[0.99] ${
        published
          ? 'border border-dashed border-white/12 bg-[#14130f] opacity-75'
          : `border-l-2 bg-[var(--card)] ${review.bar}`
      }`}
    >
      <Thumb post={post} ratio="portrait" muted={published} className="w-[4.75rem] shrink-0 rounded-xl" />
      <span className="min-w-0 flex-1 py-0.5">
        <span className="flex items-start justify-between gap-2">
          <span className={`flex min-w-0 flex-wrap items-center gap-2 text-sm ${published ? 'text-white/40' : ''}`}>
            <span className={`h-1.5 w-1.5 rounded-full ${review.dot}`} aria-hidden="true" />
            {time} Uhr
            <QuietMarks auto={auto} ai={post.isAiGenerated === true} />
          </span>
          <ReviewChip review={review} />
        </span>
        <span className="mt-1.5 flex">
          <ChannelMarks post={post} muted={published} />
        </span>
        {caption ? (
          <span className={`mt-1 line-clamp-2 text-sm leading-snug ${published ? 'text-white/35' : 'text-white/75'}`}>{caption}</span>
        ) : null}
      </span>
    </button>
  )
}

function ReviewChip({
  review,
  compact = false,
}: {
  review: ReturnType<typeof postCardPresentation>
  compact?: boolean
}) {
  const published = review.kind === 'published'
  const marked = review.kind === 'approved'
  return (
    <span
      className={`inline-flex max-w-full shrink-0 items-center gap-1 truncate leading-tight ${
        published
          ? 'rounded-md px-1.5 py-0.5 text-[10px] font-semibold tracking-wide'
          : 'rounded-full px-1.5 py-0.5 text-[10px] font-medium'
      } ${review.pill}`}
    >
      {marked ? <span aria-hidden="true">✓</span> : null}
      <span className="truncate">{compact ? review.short : review.label}</span>
    </span>
  )
}

function QuietMarks({ auto, ai }: { auto: string | null; ai: boolean }) {
  if (!auto && !ai) return null
  return (
    <span className="inline-flex items-center gap-1 text-[9px] font-medium tracking-wide text-white/45">
      {auto ? <span>{auto}</span> : null}
      {ai ? <span className="rounded border border-[var(--hairline)] px-1 text-white">KI</span> : null}
    </span>
  )
}

function Thumb({
  post,
  ratio,
  className,
  muted = false,
}: {
  post: MetricoolPost
  ratio: 'square' | 'portrait'
  className?: string
  muted?: boolean
}) {
  const image = previewImage(post.media)
  const video = post.media.find((url) => isVideoUrl(url))
  const format = postFormat(post)
  const [failed, setFailed] = useState(false)
  const ratioClass = ratio === 'portrait' ? 'aspect-[4/5]' : 'aspect-square'
  const mediaClass = muted
    ? 'max-h-full max-w-full object-contain opacity-40 grayscale'
    : 'max-h-full max-w-full object-contain'

  return (
    <span className={`relative flex items-center justify-center overflow-hidden bg-[#3a3830] ${ratioClass} ${className ?? ''}`}>
      {image && !failed ? (
        // Beliebige https-Hosts von Metricool; next/image bräuchte eine feste Hostliste.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={image}
          alt=""
          referrerPolicy="no-referrer"
          className={mediaClass}
          onError={() => setFailed(true)}
        />
      ) : video && !failed ? (
        <video
          muted
          playsInline
          preload="metadata"
          src={video}
          className={mediaClass}
          onError={() => setFailed(true)}
        />
      ) : (
        <span className={`flex h-full w-full items-center justify-center ${muted ? 'text-white/20' : 'text-white/35'}`}>
          {ratio === 'portrait' ? <FormatGlyph id={format.id} large /> : null}
        </span>
      )}
      <span
        className={`absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-md shadow-sm ${
          muted ? 'bg-black/40 text-white/55' : 'bg-black/55 text-white'
        }`}
      >
        <FormatGlyph id={format.id} />
      </span>
    </span>
  )
}

function ChannelMarks({ post, limit = 2, muted = false }: { post: MetricoolPost; limit?: number; muted?: boolean }) {
  const unique = [...new Set(post.networks)]
  const networks = unique.slice(0, limit)
  const extra = unique.length - networks.length
  if (networks.length === 0) return null
  return (
    <span className="inline-flex min-w-0 items-center gap-1">
      {networks.map((network) => {
        const meta = networkMeta(network)
        return (
          <span
            key={network}
            title={meta.label}
            className={`inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[8px] font-medium tracking-tight ${
              muted ? 'bg-white/5 text-white/45' : 'bg-white/10 text-white/80'
            }`}
          >
            {meta.short}
          </span>
        )
      })}
      {extra > 0 ? <span className={`text-[9px] ${muted ? 'text-white/30' : 'text-white/50'}`}>+{extra}</span> : null}
    </span>
  )
}

function DetailDrawer({
  state,
  clockNow,
  onClose,
  onOpenPost,
  onBack,
}: {
  state: DrawerState
  clockNow: Date
  onClose: () => void
  onOpenPost: (post: MetricoolPost, back?: DayBundle) => void
  onBack: (day: DayBundle) => void
}) {
  const titleId = useId()
  const closeRef = useRef<HTMLButtonElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const post = state.kind === 'post' ? state.post : null

  useEffect(() => {
    closeRef.current?.focus()
    scrollRef.current?.scrollTo({ top: 0 })
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose, state])

  useEffect(() => {
    const scrollY = window.scrollY
    const { body, documentElement: html } = document
    const previous = {
      position: body.style.position,
      top: body.style.top,
      left: body.style.left,
      right: body.style.right,
      width: body.style.width,
      overflow: body.style.overflow,
      htmlOverflow: html.style.overflow,
    }
    body.style.position = 'fixed'
    body.style.top = `-${scrollY}px`
    body.style.left = '0'
    body.style.right = '0'
    body.style.width = '100%'
    body.style.overflow = 'hidden'
    html.style.overflow = 'hidden'
    return () => {
      body.style.position = previous.position
      body.style.top = previous.top
      body.style.left = previous.left
      body.style.right = previous.right
      body.style.width = previous.width
      body.style.overflow = previous.overflow
      html.style.overflow = previous.htmlOverflow
      window.scrollTo(0, scrollY)
    }
  }, [])

  const title =
    state.kind === 'day'
      ? formatCalendarDay(state.day)
      : formatCalendarDay(viennaDateKey(state.post.dateTime))

  return createPortal(
    <div className="fixed inset-x-0 top-0 z-[80] h-dvh max-h-dvh overscroll-none">
      <button type="button" aria-label="Schließen" className="absolute inset-0 bg-black/55" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="absolute inset-x-0 bottom-0 flex h-[min(92dvh,calc(100%-env(safe-area-inset-top,0px)))] max-h-[calc(100%-env(safe-area-inset-top,0px))] min-h-0 flex-col overflow-hidden rounded-t-3xl border-t border-[var(--hairline)] bg-[var(--card)] pb-[calc(1rem+env(safe-area-inset-bottom,0px))] shadow-2xl md:inset-y-0 md:left-auto md:right-0 md:h-full md:max-h-none md:w-[28rem] md:rounded-none md:border-l md:border-[var(--hairline)] md:pb-0"
      >
        <div className="flex shrink-0 items-start justify-between gap-3 px-4 pb-2 pt-4 sm:px-5">
          <div className="min-w-0">
            <p id={titleId} className="text-base font-medium">
              {title}
            </p>
            {post ? (
              <p className="text-sm text-white/65">
                {formatViennaTime(post.dateTime)} Uhr · Europe/Vienna
              </p>
            ) : (
              <p className="text-sm text-white/65">
                {state.kind === 'day' ? `${state.posts.length} ${state.posts.length === 1 ? 'Beitrag' : 'Beiträge'}` : ''}
              </p>
            )}
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            className="relative z-10 shrink-0 rounded-full bg-black/25 px-3 py-1.5 text-sm transition active:scale-95"
          >
            Schließen
          </button>
        </div>
        <div
          ref={scrollRef}
          data-drawer-scroll
          className="h-0 min-h-0 flex-1 basis-0 overflow-y-auto overscroll-y-contain px-4 pb-[max(2rem,env(safe-area-inset-bottom,0px))] sm:px-5"
        >
          {state.kind === 'day' ? (
            <ul className="space-y-2">
              {state.posts.map((item) => (
                <li key={postKey(item)}>
                  <VisualCard
                    post={item}
                    density="list"
                    clockNow={clockNow}
                    onOpen={(next) => onOpenPost(next, { day: state.day, posts: state.posts })}
                  />
                </li>
              ))}
            </ul>
          ) : (
            <PostDetail
              post={state.post}
              clockNow={clockNow}
              onBack={state.back ? () => onBack(state.back as DayBundle) : null}
            />
          )}
        </div>
      </div>
    </div>,
    document.body,
  )
}

function PostDetail({
  post,
  clockNow,
  onBack,
}: {
  post: MetricoolPost
  clockNow: Date
  onBack: (() => void) | null
}) {
  const format = postFormat(post)
  const image = previewImage(post.media)
  const video = post.media.find((url) => isVideoUrl(url))
  const ai = aiText(post)
  const day = viennaDateKey(post.dateTime)
  const published = isPublishedPost(post, clockNow)
  return (
    <div className={published ? 'opacity-80' : undefined}>
      {onBack ? (
        <button type="button" onClick={onBack} className="mb-3 text-sm text-white/70 underline underline-offset-2">
          ← Alle Beiträge des Tages
        </button>
      ) : null}
      <PostMedia post={post} image={image} video={video ?? null} muted={published} />
      <p className={`mt-4 whitespace-pre-wrap break-words text-sm leading-relaxed ${published ? 'text-white/55' : ''}`}>
        {post.text.trim() || 'Ohne Text'}
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {published ? (
          <span className="inline-flex items-center rounded-md bg-[#3f3e38] px-2.5 py-1 text-[11px] font-semibold tracking-wide text-[#d8d6cc]">
            Veröffentlicht
          </span>
        ) : (
          <MetaPill>{post.status}</MetaPill>
        )}
        <MetaPill>{publishText(post)}</MetaPill>
        <MetaPill tone={ai.tone}>{ai.text}</MetaPill>
        {post.networks.map((network) => (
          <span key={network} className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-[11px] text-white/80">
            <span className={`h-1.5 w-1.5 rounded-full ${networkMeta(network).dot}`} aria-hidden="true" />
            {networkMeta(network).label}
          </span>
        ))}
        <span className="rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-medium">{format.label}</span>
        <MetaPill>{`${formatCalendarDay(day)} · ${formatViennaTime(post.dateTime)} Uhr`}</MetaPill>
      </div>
      {post.tags.length > 0 ? <p className="mt-3 text-xs text-white/55">Tags: {post.tags.join(', ')}</p> : null}
      <ApprovalPanel post={post} clockNow={clockNow} />
    </div>
  )
}

function MetaPill({ children, tone = 'neutral' }: { children: string; tone?: 'neutral' | 'on' | 'off' | 'unknown' }) {
  const toneClass =
    tone === 'on'
      ? 'border border-[var(--hairline)] bg-white/10 text-white'
      : tone === 'off' || tone === 'unknown'
        ? 'bg-white/5 text-white/55'
        : 'bg-white/10 text-white/85'
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-medium ${tone === 'unknown' ? 'italic' : ''} ${toneClass}`}>
      {children}
    </span>
  )
}

function ApprovalPanel({ post, clockNow }: { post: MetricoolPost; clockNow: Date }) {
  const { approvals, demo, save } = useApprovals()
  const approval = approvals[postApprovalKey(post)]
  const needsApproval = postNeedsClientApproval(post, clockNow)
  const review = needsApproval ? reviewPresentation(approval, post, clockNow) : null
  const approvalKey = `${post.id}:${approval?.status ?? ''}:${approval?.updatedAt ?? ''}:${approval?.comment ?? ''}`
  const [seenApproval, setSeenApproval] = useState(approvalKey)
  const [note, setNote] = useState(approval?.comment ?? '')
  const [rejecting, setRejecting] = useState(false)
  const [saving, setSaving] = useState<null | 'approve' | 'reject' | 'note' | 'reset'>(null)
  const [error, setError] = useState<string | null>(null)
  const noteRef = useRef<HTMLTextAreaElement>(null)
  const noteId = useId()
  const decided =
    approval?.status === 'approved' || approval?.status === 'rejected' || approval?.status === 'changes_requested'
  if (seenApproval !== approvalKey) {
    setSeenApproval(approvalKey)
    setNote(approval?.comment ?? '')
    setRejecting(false)
    setError(null)
  }

  async function commit(kind: 'approve' | 'reject' | 'note' | 'reset') {
    setSaving(kind)
    setError(null)
    const comment = note.trim() ? note.trim() : null
    const status: ApprovalStatus | null =
      kind === 'approve'
        ? 'approved'
        : kind === 'reject'
          ? comment
            ? 'changes_requested'
            : 'rejected'
          : kind === 'reset'
            ? 'pending'
            : null
    const result = await save({ postKey: postApprovalKey(post), status, comment })
    setSaving(null)
    if (!result.ok) {
      setError(result.error)
      return
    }
    setRejecting(false)
  }

  return (
    <section className="mt-5 rounded-2xl bg-black/20 p-3" aria-label={needsApproval ? 'Freigabe und Notizen' : 'Notizen'}>
      <h3 className="text-sm font-medium">{needsApproval ? 'Freigabe & Notizen' : 'Notizen'}</h3>
      {needsApproval && review ? (
        <p className="mt-2">
          <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ${review.pill}`}>
            <span className={`h-1.5 w-1.5 rounded-full ${review.dot}`} aria-hidden="true" />
            {review.label}
          </span>
        </p>
      ) : null}
      {needsApproval ? (
        approval ? (
          <p className="mt-2 text-xs text-white/70">
            {[approval.updatedByName, formatApprovalTime(approval.updatedAt)].filter(Boolean).join(' · ')}
          </p>
        ) : (
          <p className="mt-2 text-xs text-white/55">Noch keine Reaktion.</p>
        )
      ) : approval?.comment ? (
        <p className="mt-2 text-xs text-white/70">
          {[approval.updatedByName, formatApprovalTime(approval.updatedAt)].filter(Boolean).join(' · ')}
        </p>
      ) : null}
      {approval?.comment ? <p className="mt-2 whitespace-pre-wrap text-sm text-white/85">{approval.comment}</p> : null}
      {needsApproval ? (
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            disabled={saving !== null}
            onClick={() => commit('approve')}
            className="inline-flex min-h-11 items-center rounded-full bg-[var(--cta)] px-4 text-sm font-medium text-[var(--cta-text)] transition active:scale-95 disabled:opacity-60"
          >
            {saving === 'approve' ? 'Speichert…' : 'Freigeben'}
          </button>
          <button
            type="button"
            disabled={saving !== null}
            onClick={() => {
              setRejecting(true)
              noteRef.current?.focus()
            }}
            className="inline-flex min-h-11 items-center rounded-full border border-[var(--hairline)] px-4 text-sm font-medium text-white transition active:scale-95 disabled:opacity-60"
          >
            Ablehnen
          </button>
        </div>
      ) : null}
      {needsApproval && rejecting ? (
        <p className="mt-2 text-xs leading-relaxed text-amber-50/90">
          Optionaler Hinweis. Mit Text wird eine Änderung angefragt, ohne Text wird der Beitrag abgelehnt.
        </p>
      ) : null}
      <label className="mt-4 block text-xs font-medium text-white/70" htmlFor={noteId}>
        Notiz
      </label>
      <textarea
        ref={noteRef}
        id={noteId}
        value={note}
        maxLength={1000}
        rows={3}
        onChange={(event) => setNote(event.target.value)}
        placeholder="Hinweis für das AWG-Team"
        className="mt-1 w-full resize-y rounded-xl border border-white/10 bg-black/25 px-3 py-2 text-sm text-white outline-none placeholder:text-white/35"
      />
      <div className="mt-2 flex flex-wrap gap-2">
        {needsApproval && rejecting ? (
          <button
            type="button"
            disabled={saving !== null}
            onClick={() => commit('reject')}
            className="inline-flex min-h-11 items-center rounded-full border border-[var(--hairline)] px-4 text-sm font-medium text-white transition active:scale-95 disabled:opacity-60"
          >
            {saving === 'reject' ? 'Speichert…' : 'Ablehnung senden'}
          </button>
        ) : null}
        <button
          type="button"
          disabled={saving !== null}
          onClick={() => commit('note')}
          className="inline-flex min-h-11 items-center rounded-full bg-white/10 px-4 text-sm font-medium transition active:scale-95 disabled:opacity-60"
        >
          {saving === 'note' ? 'Speichert…' : 'Notiz speichern'}
        </button>
        {needsApproval && decided ? (
          <button
            type="button"
            disabled={saving !== null}
            onClick={() => commit('reset')}
            className="inline-flex min-h-11 items-center rounded-full px-3 text-sm text-white/70 underline disabled:opacity-60"
          >
            {saving === 'reset' ? 'Speichert…' : 'Zurücksetzen'}
          </button>
        ) : null}
      </div>
      {demo ? <p className="mt-3 text-[11px] text-white/50">Demo-Modus: wird nicht gespeichert.</p> : null}
      {error ? (
        <p className="mt-2 text-sm text-rose-100" role="alert">
          {error}
        </p>
      ) : null}
    </section>
  )
}

function PostMedia({
  post,
  image,
  video,
  muted = false,
}: {
  post: MetricoolPost
  image: string | null
  video: string | null
  muted?: boolean
}) {
  if (post.media.length > 1) return <MediaGallery media={post.media} muted={muted} />
  return <HeroMedia post={post} image={image} video={video} muted={muted} />
}

function MediaGallery({ media, muted = false }: { media: string[]; muted?: boolean }) {
  const scrollerRef = useRef<HTMLDivElement>(null)
  const [index, setIndex] = useState(0)
  const count = media.length

  function readIndex(el: HTMLDivElement) {
    const width = el.clientWidth
    if (width <= 0) return 0
    return Math.max(0, Math.min(count - 1, Math.round(el.scrollLeft / width)))
  }

  function scrollToIndex(next: number) {
    const el = scrollerRef.current
    if (!el || el.clientWidth <= 0) return
    const clamped = Math.max(0, Math.min(count - 1, next))
    el.scrollTo({ left: clamped * el.clientWidth, behavior: 'smooth' })
    setIndex(clamped)
  }

  return (
    <div className="relative">
      <div
        ref={scrollerRef}
        data-media-gallery
        role="region"
        aria-roledescription="Karussell"
        aria-label={`Bild ${index + 1} von ${count}`}
        onScroll={(event) => {
          const next = readIndex(event.currentTarget)
          setIndex((current) => (current === next ? current : next))
        }}
        className="flex w-full snap-x snap-mandatory touch-pan-x overflow-x-auto overflow-y-hidden overscroll-x-contain rounded-2xl [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {media.map((url, slide) => (
          <div key={`${slide}:${url}`} className="w-full min-w-0 max-w-full shrink-0 grow-0 basis-full snap-start overflow-hidden">
            <GallerySlide url={url} muted={muted} />
          </div>
        ))}
      </div>
      <span className="pointer-events-none absolute right-2.5 top-2.5 rounded-full bg-black/60 px-2 py-0.5 text-[11px] font-medium tabular-nums text-white">
        {index + 1} / {count}
      </span>
      <span className="sr-only" aria-live="polite">
        {`Bild ${index + 1} von ${count}`}
      </span>
      <GalleryButton label="Vorheriges Bild" className="left-2" disabled={index === 0} onClick={() => scrollToIndex(index - 1)}>
        ‹
      </GalleryButton>
      <GalleryButton label="Nächstes Bild" className="right-2" disabled={index === count - 1} onClick={() => scrollToIndex(index + 1)}>
        ›
      </GalleryButton>
    </div>
  )
}

function GalleryButton({
  label,
  className,
  disabled,
  onClick,
  children,
}: {
  label: string
  className: string
  disabled: boolean
  onClick: () => void
  children: string
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={`absolute top-1/2 z-10 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/45 text-lg text-white transition hover:bg-black/60 disabled:opacity-30 md:flex ${className}`}
    >
      {children}
    </button>
  )
}

function GallerySlide({ url, muted = false }: { url: string; muted?: boolean }) {
  const [failed, setFailed] = useState(false)
  const frame = 'flex h-[45dvh] w-full items-center justify-center md:h-[min(70vh,36rem)]'
  const mediaClass = muted ? 'max-h-full max-w-full object-contain opacity-45 grayscale' : 'max-h-full max-w-full object-contain'
  if (failed) {
    return <div className={`${frame} bg-[#3a3830] text-white/35`} />
  }
  if (isVideoUrl(url)) {
    return (
      <div className={`${frame} bg-black`}>
        <video
          controls
          preload="metadata"
          src={url}
          className={mediaClass}
          onError={() => setFailed(true)}
        />
      </div>
    )
  }
  return (
    <div className={`${frame} bg-[#3a3830]`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={url}
        alt=""
        draggable={false}
        referrerPolicy="no-referrer"
        className={mediaClass}
        onError={() => setFailed(true)}
      />
    </div>
  )
}

function HeroMedia({
  post,
  image,
  video,
  muted = false,
}: {
  post: MetricoolPost
  image: string | null
  video: string | null
  muted?: boolean
}) {
  const [failed, setFailed] = useState(false)
  const format = postFormat(post)
  const mediaClass = muted
    ? 'max-h-[45dvh] w-auto max-w-full object-contain opacity-45 grayscale md:max-h-[70vh]'
    : 'max-h-[45dvh] w-auto max-w-full object-contain md:max-h-[70vh]'
  if (image && !failed) {
    return (
      <div className="flex max-h-[45dvh] w-full items-center justify-center overflow-hidden rounded-2xl bg-[#3a3830] md:max-h-[70vh]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={image}
          alt=""
          referrerPolicy="no-referrer"
          className={mediaClass}
          onError={() => setFailed(true)}
        />
      </div>
    )
  }
  if (video && !failed) {
    return (
      <div className="flex max-h-[45dvh] w-full items-center justify-center overflow-hidden rounded-2xl bg-black md:max-h-[70vh]">
        <video
          controls
          preload="metadata"
          src={video}
          className={mediaClass}
          onError={() => setFailed(true)}
        />
      </div>
    )
  }
  return (
    <div className="flex min-h-[12rem] w-full items-center justify-center rounded-2xl bg-[#3a3830] text-white/35">
      <FormatGlyph id={format.id} large />
    </div>
  )
}

function FormatGlyph({ id, large = false }: { id: PostFormatId; large?: boolean }) {
  const className = large ? 'h-8 w-8' : 'h-3 w-3'
  if (id === 'reel' || id === 'video') {
    return (
      <svg viewBox="0 0 12 12" className={className} aria-hidden="true">
        <path d="M4 2.4v7.2L10 6 4 2.4z" fill="currentColor" />
      </svg>
    )
  }
  if (id === 'story') {
    return (
      <svg viewBox="0 0 12 12" className={className} aria-hidden="true">
        <circle cx="6" cy="6" r="3.3" fill="none" stroke="currentColor" strokeWidth="1.3" />
        <circle cx="6" cy="6" r="1.15" fill="currentColor" />
      </svg>
    )
  }
  if (id === 'karussell') {
    return (
      <svg viewBox="0 0 12 12" className={className} aria-hidden="true">
        <rect x="1.1" y="3.3" width="6.4" height="6.4" rx="1" fill="none" stroke="currentColor" strokeWidth="1.2" />
        <path d="M4.2 3.2V2.4A1 1 0 0 1 5.2 1.4h5.2a1 1 0 0 1 1 1v5.2a1 1 0 0 1-1 1h-.8" fill="none" stroke="currentColor" strokeWidth="1.2" />
      </svg>
    )
  }
  return (
    <svg viewBox="0 0 12 12" className={className} aria-hidden="true">
      <rect x="1.4" y="2.2" width="9.2" height="7.6" rx="1.2" fill="none" stroke="currentColor" strokeWidth="1.2" />
      <path d="M2.2 8.3 4.5 6l1.7 1.5L8 5.8l1.8 2.5" fill="none" stroke="currentColor" strokeWidth="1.1" />
    </svg>
  )
}

function Notice({ children }: { children: React.ReactNode }) {
  return <div className="rounded-2xl bg-[var(--card)] px-4 py-4 text-sm leading-relaxed text-white/80">{children}</div>
}

function ConnectingNotice() {
  return (
    <Notice>
      Euer Redaktionskalender wird gerade von AWG verbunden. Sobald die Verbindung steht, siehst du hier die
      geplanten Beiträge.
    </Notice>
  )
}

function groupByDay(posts: MetricoolPost[]): Map<string, MetricoolPost[]> {
  const groups = new Map<string, MetricoolPost[]>()
  for (const post of posts) {
    const key = viennaDateKey(post.dateTime)
    const list = groups.get(key)
    if (list) list.push(post)
    else groups.set(key, [post])
  }
  return groups
}

function postKey(post: MetricoolPost): string {
  return postApprovalKey(post)
}

function initialApprovals(payload: ContentCalendarPayload): Record<string, ContentApproval> {
  return payload.demo ? seedDemoApprovals(payload.posts) : payload.approvals
}

function approvalSyncKey(payload: ContentCalendarPayload): string {
  if (payload.demo) return `demo:${payload.month}:${payload.posts.map((post) => post.id).join('|')}`
  const stamp = Object.keys(payload.approvals)
    .sort()
    .map((key) => {
      const item = payload.approvals[key]
      return `${key}:${item.status}:${item.updatedAt}:${item.comment ?? ''}`
    })
    .join('|')
  return `live:${payload.selectedCompanyId ?? ''}:${payload.month}:${stamp}`
}

function isApprovalPayload(value: unknown): value is ContentApproval {
  if (!value || typeof value !== 'object') return false
  const row = value as Partial<ContentApproval>
  return (
    typeof row.postKey === 'string' &&
    (row.status === 'pending' || row.status === 'approved' || row.status === 'changes_requested' || row.status === 'rejected') &&
    typeof row.updatedAt === 'string'
  )
}

function formatApprovalTime(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat('de-AT', {
    timeZone: 'Europe/Vienna',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}
