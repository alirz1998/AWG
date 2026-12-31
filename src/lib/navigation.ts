import { hasDeadlines, hasCalendar } from '@/lib/project-features'

export type NavItem = {
  label: string
  href: string
  description: string
  group?: string
}

export type AppTabId = 'uebersicht' | 'kunden' | 'projekte' | 'content' | 'fragebogen' | 'mehr' | 'buchhaltung'

export type AppTab = {
  id: AppTabId
  label: string
  href: string
}

export type MoreLink = {
  label: string
  href: string
}

export const STAFF_NAV_ITEMS: NavItem[] = [
  {
    label: 'Übersicht',
    href: '/dashboard',
    description: 'Startseite mit Kunden, Projekten und anstehenden Terminen',
  },
  {
    label: 'Kunden',
    href: '/admin/kunden',
    description: 'Liste aller Kunden ansehen oder bearbeiten',
  },
  {
    label: 'Kunde hinzufügen',
    href: '/admin/kunden/neu',
    description: 'Eine neue Firma als Kunde anlegen',
  },
  {
    label: 'Person einladen',
    href: '/admin/einladungen',
    description: 'Eine neue Person zu einem bestehenden Projekt einladen',
  },
  {
    label: 'Marketinganalyse-Leads',
    href: '/admin/leads',
    description: 'Anfragen aus der kostenlosen Marketinganalyse ansehen und nachverfolgen',
  },
  {
    label: 'Projekte',
    href: '/admin/projekte',
    description: 'Liste aller Projekte ansehen oder bearbeiten',
  },
  {
    label: 'Projekt hinzufügen',
    href: '/admin/projekte/neu',
    description: 'Ein neues Projekt für einen bestehenden Kunden anlegen',
  },
  {
    label: 'Content-Kalender',
    href: '/content-kalender',
    description:
      'Geplante Social-Media-Beiträge direkt im Live-Kalender öffnen, ohne in die Kunden-Ansicht zu wechseln',
  },
  {
    label: 'Kalender',
    href: '/admin/termine',
    description: 'Alle anstehenden Deadlines, Drehtermine und Meetings über alle Kunden hinweg ansehen',
  },
  {
    label: 'Kalender abonnieren',
    href: '/kalender-abo',
    description: 'Deadlines, Termine und Meetings automatisch in deinem eigenen Kalender (z. B. Apple Kalender) anzeigen lassen',
  },
  {
    label: 'Team',
    href: '/admin/team',
    description: 'Ein neues AWG-Team-Mitglied einladen',
  },
  {
    label: 'Buchhaltung',
    href: '/admin/buchhaltung',
    description: 'Eine Rechnung scannen und nach Monat abgelegt an die Buchhaltung übergeben',
  },
]

export function getClientNavItems(
  projectId: string,
  serviceType: string,
  companyId?: string,
  showContentKalender = true,
  customerRole?: string | null,
  questionnaireSubmitted = false,
): NavItem[] {
  const accountingOnly = customerRole === 'buchhaltung_kunde'
  const items: NavItem[] = [
    {
      label: 'Übersicht',
      href: `/dashboard?project=${projectId}`,
      description: 'Die Projektübersicht mit Status, Terminen und Unterlagen',
    },
    {
      label: 'Projekte',
      href: `/projekt?project=${projectId}`,
      description: 'Zugangsdaten, Dokumente, Links und Antworten des Projekts ansehen',
    },
  ]

  if (showContentKalender && !accountingOnly) {
    items.push({
      label: 'Content-Kalender',
      href: companyId ? `/content-kalender?companyId=${companyId}` : '/content-kalender',
      description: 'Geplante Social-Media-Beiträge in Monat, Woche und Liste ansehen',
    })
  }

  if (!accountingOnly) {
    items.push({
      label: questionnaireSubmitted ? 'Fragebogen (ausgefüllt)' : 'Zielgruppenanalyse ausfüllen',
      href: `/fragebogen?project=${projectId}`,
      description: questionnaireSubmitted
        ? 'Den abgeschickten Fragebogen nur ansehen'
        : 'Den Fragebogen zur Zielgruppenanalyse ausfüllen oder bearbeiten',
    })
  }

  items.push({
    label: 'Projektdetail ansehen',
    href: `/projekt/${projectId}`,
    description: 'Status, Meilensteine, Dokumente und Termine des Projekts ansehen',
  })

  if (customerRole === 'geschaeftsfuehrer' || customerRole === 'inhaber' || !customerRole) {
    items.push({
      label: 'Zugangsdaten ansehen',
      href: `/projekt/zugangsdaten?project=${projectId}`,
      description: 'Zugangsdaten für dieses Projekt ansehen',
    })
  }

  if (!accountingOnly) {
    items.push(
      {
        label: 'Meetings ansehen',
        href: `/projekt/meetings?project=${projectId}`,
        description: 'Meeting-Notizen und Termine für dieses Projekt ansehen',
      },
      {
        label: 'Kalender abonnieren',
        href: '/kalender-abo',
        description: 'Termine, Deadlines und Meetings für dein Projekt automatisch in deinem eigenen Kalender (z. B. Apple Kalender) anzeigen lassen',
      },
    )
  }

  if (!accountingOnly && hasDeadlines(serviceType)) {
    items.push({
      label: 'Deadlines ansehen',
      href: `/projekt/deadlines?project=${projectId}`,
      description: 'Anstehende Deadlines für dieses Projekt ansehen',
    })
  }

  if (!accountingOnly && hasCalendar(serviceType)) {
    items.push({
      label: 'Termine ansehen',
      href: `/projekt/kalender?project=${projectId}`,
      description: 'Anstehende Dreh-/Content-Termine ansehen',
    })
  }

  return items
}

export function getStaffTabs(showContentKalender: boolean): AppTab[] {
  const tabs: AppTab[] = [
    { id: 'uebersicht', label: 'Übersicht', href: '/dashboard' },
    { id: 'kunden', label: 'Kunden', href: '/admin/kunden' },
    { id: 'projekte', label: 'Projekte', href: '/admin/projekte' },
  ]
  if (showContentKalender) {
    tabs.push({ id: 'content', label: 'Content', href: '/content-kalender' })
  }
  tabs.push({ id: 'mehr', label: 'Mehr', href: '#mehr' })
  return tabs
}

export function getCustomerTabs(input: {
  showContentKalender: boolean
  projectId?: string
  companyId?: string
  questionnaireSubmitted?: boolean
}): AppTab[] {
  const projectQuery = input.projectId ? `?project=${input.projectId}` : ''
  const tabs: AppTab[] = [
    { id: 'uebersicht', label: 'Übersicht', href: `/dashboard${projectQuery}` },
    { id: 'projekte', label: 'Projekte', href: `/projekt${projectQuery}` },
  ]
  if (input.showContentKalender) {
    tabs.push({
      id: 'content',
      label: 'Content',
      href: input.companyId ? `/content-kalender?companyId=${input.companyId}` : '/content-kalender',
    })
  }
  if (!input.questionnaireSubmitted) {
    tabs.push({ id: 'fragebogen', label: 'Fragebogen', href: `/fragebogen${projectQuery}` })
  }
  tabs.push({ id: 'mehr', label: 'Mehr', href: '#mehr' })
  return tabs
}

export function getBuchhaltungTabs(): AppTab[] {
  return [
    { id: 'buchhaltung', label: 'Buchhaltung', href: '/admin/buchhaltung' },
    { id: 'mehr', label: 'Mehr', href: '#mehr' },
  ]
}

export const STAFF_MORE_LINKS: MoreLink[] = [
  { label: 'Chat', href: '/chat' },
  { label: 'Kalender', href: '/admin/termine' },
  { label: 'Team', href: '/admin/team' },
  { label: 'Buchhaltung', href: '/admin/buchhaltung' },
  { label: 'Tour starten', href: '/onboarding?tour=1' },
]

export const CUSTOMER_MORE_LINKS: MoreLink[] = [
  { label: 'Chat', href: '/chat' },
  { label: 'Kalender abonnieren', href: '/kalender-abo' },
  { label: 'Profil', href: '/profil' },
  { label: 'Tour starten', href: '/onboarding?tour=1' },
]

export const STAFF_DESKTOP_LINKS: MoreLink[] = [
  { label: 'Übersicht', href: '/dashboard' },
  { label: 'Kunden', href: '/admin/kunden' },
  { label: 'Chat', href: '/chat' },
  { label: 'Projekte', href: '/admin/projekte' },
  { label: 'Content', href: '/content-kalender' },
  { label: 'Kalender', href: '/admin/termine' },
  { label: 'Team', href: '/admin/team' },
  { label: 'Buchhaltung', href: '/admin/buchhaltung' },
]
