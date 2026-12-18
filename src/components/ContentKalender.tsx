'use client'

import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  buildMonthGrid,
  formatCalendarDay,
  formatMonthLabel,
  formatViennaTime,
  formatWeekRange,
  isVideoUrl,
  networkMeta,
  previewImage,
  shiftDateKey,
  shiftMonth,
  viennaDateKey,
  viennaMondayKey,
  viennaMonthKey,
  viennaTodayKey,
  weekDateKeys,
  weekForMonth,
  type MetricoolPost,
  type MetricoolPostStatus,
} from '@/lib/metricool-model'
import {
  contentKalenderHref,
  type CalendarAnsicht,
  type ContentCalendarPayload,
} from '@/lib/content-kalender-types'
import {
  channelLabel,
  channelsIn,
  filterPosts,
  postFormat,
  statusesIn,
  weekMetricLabel,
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
  const [drawer, setDrawer] = useState<DrawerState | null>(null)
  const closeDrawer = useCallback(() => setDrawer(null), [])
  const hint = hinweis && HINTS[hinweis] ? HINTS[hinweis] : null
  const showToolbar = payload.schemaReady && payload.linked && payload.configured && Boolean(payload.selectedCompanyId)
  const channels = useMemo(() => channelsIn(payload.posts), [payload.posts])
  const statuses = useMemo(() => statusesIn(payload.posts), [payload.posts])
  const activeChannel = channel !== 'alle' && channels.includes(channel) ? channel : 'alle'
  const activeStatus = status !== 'alle' && statuses.includes(status) ? status : 'alle'
  const filtered = filterPosts(payload.posts, activeChannel, activeStatus)
  const postsByDay = groupByDay(filtered)
  const filtersActive = activeChannel !== 'alle' || activeStatus !== 'alle'
  const adminPicker = payload.isStaff && !payload.preview && payload.companies.length > 0
  const clientPicker = !payload.isStaff && payload.companies.length > 1
  const metric = weekMetricLabel(payload.posts, ansicht, week, payload.month)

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
        filteredCount={filtered.length}
        filtersActive={filtersActive}
        channels={channels}
        statuses={statuses}
        channel={activeChannel}
        status={activeStatus}
        onChannel={setChannel}
        onStatus={setStatus}
        href={href}
        onOpenPost={(post) => openPost(post)}
        onOpenDay={openDay}
      />

      {drawer ? (
        <DetailDrawer
          state={drawer}
          onClose={closeDrawer}
          onOpenPost={(post, back) => openPost(post, back)}
          onBack={(day) => setDrawer({ kind: 'day', day: day.day, posts: day.posts })}
        />
      ) : null}
    </div>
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
  filteredCount,
  filtersActive,
  channels,
  statuses,
  channel,
  status,
  onChannel,
  onStatus,
  href,
  onOpenPost,
  onOpenDay,
}: {
  payload: ContentCalendarPayload
  ansicht: CalendarAnsicht
  week: string | null
  showToolbar: boolean
  postsByDay: Map<string, MetricoolPost[]>
  filteredCount: number
  filtersActive: boolean
  channels: string[]
  statuses: MetricoolPostStatus[]
  channel: string
  status: MetricoolPostStatus | 'alle'
  onChannel: (value: string) => void
  onStatus: (value: MetricoolPostStatus | 'alle') => void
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
          demo={payload.demo}
          channels={channels}
          statuses={statuses}
          channel={channel}
          status={status}
          onChannel={onChannel}
          onStatus={onStatus}
        />
      ) : null}

      {payload.error ? (
        <p className="mb-4 rounded-2xl bg-amber-300/15 px-4 py-3 text-sm text-amber-50" role="alert">
          {payload.error}
        </p>
      ) : null}

      {empty ? <Notice>{empty}</Notice> : null}

      {!empty && ansicht === 'liste' ? <PostList postsByDay={postsByDay} onOpenPost={onOpenPost} /> : null}

      {!empty && ansicht === 'woche' && week ? (
        <WeekView week={week} postsByDay={postsByDay} onOpenPost={onOpenPost} />
      ) : null}

      {!empty && ansicht === 'monat' ? (
        <MonthGrid month={payload.month} postsByDay={postsByDay} onOpenPost={onOpenPost} onOpenDay={onOpenDay} />
      ) : null}
    </div>
  )
}

function Toolbar({
  month,
  week,
  ansicht,
  href,
  demo,
  channels,
  statuses,
  channel,
  status,
  onChannel,
  onStatus,
}: {
  month: string
  week: string | null
  ansicht: CalendarAnsicht
  href: (patch: HrefPatch) => string
  demo: boolean
  channels: string[]
  statuses: MetricoolPostStatus[]
  channel: string
  status: MetricoolPostStatus | 'alle'
  onChannel: (value: string) => void
  onStatus: (value: MetricoolPostStatus | 'alle') => void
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
        {demo ? null : (
          <Link
            href={href({ refresh: true })}
            prefetch={false}
            className="inline-flex min-h-11 items-center rounded-full bg-[var(--field)] px-3 text-sm font-medium transition active:scale-95"
          >
            Aktualisieren
          </Link>
        )}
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
  children: string
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={`inline-flex h-9 items-center rounded-full px-3 text-sm transition active:scale-95 ${
        pressed ? 'bg-white/15 font-medium text-white' : 'bg-[var(--field)] text-white/70'
      }`}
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
  onOpenPost,
}: {
  week: string
  postsByDay: Map<string, MetricoolPost[]>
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
                    <VisualCard post={post} density="list" onOpen={onOpenPost} />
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
  onOpenPost,
}: {
  day: string
  weekday: string
  today: boolean
  posts: MetricoolPost[]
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
              <VisualCard post={post} density="week" onOpen={onOpenPost} />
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
  onOpenPost,
  onOpenDay,
}: {
  month: string
  postsByDay: Map<string, MetricoolPost[]>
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
                      <VisualCard post={post} density="month" onOpen={onOpenPost} />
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
  postsByDay,
  onOpenPost,
}: {
  postsByDay: Map<string, MetricoolPost[]>
  onOpenPost: (post: MetricoolPost) => void
}) {
  const today = viennaTodayKey()
  const days = [...postsByDay.keys()]
  const focus = days.includes(today) ? today : (days.find((day) => day > today) ?? null)

  return (
    <div className="space-y-6">
      {days.map((day) => {
        const posts = postsByDay.get(day) ?? []
        const prominent = day === focus
        const heading = day === today ? 'Heute' : prominent ? 'Als Nächstes' : formatCalendarDay(day)
        return (
          <section
            key={day}
            className={prominent ? 'rounded-3xl bg-white/10 p-3 ring-1 ring-white/15 sm:p-4' : undefined}
          >
            <h2 className={`mb-2 ${prominent ? 'text-lg font-medium' : 'text-sm font-medium text-white/75'}`}>
              {heading}
              {prominent ? <span className="ml-2 text-sm font-normal text-white/60">{formatCalendarDay(day)}</span> : null}
            </h2>
            <ul className="space-y-2">
              {posts.map((post) => (
                <li key={postKey(post)}>
                  <VisualCard post={post} density="list" onOpen={onOpenPost} />
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </div>
  )
}

function VisualCard({
  post,
  density,
  onOpen,
}: {
  post: MetricoolPost
  density: 'month' | 'week' | 'list'
  onOpen: (post: MetricoolPost) => void
}) {
  const tone = statusTone(post.status)
  const format = postFormat(post)
  const time = formatViennaTime(post.dateTime)
  const caption = post.text.trim()
  const label = [time && `${time} Uhr`, format.label, caption.slice(0, 90)].filter(Boolean).join(', ')

  if (density === 'month') {
    return (
      <button
        type="button"
        onClick={() => onOpen(post)}
        aria-label={label}
        className={`flex w-full min-w-0 flex-col overflow-hidden rounded-lg border-l-2 bg-black/25 text-left transition hover:brightness-110 active:scale-[0.99] sm:flex-row sm:items-center sm:gap-1 sm:p-1 ${tone.bar}`}
      >
        <Thumb post={post} ratio="square" className="mx-auto w-11 shrink-0 sm:mx-0 sm:w-12" />
        <span className="min-w-0 flex-1 px-1 py-0.5 sm:px-0">
          <span className="flex items-center gap-1 text-[9px] text-white/80 sm:text-[10px]">
            <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${tone.dot}`} aria-hidden="true" />
            <span className="truncate">{time}</span>
            <ChannelMarks post={post} limit={1} />
          </span>
          {caption ? <span className="mt-0.5 hidden text-[10px] leading-tight text-white/60 sm:line-clamp-2">{caption}</span> : null}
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
        className={`flex w-full min-w-0 flex-col overflow-hidden rounded-xl border-l-2 bg-black/25 text-left transition hover:brightness-110 active:scale-[0.99] ${tone.bar}`}
      >
        <Thumb post={post} ratio="portrait" />
        <span className="flex flex-wrap items-center gap-1 px-1.5 pt-1 text-[11px] text-white/85">
          <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${tone.dot}`} aria-hidden="true" />
          <span>{time}</span>
          <ChannelMarks post={post} />
        </span>
        {caption ? <span className="line-clamp-2 px-1.5 pb-1.5 pt-0.5 text-[11px] leading-snug text-white/70">{caption}</span> : null}
      </button>
    )
  }

  return (
    <button
      type="button"
      onClick={() => onOpen(post)}
      aria-label={label}
      className={`flex w-full gap-3 rounded-2xl border-l-2 bg-[var(--card)] p-2.5 text-left transition hover:brightness-110 active:scale-[0.99] ${tone.bar}`}
    >
      <Thumb post={post} ratio="portrait" className="w-[4.75rem] shrink-0 rounded-xl" />
      <span className="min-w-0 flex-1 py-0.5">
        <span className="flex items-start justify-between gap-2">
          <span className="flex items-center gap-2 text-sm">
            <span className={`h-1.5 w-1.5 rounded-full ${tone.dot}`} aria-hidden="true" />
            {time} Uhr
          </span>
          <StatusPill status={post.status} />
        </span>
        <span className="mt-1.5 flex">
          <ChannelMarks post={post} />
        </span>
        {caption ? <span className="mt-1 line-clamp-2 text-sm leading-snug text-white/75">{caption}</span> : null}
      </span>
    </button>
  )
}

function Thumb({
  post,
  ratio,
  className,
}: {
  post: MetricoolPost
  ratio: 'square' | 'portrait'
  className?: string
}) {
  const image = previewImage(post.media)
  const format = postFormat(post)
  const [failed, setFailed] = useState(false)
  const ratioClass = ratio === 'portrait' ? 'aspect-[4/5]' : 'aspect-square'

  return (
    <span className={`relative block overflow-hidden bg-[#3a3830] ${ratioClass} ${className ?? ''}`}>
      {image && !failed ? (
        // Beliebige https-Hosts von Metricool; next/image bräuchte eine feste Hostliste.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={image}
          alt=""
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover"
          onError={() => setFailed(true)}
        />
      ) : (
        <span className="flex h-full w-full items-center justify-center text-white/35">
          {ratio === 'portrait' ? <FormatGlyph id={format.id} large /> : null}
        </span>
      )}
      <span className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-md bg-black/55 text-white shadow-sm">
        <FormatGlyph id={format.id} />
      </span>
    </span>
  )
}

function ChannelMarks({ post, limit = 2 }: { post: MetricoolPost; limit?: number }) {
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
            className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-white/10 px-1 text-[8px] font-medium tracking-tight text-white/80"
          >
            {meta.short}
          </span>
        )
      })}
      {extra > 0 ? <span className="text-[9px] text-white/50">+{extra}</span> : null}
    </span>
  )
}

function DetailDrawer({
  state,
  onClose,
  onOpenPost,
  onBack,
}: {
  state: DrawerState
  onClose: () => void
  onOpenPost: (post: MetricoolPost, back?: DayBundle) => void
  onBack: (day: DayBundle) => void
}) {
  const titleId = useId()
  const closeRef = useRef<HTMLButtonElement>(null)
  const post = state.kind === 'post' ? state.post : null

  useEffect(() => {
    closeRef.current?.focus()
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = previous
    }
  }, [onClose, state])

  const title =
    state.kind === 'day'
      ? formatCalendarDay(state.day)
      : formatCalendarDay(viennaDateKey(state.post.dateTime))

  return createPortal(
    <div className="fixed inset-0 z-[80]">
      <button type="button" aria-label="Schließen" className="absolute inset-0 bg-black/55" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="absolute inset-x-0 bottom-0 flex max-h-[92vh] flex-col overflow-hidden rounded-t-3xl bg-[#6f6c5a] shadow-2xl md:inset-y-0 md:left-auto md:right-0 md:max-h-none md:w-[28rem] md:rounded-none md:border-l md:border-white/10"
      >
        <div className="flex items-start justify-between gap-3 px-4 pb-2 pt-4 sm:px-5">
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
            className="rounded-full bg-black/25 px-3 py-1.5 text-sm transition active:scale-95"
          >
            Schließen
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-8 sm:px-5">
          {state.kind === 'day' ? (
            <ul className="space-y-2">
              {state.posts.map((item) => (
                <li key={postKey(item)}>
                  <VisualCard
                    post={item}
                    density="list"
                    onOpen={(next) => onOpenPost(next, { day: state.day, posts: state.posts })}
                  />
                </li>
              ))}
            </ul>
          ) : (
            <PostDetail
              post={state.post}
              onBack={state.back ? () => onBack(state.back as DayBundle) : null}
            />
          )}
        </div>
      </div>
    </div>,
    document.body,
  )
}

function PostDetail({ post, onBack }: { post: MetricoolPost; onBack: (() => void) | null }) {
  const format = postFormat(post)
  const image = previewImage(post.media)
  const video = post.media.find((url) => isVideoUrl(url))
  return (
    <div>
      {onBack ? (
        <button type="button" onClick={onBack} className="mb-3 text-sm text-white/70 underline underline-offset-2">
          ← Alle Beiträge des Tages
        </button>
      ) : null}
      <HeroMedia post={post} image={image} video={video ?? null} />
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <span className="rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-medium tracking-wide">{format.label}</span>
        <StatusPill status={post.status} />
        {post.networks.map((network) => (
          <span key={network} className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-1 text-[11px] text-white/80">
            <span className={`h-1.5 w-1.5 rounded-full ${networkMeta(network).dot}`} aria-hidden="true" />
            {networkMeta(network).label}
          </span>
        ))}
      </div>
      <p className="mt-4 whitespace-pre-wrap break-words text-sm leading-relaxed">{post.text.trim() || 'Ohne Text'}</p>
      {post.tags.length > 0 ? <p className="mt-3 text-xs text-white/55">Tags: {post.tags.join(', ')}</p> : null}
    </div>
  )
}

function HeroMedia({ post, image, video }: { post: MetricoolPost; image: string | null; video: string | null }) {
  const [failed, setFailed] = useState(false)
  const format = postFormat(post)
  if (image && !failed) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={image}
        alt=""
        referrerPolicy="no-referrer"
        className="aspect-[4/5] max-h-[58vh] w-full rounded-2xl object-cover md:max-h-[70vh]"
        onError={() => setFailed(true)}
      />
    )
  }
  if (video && !failed) {
    return (
      <video
        controls
        preload="metadata"
        src={video}
        className="aspect-[4/5] max-h-[58vh] w-full rounded-2xl bg-black object-cover md:max-h-[70vh]"
        onError={() => setFailed(true)}
      />
    )
  }
  return (
    <div className="flex aspect-[4/5] w-full items-center justify-center rounded-2xl bg-[#3a3830] text-white/35">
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

function StatusPill({ status }: { status: MetricoolPostStatus }) {
  const tone = statusTone(status)
  const label = status === 'Zur Freigabe' ? 'Freigabe' : status
  return (
    <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] ${tone.pill}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${tone.dot}`} aria-hidden="true" />
      {label}
    </span>
  )
}

function statusTone(status: MetricoolPostStatus): { bar: string; dot: string; pill: string } {
  if (status === 'Entwurf') {
    return { bar: 'border-l-white/40', dot: 'bg-white/55', pill: 'bg-white/10 text-white/75' }
  }
  if (status === 'Zur Freigabe') {
    return { bar: 'border-l-amber-200/80', dot: 'bg-amber-200', pill: 'bg-amber-200/15 text-amber-50' }
  }
  return { bar: 'border-l-emerald-300/80', dot: 'bg-emerald-300', pill: 'bg-emerald-300/15 text-emerald-50' }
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
  return post.uuid ?? post.id
}
