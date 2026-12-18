import { countAnsweredQuestions, type QuestionnaireAnswer } from '@/lib/questionnaire'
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

export const DEMO_PROFILE = {
  vorname: 'Lena',
  nachname: 'Hofer',
  email: 'lena.hofer@awg-demo.example',
}
