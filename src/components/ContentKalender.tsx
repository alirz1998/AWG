'use client'

import { useCallback, useEffect, useId, useRef, useState } from 'react'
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
  providerText,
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

const WEEKDAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So']

type HrefPatch = {
  month?: string
  week?: string | null
  companyId?: string | null
  ansicht?: CalendarAnsicht
  refresh?: boolean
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
  const [selectedDay, setSelectedDay] = useState<string | null>(null)
  const [active, setActive] = useState<MetricoolPost | null>(null)
  const closePost = useCallback(() => setActive(null), [])
  const hint = hinweis && HINTS[hinweis] ? HINTS[hinweis] : null
  const showToolbar = payload.schemaReady && payload.linked && payload.configured && Boolean(payload.selectedCompanyId)
  const postsByDay = groupByDay(payload.posts)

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

  return (
    <div
      data-calendar-view={ansicht}
      className={`mx-auto w-full px-3 pb-28 pt-6 sm:pt-8 ${
        ansicht === 'woche' ? 'max-w-7xl sm:px-4' : 'max-w-3xl sm:px-8'
      }`}
    >
      <Link href="/dashboard" className="text-sm text-white/60 underline">
        ← Zurück zum Dashboard
      </Link>

      <header className="mb-5 mt-4">
        <h1 className="text-2xl font-light">Content-Kalender</h1>
        {payload.selectedCompanyName ? (
          <p className="mt-1 text-sm text-white/70">{payload.selectedCompanyName}</p>
        ) : null}
        {payload.demo ? (
          <p className="mt-2 rounded-2xl bg-amber-300/15 px-3 py-2 text-xs leading-relaxed text-amber-50">
            Demo-Daten der AWG Demo GmbH. Diese Beiträge sind Beispiele und werden nicht von Metricool geladen.
          </p>
        ) : (
          <>
            <p className="mt-2 text-xs text-white/55">Synchronisiert über Metricool</p>
            <p className="text-[11px] text-white/40">Abrufe werden 10 Minuten zwischengespeichert.</p>
          </>
        )}
      </header>

      {!payload.demo && (payload.isStaff || payload.companies.length > 1) ? (
        <label className="mb-4 block text-sm">
          <span className="mb-1 block text-white/60">Kundenfirma</span>
          <select
            value={payload.selectedCompanyId ?? ''}
            onChange={(event) => {
              const companyId = event.target.value || null
              router.push(href({ companyId }))
            }}
            className="w-full rounded-full border-none bg-[var(--field)] px-4 py-2.5 text-sm text-white"
          >
            {payload.isStaff && !payload.selectedCompanyId ? <option value="">Firma wählen</option> : null}
            {payload.companies.map((company) => (
              <option key={company.id} value={company.id}>
                {company.name}
                {company.linked ? '' : ' · nicht verknüpft'}
              </option>
            ))}
          </select>
        </label>
      ) : null}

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
        selectedDay={selectedDay}
        href={href}
        onSelectDay={setSelectedDay}
        onOpenPost={setActive}
      />

      {active ? <PostDialog post={active} onClose={closePost} /> : null}
    </div>
  )
}

function CalendarBody({
  payload,
  ansicht,
  week,
  showToolbar,
  postsByDay,
  selectedDay,
  href,
  onSelectDay,
  onOpenPost,
}: {
  payload: ContentCalendarPayload
  ansicht: CalendarAnsicht
  week: string | null
  showToolbar: boolean
  postsByDay: Map<string, MetricoolPost[]>
  selectedDay: string | null
  href: (patch: HrefPatch) => string
  onSelectDay: (day: string) => void
  onOpenPost: (post: MetricoolPost) => void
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

  const dayPosts = selectedDay ? (postsByDay.get(selectedDay) ?? []) : []

  return (
    <div>
      {showToolbar ? (
        <Toolbar month={payload.month} week={week} ansicht={ansicht} href={href} demo={payload.demo} />
      ) : null}

      {payload.error ? (
        <p className="mb-4 rounded-2xl bg-amber-300/15 px-4 py-3 text-sm text-amber-50" role="alert">
          {payload.error}
        </p>
      ) : null}

      {payload.posts.length === 0 && !payload.error && ansicht !== 'woche' ? (
        <Notice>In diesem Monat sind noch keine Beiträge geplant. Wechsle den Monat oder tippe auf Heute.</Notice>
      ) : null}

      {ansicht === 'woche' && payload.posts.length === 0 && !payload.error ? (
        <p className="mb-3 text-sm text-white/60">In dieser Woche sind noch keine Beiträge geplant.</p>
      ) : null}

      {ansicht === 'liste' && payload.posts.length > 0 ? (
        <PostList postsByDay={postsByDay} onOpenPost={onOpenPost} />
      ) : null}

      {ansicht === 'woche' && week ? (
        <WeekView week={week} postsByDay={postsByDay} onOpenPost={onOpenPost} />
      ) : null}

      {ansicht === 'monat' ? (
        <div>
          <MonthGrid
            month={payload.month}
            postsByDay={postsByDay}
            selectedDay={selectedDay}
            onSelectDay={onSelectDay}
            onOpenPost={onOpenPost}
          />
          {selectedDay ? (
            <section className="mt-4" aria-live="polite">
              <h2 className="mb-2 text-sm font-medium">{formatCalendarDay(selectedDay)}</h2>
              {dayPosts.length === 0 ? (
                <p className="text-sm text-white/60">An diesem Tag ist nichts geplant.</p>
              ) : (
                <ul className="space-y-2">
                  {dayPosts.map((post) => (
                    <li key={postKey(post)}>
                      <PostCard post={post} onOpen={onOpenPost} />
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ) : (
            <p className="mt-3 text-xs text-white/45 sm:hidden">Tippe auf einen Tag, um die Beiträge zu sehen.</p>
          )}
        </div>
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
}: {
  month: string
  week: string | null
  ansicht: CalendarAnsicht
  href: (patch: HrefPatch) => string
  demo: boolean
}) {
  const currentMonth = viennaMonthKey()
  const monday = ansicht === 'woche' ? (week ?? viennaMondayKey()) : null
  const previousWeek = monday ? shiftDateKey(monday, -7) : null
  const nextWeek = monday ? shiftDateKey(monday, 7) : null
  const todayMonday = viennaMondayKey()
  return (
    <div className="mb-4 flex flex-col gap-3">
      {monday && previousWeek && nextWeek ? (
        <div className="flex items-center justify-between gap-2">
          <Link
            href={href({ week: previousWeek, month: previousWeek.slice(0, 7) })}
            prefetch={false}
            aria-label="Vorherige Woche"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--card)] text-lg transition active:scale-95"
          >
            ←
          </Link>
          <h2 className="min-w-0 flex-1 text-balance text-center text-sm font-medium leading-snug sm:text-base">
            {formatWeekRange(monday)}
          </h2>
          <Link
            href={href({ week: nextWeek, month: nextWeek.slice(0, 7) })}
            prefetch={false}
            aria-label="Nächste Woche"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--card)] text-lg transition active:scale-95"
          >
            →
          </Link>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-2">
          <Link
            href={href({ month: shiftMonth(month, -1) })}
            prefetch={false}
            aria-label="Vorheriger Monat"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--card)] text-lg transition active:scale-95"
          >
            ‹
          </Link>
          <h2 className="min-w-0 flex-1 text-center text-base font-medium capitalize sm:text-lg">
            {formatMonthLabel(month)}
          </h2>
          <Link
            href={href({ month: shiftMonth(month, 1) })}
            prefetch={false}
            aria-label="Nächster Monat"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--card)] text-lg transition active:scale-95"
          >
            ›
          </Link>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {monday ? (
          <Link
            href={href({ week: todayMonday, month: todayMonday.slice(0, 7) })}
            prefetch={false}
            className="inline-flex min-h-11 items-center rounded-full bg-[var(--card)] px-3 py-2 text-sm transition active:scale-95"
          >
            Heute
          </Link>
        ) : (
          <Link
            href={href({ month: currentMonth })}
            prefetch={false}
            className="rounded-full bg-[var(--card)] px-3 py-2 text-sm transition active:scale-95"
          >
            Heute
          </Link>
        )}
        <div className="flex rounded-full bg-[var(--field)] p-1">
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
            className="rounded-full bg-[var(--field)] px-3 py-2 text-sm font-medium transition active:scale-95"
          >
            Aktualisieren
          </Link>
        )}
      </div>
    </div>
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
      <div className="hidden lg:grid lg:grid-cols-7 lg:gap-2">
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
      <div className="flex flex-col gap-3 lg:hidden">
        {days.map((day) => (
          <WeekDayCard
            key={day}
            day={day}
            today={day === today}
            posts={postsByDay.get(day) ?? []}
            onOpenPost={onOpenPost}
          />
        ))}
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
      className={`flex min-h-48 min-w-0 flex-col gap-2 rounded-2xl p-2 ${
        today ? 'bg-white/10 ring-1 ring-white/35' : 'bg-[var(--card)]/70'
      }`}
    >
      <h3 className="flex items-baseline gap-1 px-0.5">
        <span className="text-[10px] uppercase tracking-wide text-white/50">{weekday}</span>
        <span className="text-sm font-medium">{Number(day.slice(8))}</span>
        {today ? <span className="text-[10px] text-white/70">Heute</span> : null}
      </h3>
      {posts.length === 0 ? (
        <p className="px-0.5 text-[11px] text-white/40">Nichts geplant</p>
      ) : (
        <ul className="flex flex-col gap-1.5">
          {posts.map((post) => (
            <li key={postKey(post)}>
              <WeekPost post={post} onOpen={onOpenPost} />
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function WeekDayCard({
  day,
  today,
  posts,
  onOpenPost,
}: {
  day: string
  today: boolean
  posts: MetricoolPost[]
  onOpenPost: (post: MetricoolPost) => void
}) {
  return (
    <section
      aria-current={today ? 'date' : undefined}
      className={`min-w-0 rounded-2xl p-3 ${today ? 'bg-white/10 ring-1 ring-white/35' : 'bg-[var(--surface)]'}`}
    >
      <h3 className="mb-2 text-base font-medium leading-snug">
        {formatCalendarDay(day)}
        {today ? <span className="ml-2 text-sm font-normal text-white/70">Heute</span> : null}
      </h3>
      {posts.length === 0 ? (
        <p className="text-sm text-white/55">Nichts geplant.</p>
      ) : (
        <ul className="space-y-2">
          {posts.map((post) => (
            <li key={postKey(post)}>
              <PostCard post={post} onOpen={onOpenPost} />
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function WeekPost({ post, onOpen }: { post: MetricoolPost; onOpen: (post: MetricoolPost) => void }) {
  const image = previewImage(post.media)
  return (
    <button
      type="button"
      onClick={() => onOpen(post)}
      className="flex w-full min-h-11 min-w-0 flex-col gap-1 rounded-xl bg-black/20 p-2 text-left transition active:scale-[0.99] hover:brightness-110"
    >
      <span className="text-xs font-medium">{formatViennaTime(post.dateTime)} Uhr</span>
      <span className="flex flex-wrap gap-1">
        {post.providers.map((provider) => (
          <NetworkPill
            key={`${provider.network}-${provider.postType ?? ''}`}
            network={provider.network}
            label={providerText(provider, 'short')}
          />
        ))}
      </span>
      {image ? (
        // Beliebige https-Hosts von Metricool; next/image bräuchte eine feste Hostliste.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={image} alt="" referrerPolicy="no-referrer" className="h-16 w-full rounded-lg object-cover" />
      ) : null}
      <span className="line-clamp-3 break-words text-xs leading-snug text-white/75">{post.text || 'Ohne Text'}</span>
    </button>
  )
}

function MonthGrid({
  month,
  postsByDay,
  selectedDay,
  onSelectDay,
  onOpenPost,
}: {
  month: string
  postsByDay: Map<string, MetricoolPost[]>
  selectedDay: string | null
  onSelectDay: (day: string) => void
  onOpenPost: (post: MetricoolPost) => void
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
          const selected = selectedDay === cell.date
          return (
            <div
              key={cell.date}
              className={`min-w-0 rounded-xl ${selected ? 'bg-[var(--field)]' : 'bg-[var(--card)]/50'}`}
            >
              <button
                type="button"
                onClick={() => onSelectDay(cell.date)}
                aria-label={`${formatCalendarDay(cell.date)}, ${posts.length} Beiträge`}
                aria-pressed={selected}
                className={`flex w-full flex-col items-center gap-1 rounded-xl px-0.5 py-1 text-[11px] transition active:scale-95 sm:items-start sm:px-1.5 sm:text-sm ${
                  cell.date === today ? 'ring-1 ring-white/80' : ''
                }`}
              >
                <span className="font-medium">{dayNumber}</span>
                <DayDots posts={posts} />
              </button>
              {posts.length > 0 ? (
                <ul className="hidden gap-1 px-1 pb-1 sm:grid">
                  {posts.slice(0, 2).map((post) => (
                    <li key={postKey(post)}>
                      <button
                        type="button"
                        onClick={() => onOpenPost(post)}
                        className="w-full truncate rounded-lg bg-white/10 px-1 py-0.5 text-left text-[10px] leading-tight"
                      >
                        {cellLabel(post)}
                      </button>
                    </li>
                  ))}
                  {posts.length > 2 ? (
                    <li>
                      <button
                        type="button"
                        onClick={() => onSelectDay(cell.date)}
                        className="px-1 text-[10px] text-white/60"
                      >
                        +{posts.length - 2}
                      </button>
                    </li>
                  ) : null}
                </ul>
              ) : null}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function DayDots({ posts }: { posts: MetricoolPost[] }) {
  if (posts.length === 0) return <span className="h-1.5 sm:hidden" />
  const dots = uniqueNetworks(posts).slice(0, 3)
  return (
    <span className="flex items-center gap-0.5 sm:hidden" aria-hidden="true">
      {dots.map((network) => (
        <span key={network} className={`h-1.5 w-1.5 rounded-full ${networkMeta(network).dot}`} />
      ))}
      {posts.length > 1 ? <span className="text-[9px] text-white/70">{posts.length}</span> : null}
    </span>
  )
}

function PostList({
  postsByDay,
  onOpenPost,
}: {
  postsByDay: Map<string, MetricoolPost[]>
  onOpenPost: (post: MetricoolPost) => void
}) {
  return (
    <div className="space-y-5">
      {[...postsByDay.entries()].map(([day, posts]) => (
        <section key={day}>
          <h2 className="mb-2 text-sm font-medium text-white/80">{formatCalendarDay(day)}</h2>
          <ul className="space-y-2">
            {posts.map((post) => (
              <li key={postKey(post)}>
                <PostCard post={post} onOpen={onOpenPost} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}

function PostCard({ post, onOpen }: { post: MetricoolPost; onOpen: (post: MetricoolPost) => void }) {
  const image = previewImage(post.media)
  return (
    <button
      type="button"
      onClick={() => onOpen(post)}
      className="flex w-full gap-3 rounded-2xl bg-[var(--card)] p-3 text-left transition active:scale-[0.99] hover:brightness-110"
    >
      {image ? (
        // Beliebige https-Hosts von Metricool; next/image bräuchte eine feste Hostliste.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={image}
          alt=""
          referrerPolicy="no-referrer"
          className="h-16 w-16 shrink-0 rounded-xl object-cover"
        />
      ) : post.media.length > 0 ? (
        <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-[var(--field)] text-[10px] text-white/70">
          Video
        </span>
      ) : null}
      <span className="min-w-0 flex-1">
        <span className="flex items-start justify-between gap-2">
          <span className="text-sm font-medium">{formatViennaTime(post.dateTime)} Uhr</span>
          <StatusBadge status={post.status} />
        </span>
        <span className="mt-1 flex flex-wrap gap-1">
          {post.providers.map((provider) => (
            <NetworkPill key={`${provider.network}-${provider.postType ?? ''}`} network={provider.network} label={providerText(provider, 'full')} />
          ))}
        </span>
        <span className="mt-1 line-clamp-2 block text-sm text-white/75">{post.text || 'Ohne Text'}</span>
      </span>
    </button>
  )
}

function PostDialog({ post, onClose }: { post: MetricoolPost; onClose: () => void }) {
  const titleId = useId()
  const closeRef = useRef<HTMLButtonElement>(null)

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
  }, [onClose])

  const day = viennaDateKey(post.dateTime)

  return createPortal(
    <div
      className="fixed inset-0 z-[80] flex items-end justify-center bg-black/55 p-0 sm:items-center sm:p-6"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="max-h-[92vh] w-full overflow-y-auto rounded-t-3xl bg-[var(--card)] p-4 shadow-xl sm:max-w-lg sm:rounded-3xl sm:p-6"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="mb-3 flex items-start justify-between gap-3">
          <div>
            <p id={titleId} className="text-base font-medium">
              {formatCalendarDay(day)}
            </p>
            <p className="text-sm text-white/70">
              {formatViennaTime(post.dateTime)} Uhr · Europe/Vienna
            </p>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            className="rounded-full bg-[var(--field)] px-3 py-1.5 text-sm transition active:scale-95"
          >
            Schließen
          </button>
        </div>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <StatusBadge status={post.status} />
          {post.providers.map((provider) => (
            <NetworkPill
              key={`${provider.network}-${provider.postType ?? ''}`}
              network={provider.network}
              label={providerText(provider, 'full')}
            />
          ))}
        </div>
        <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{post.text || 'Ohne Text'}</p>
        {post.tags.length > 0 ? (
          <p className="mt-3 text-xs text-white/60">Tags: {post.tags.join(', ')}</p>
        ) : null}
        {post.media.length > 0 ? (
          <ul className="mt-4 space-y-3">
            {post.media.map((url) => (
              <li key={url}>
                <MediaPreview url={url} />
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </div>,
    document.body,
  )
}

function MediaPreview({ url }: { url: string }) {
  const [failed, setFailed] = useState(false)
  if (failed) return <p className="text-xs text-white/50">Vorschau nicht verfügbar.</p>
  if (isVideoUrl(url)) {
    return (
      <video
        controls
        preload="metadata"
        src={url}
        className="max-h-80 w-full rounded-2xl bg-black"
        onError={() => setFailed(true)}
      />
    )
  }
  return (
    // Beliebige https-Hosts von Metricool; next/image bräuchte eine feste Hostliste.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={url}
      alt="Medienvorschau"
      referrerPolicy="no-referrer"
      className="max-h-80 w-full rounded-2xl object-contain"
      onError={() => setFailed(true)}
    />
  )
}

function NetworkPill({ network, label }: { network: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-[11px]">
      <span className={`h-1.5 w-1.5 rounded-full ${networkMeta(network).dot}`} aria-hidden="true" />
      {label}
    </span>
  )
}

function StatusBadge({ status }: { status: MetricoolPostStatus }) {
  const tone =
    status === 'Entwurf'
      ? 'bg-amber-300/20 text-amber-50'
      : status === 'Zur Freigabe'
        ? 'bg-sky-300/20 text-sky-50'
        : 'bg-emerald-400/20 text-emerald-50'
  return <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] ${tone}`}>{status}</span>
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

function uniqueNetworks(posts: MetricoolPost[]): string[] {
  const seen = new Set<string>()
  for (const post of posts) {
    for (const network of post.networks) seen.add(network)
  }
  return [...seen]
}

function postKey(post: MetricoolPost): string {
  return post.uuid ?? post.id
}

function cellLabel(post: MetricoolPost): string {
  if (post.providers.length === 0) return 'Beitrag'
  return post.providers
    .slice(0, 2)
    .map((provider) => providerText(provider, 'short'))
    .join(' · ')
}
