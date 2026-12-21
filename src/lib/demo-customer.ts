import { countAnsweredQuestions, type QuestionnaireAnswer } from '@/lib/questionnaire'
import {
  shiftDateKey,
  viennaMondayKey,
  viennaMonthKey,
  wallTimeToUtcIso,
  type MetricoolPost,
  type MetricoolProvider,
} from '@/lib/metricool-model'
import type {
  CalendarEntry,
  Credential,
  Deadline,
  DocumentWithLink,
  Meeting,
  ProjectLink,
} from '@/lib/project-overview'
import type { PortalProject } from '@/lib/view-as'

export const DEMO_COMPANY_ID = 'demo-firma'
export const DEMO_COMPANY_NAME = 'AWG Demo GmbH'
export const DEMO_PROJECT_SOCIAL = 'demo-projekt-1'
export const DEMO_PROJECT_WEB = 'demo-projekt-2'

export type Milestone = {
  id: string
  title: string
  due_date: string
  state: 'offen' | 'erledigt'
}

export type ProjectContent = {
  credentials: Credential[]
  documents: DocumentWithLink[]
  questionnaireAnswers: Record<string, QuestionnaireAnswer>
  links: ProjectLink[]
  deadlines: Deadline[]
  calendarEntries: CalendarEntry[]
  meetings: Meeting[]
  milestones: Milestone[]
}

function dayStamp(offset: number): string {
  const date = new Date()
  date.setHours(12, 0, 0, 0)
  date.setDate(date.getDate() + offset)
  return date.toISOString().slice(0, 10)
}

function timeStamp(offset: number, hour: number, minute = 0): string {
  const date = new Date()
  date.setDate(date.getDate() + offset)
  date.setHours(hour, minute, 0, 0)
  return date.toISOString()
}

function single(choice: string, zusatz = ''): QuestionnaireAnswer {
  return { choice, zusatz }
}

function multi(choices: string[], zusatz = ''): QuestionnaireAnswer {
  return { choice: choices.join(', '), zusatz, choices }
}

function document(id: string, docType: string, dayOffset: number): DocumentWithLink {
  return {
    id,
    doc_type: docType,
    uploaded_at: timeStamp(dayOffset, 9),
    viewUrl: null,
    downloadUrl: null,
  }
}

export function getDemoProjects(): PortalProject[] {
  return [
    {
      id: DEMO_PROJECT_SOCIAL,
      service_type: 'social_media',
      status: 'aktiv',
      companyName: DEMO_COMPANY_NAME,
      kundennummer: 'K-24018',
    },
    {
      id: DEMO_PROJECT_WEB,
      service_type: 'webdesign',
      status: 'onboarding',
      companyName: DEMO_COMPANY_NAME,
      kundennummer: 'K-24018',
    },
  ]
}

function socialContent(): ProjectContent {
  return {
    credentials: [
      {
        id: 'demo-cred-1',
        platform_name: 'Metricool',
        login: 'demo@awg-demo.example',
        password: 'nur-vorschau',
        notes: 'Synthetische Demo-Zugangsdaten, kein echter Zugang.',
      },
    ],
    documents: [
      document('demo-doc-angebot', 'angebot', -20),
      document('demo-doc-vertrag', 'vertrag', -18),
      document('demo-doc-rechnung', 'rechnung', -2),
    ],
    questionnaireAnswers: {
      fokus_angebot: single('Maßmöbel und Küchen aus Eiche ab 8.000 €'),
      auftragswert: single('10.000–50.000 €', 'etwa 6 Wochen von der Anfrage bis zur Zusage'),
      kundenquelle: multi(
        ['Persönliche Empfehlungen', 'Google-Suche / Maps', 'Instagram / TikTok / Facebook'],
        'Empfehlungen bringen die besten Aufträge.'
      ),
      wunschkunde: multi(
        ['Privatkunden (B2C)', 'Lokal (Umkreis bis ca. 50 km)'],
        'Familien im Großraum Graz, die eine Küche oder einen Altbau-Ausbau planen und eine feste Ansprechperson wollen.'
      ),
      kaufausloeser: multi(
        ['Konkreter Anlass (Umzug, Umbau, Saison, Event, Wachstum)'],
        'Wenn der Umbau fix geplant ist und der alte Tischler nicht mehr erreichbar ist.'
      ),
      einwaende: multi(
        ['„Zu teuer / kein Budget“', '„Bringt das wirklich was?“'],
        '„Können wir uns das leisten, oder wird das wieder teurer als das Angebot?“'
      ),
      wettbewerb_unterschied: single(
        'Tischlerei Holzer, Werkstatt Sonnberg',
        'Fixer Ansprechpartner und ein verbindlicher Montagetermin in 10 Tagen.'
      ),
      beweise: multi(['Vorher-Nachher-Fotos oder -Videos', 'Schriftliche Kundenstimmen / Google-Bewertungen']),
      tonalitaet_nogos: {
        choice: 'Seriös, klar & kompetent (Sie)',
        zusatz: '',
        nogos: ['Keine gestellten Stockfotos', 'Keine Rabatt- oder Billig-Schreierei'],
      },
      kamera_gesicht: single(
        'Geschäftsführung (ungern, aber mit klarer Anleitung machbar)',
        'Lena Hofer, Geschäftsführung, etwa ein halber Tag pro Monat.'
      ),
    },
    links: [
      { id: 'demo-link-1', title: 'Instagram (Beispiel)', url: 'https://example.com/awg-demo-instagram' },
      { id: 'demo-link-2', title: 'Redaktionsplan (Beispiel)', url: 'https://example.com/awg-demo-plan' },
    ],
    deadlines: [],
    calendarEntries: [
      {
        id: 'demo-cal-1',
        title: 'Content-Dreh in der Werkstatt',
        scheduled_at: timeStamp(5, 9),
        scheduled_end: timeStamp(5, 12),
        notes: 'Beispieltermin für Reels und Fotos.',
        viewUrl: null,
      },
      {
        id: 'demo-cal-2',
        title: 'Story-Shooting im Showroom',
        scheduled_at: timeStamp(18, 14),
        scheduled_end: timeStamp(18, 16),
        notes: null,
        viewUrl: null,
      },
    ],
    meetings: [
      {
        id: 'demo-meet-1',
        title: 'Kick-off',
        meeting_date: timeStamp(-15, 10),
        notes: 'Ziele, Tonalität und die ersten drei Content-Themen sind abgestimmt.',
      },
      {
        id: 'demo-meet-2',
        title: 'Monatsgespräch',
        meeting_date: timeStamp(12, 11),
        notes: 'Rückblick auf die Reichweite und Planung des nächsten Drehs.',
      },
    ],
    milestones: [
      { id: 'demo-ms-1', title: 'Kick-off abgeschlossen', due_date: dayStamp(-15), state: 'erledigt' },
      { id: 'demo-ms-2', title: 'Redaktionsplan erstes Quartal', due_date: dayStamp(10), state: 'offen' },
      { id: 'demo-ms-3', title: 'Kampagnenstart Instagram', due_date: dayStamp(24), state: 'offen' },
    ],
  }
}

function webContent(): ProjectContent {
  return {
    credentials: [
      {
        id: 'demo-cred-2',
        platform_name: 'Staging-CMS',
        login: 'demo@awg-demo.example',
        password: 'nur-vorschau',
        notes: 'Synthetische Demo-Zugangsdaten, kein echter Zugang.',
      },
    ],
    documents: [
      document('demo-doc-web-angebot', 'angebot', -8),
      document('demo-doc-web-rechnung', 'rechnung', -1),
    ],
    questionnaireAnswers: {
      fokus_angebot: single('Website-Relaunch mit Anfrageformular für Küchenberatung'),
      auftragswert: single('2.500–10.000 €', 'etwa 3 Wochen'),
    },
    links: [{ id: 'demo-link-3', title: 'Staging (Beispiel)', url: 'https://example.com/awg-demo-staging' }],
    deadlines: [
      { id: 'demo-dl-1', title: 'Briefing abgeschlossen', due_date: dayStamp(-5) },
      { id: 'demo-dl-2', title: 'Sitemap freigeben', due_date: dayStamp(7) },
      { id: 'demo-dl-3', title: 'Designentwurf Startseite', due_date: dayStamp(21) },
      { id: 'demo-dl-4', title: 'Go-live', due_date: dayStamp(60) },
    ],
    calendarEntries: [],
    meetings: [
      {
        id: 'demo-meet-3',
        title: 'Briefing-Call',
        meeting_date: timeStamp(-3, 15),
        notes: 'Seitenstruktur und Referenzseiten besprochen.',
      },
      {
        id: 'demo-meet-4',
        title: 'Design-Review',
        meeting_date: timeStamp(14, 10),
        notes: 'Erster Entwurf der Startseite.',
      },
    ],
    milestones: [
      { id: 'demo-ms-4', title: 'Briefing abgeschlossen', due_date: dayStamp(-5), state: 'erledigt' },
      { id: 'demo-ms-5', title: 'Sitemap freigeben', due_date: dayStamp(7), state: 'offen' },
      { id: 'demo-ms-6', title: 'Designentwurf Startseite', due_date: dayStamp(21), state: 'offen' },
      { id: 'demo-ms-7', title: 'Go-live', due_date: dayStamp(60), state: 'offen' },
    ],
  }
}

const EMPTY_CONTENT: ProjectContent = {
  credentials: [],
  documents: [],
  questionnaireAnswers: {},
  links: [],
  deadlines: [],
  calendarEntries: [],
  meetings: [],
  milestones: [],
}

export function getDemoOverview(projectId: string): ProjectContent {
  if (projectId === DEMO_PROJECT_SOCIAL) return socialContent()
  if (projectId === DEMO_PROJECT_WEB) return webContent()
  return EMPTY_CONTENT
}

export function getDemoSnapshot(projectId: string) {
  const overview = getDemoOverview(projectId)
  const today = new Date().toISOString().slice(0, 10)
  const now = new Date().toISOString()
  return {
    docsCount: overview.documents.length,
    linksCount: overview.links.length,
    credentialsCount: overview.credentials.length,
    answeredCount: countAnsweredQuestions(overview.questionnaireAnswers),
    nextDeadline: overview.deadlines.find((item) => item.due_date >= today) ?? null,
    nextEntry: overview.calendarEntries.find((item) => item.scheduled_at >= now) ?? null,
  }
}

type DemoDraft = {
  day: number
  time: string
  id: string
  text: string
  providers: MetricoolProvider[]
  status: MetricoolPost['status']
  draft: boolean
  autoPublish: boolean
  isAiGenerated: boolean
  media?: string[]
}

const DEMO_DRAFTS: DemoDraft[] = [
    {
      day: 3,
      time: '09:30',
      id: 'demo-ig-reel',
      text: 'Neue Eichenküche in Graz: vom ersten Aufmaß bis zur montierten Arbeitsplatte. In 40 Sekunden durch die Werkstatt.',
      providers: [{ network: 'instagram', postType: 'Reel' }],
      status: 'Geplant',
      draft: false,
      autoPublish: true,
      isAiGenerated: true,
      media: ['/demo-reel.mp4'],
    },
    {
      day: 7,
      time: '18:00',
      id: 'demo-ig-story',
      text: 'Heute in der Werkstatt: die Griffe für die Küche sind aus dem Messingbad.',
      providers: [{ network: 'instagram', postType: 'Story' }],
      status: 'Zur Freigabe',
      draft: true,
      autoPublish: false,
      isAiGenerated: false,
      media: ['/demo-reel.svg'],
    },
    {
      day: 11,
      time: '11:00',
      id: 'demo-fb-post',
      text: 'Offene Werkstatt am Samstag von 10 bis 13 Uhr. Schaut euch die neue Front an und bringt eure Fragen zur Küche mit.',
      providers: [{ network: 'facebook', postType: 'Beitrag' }],
      status: 'Geplant',
      draft: false,
      autoPublish: true,
      isAiGenerated: false,
      media: ['/demo-post.svg'],
    },
    {
      day: 16,
      time: '08:15',
      id: 'demo-li-post',
      text: 'Drei Fragen, die wir vor jedem Küchenauftrag klären: wer entscheidet, welches Budget wirklich frei ist, und wann der Umbau starten darf.',
      providers: [{ network: 'linkedin', postType: 'Beitrag' }],
      status: 'Zur Freigabe',
      draft: false,
      autoPublish: false,
      isAiGenerated: true,
      media: ['/demo-square.svg'],
    },
    {
      day: 21,
      time: '16:45',
      id: 'demo-fb-ig',
      text: 'Vorher/Nachher: die Altbau-Küche in der Mariahilfer Straße. Drei Wochen, eine Ansprechperson, keine Überraschung in der Schlussrechnung.',
      providers: [
        { network: 'facebook', postType: 'Beitrag' },
        { network: 'instagram', postType: 'Beitrag' },
      ],
      status: 'Geplant',
      draft: false,
      autoPublish: true,
      isAiGenerated: false,
      media: ['/demo-post.svg', '/demo-square.svg', '/demo-video.svg'],
    },
    {
      day: 26,
      time: '10:00',
      id: 'demo-li-empfehlung',
      text: 'Empfehlungen bringen uns die besten Aufträge. So sagen wir nach der Montage danke, ohne aufdringlich zu werden.',
      providers: [{ network: 'linkedin', postType: 'Beitrag' }],
      status: 'Geplant',
      draft: false,
      autoPublish: false,
      isAiGenerated: false,
      media: ['/demo-video.mp4'],
    },
]

export function getDemoCalendarPosts(month: string): MetricoolPost[] {
  const [year, monthNumber] = month.split('-').map(Number)
  const daysInMonth = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate()
  const drafts = [...DEMO_DRAFTS, ...currentWeekDrafts(month)].sort(
    (a, b) => a.day - b.day || a.time.localeCompare(b.time),
  )

  return drafts.flatMap((item) => {
    const day = Math.min(item.day, daysInMonth)
    const local = `${month}-${String(day).padStart(2, '0')}T${item.time}:00`
    const dateTime = wallTimeToUtcIso(local, 'Europe/Vienna')
    if (!dateTime) return []
    const id = `${item.id}-${month}`
    const published = item.status === 'Geplant' && dateTime < new Date().toISOString()
    return [
      {
        id,
        uuid: id,
        dateTime,
        timezone: 'Europe/Vienna',
        text: item.text,
        providers: item.providers,
        networks: [...new Set(item.providers.map((provider) => provider.network))],
        media: item.media ?? [],
        draft: item.draft,
        status: published ? 'Veröffentlicht' : item.status,
        tags: ['Demo'],
        autoPublish: item.autoPublish,
        isAiGenerated: item.isAiGenerated,
        publicationBlocked: false,
      },
    ]
  })
}

function currentWeekDrafts(month: string): DemoDraft[] {
  if (viennaMonthKey() !== month) return []
  const monday = viennaMondayKey()
  const picks: DemoDraft[] = [
    {
      day: 0,
      time: '12:30',
      id: 'demo-week-ig',
      text: 'Zwischenstand aus der Werkstatt: die Fronten für die Küche in der Mariahilfer Straße bekommen heute das Öl.',
      providers: [{ network: 'instagram', postType: 'Reel' }],
      status: 'Geplant',
      draft: false,
      autoPublish: true,
      isAiGenerated: false,
      media: ['/demo-reel.mp4'],
    },
    {
      day: 0,
      time: '17:15',
      id: 'demo-week-fb',
      text: 'Diese Woche in der Werkstatt: drei Küchen, ein Lieferfenster, keine Hektik am Freitag.',
      providers: [{ network: 'facebook', postType: 'Beitrag' }],
      status: 'Zur Freigabe',
      draft: false,
      autoPublish: false,
      isAiGenerated: false,
    },
  ]
  return picks.flatMap((pick, index) => {
    const key = shiftDateKey(monday, index === 0 ? 1 : 3)
    if (!key.startsWith(`${month}-`)) return []
    return [{ ...pick, day: Number(key.slice(8)) }]
  })
}

export const DEMO_PROFILE = {
  vorname: 'Lena',
  nachname: 'Hofer',
  email: 'lena.hofer@awg-demo.example',
}
