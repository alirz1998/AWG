import { hasDeadlines, hasCalendar } from '@/lib/project-features'

export type NavItem = {
  label: string
  href: string
  description: string
  group?: string
}

export const STAFF_NAV_ITEMS: NavItem[] = [
  {
    label: 'Übersicht',
    href: '/dashboard',
    description: 'Startseite mit Kunden, Projekten und anstehenden Terminen',
  },
  {
    label: 'Content-Kalender',
    href: '/content-kalender',
    description:
      'Geplante Social-Media-Beiträge direkt im Live-Kalender öffnen, ohne in die Kunden-Ansicht zu wechseln',
  },
  {
    label: 'Kunde hinzufügen',
    href: '/admin/kunden/neu',
    description: 'Eine neue Firma als Kunde anlegen',
    group: 'Kunden & Projekte',
  },
  {
    label: 'Projekt hinzufügen',
    href: '/admin/projekte/neu',
    description: 'Ein neues Projekt für einen bestehenden Kunden anlegen',
    group: 'Kunden & Projekte',
  },
  {
    label: 'Person einladen',
    href: '/admin/einladungen',
    description: 'Eine neue Person zu einem bestehenden Projekt einladen',
    group: 'Kunden & Projekte',
  },
  {
    label: 'Kunden ansehen',
    href: '/admin/kunden',
    description: 'Liste aller Kunden ansehen oder bearbeiten',
    group: 'Kunden & Projekte',
  },
  {
    label: 'Marketinganalyse-Leads',
    href: '/admin/leads',
    description: 'Anfragen aus der kostenlosen Marketinganalyse ansehen und nachverfolgen',
    group: 'Kunden & Projekte',
  },
  {
    label: 'Projekte ansehen',
    href: '/admin/projekte',
    description: 'Liste aller Projekte ansehen oder bearbeiten',
    group: 'Kunden & Projekte',
  },
  {
    label: 'Kalender',
    href: '/admin/termine',
    description: 'Alle anstehenden Deadlines, Drehtermine und Meetings über alle Kunden hinweg ansehen',
    group: 'Kunden & Projekte',
  },
  {
    label: 'Kalender abonnieren',
    href: '/kalender-abo',
    description: 'Deadlines, Termine und Meetings automatisch in deinem eigenen Kalender (z. B. Apple Kalender) anzeigen lassen',
    group: 'Kunden & Projekte',
  },
  {
    label: 'Team-Mitglied einladen',
    href: '/admin/team',
    description: 'Ein neues AWG-Team-Mitglied einladen',
    group: 'Team',
  },
  {
    label: 'Rechnung hochladen',
    href: '/admin/buchhaltung',
    description: 'Eine Rechnung scannen und nach Monat abgelegt an die Buchhaltung übergeben',
    group: 'Buchhaltung',
  },
  {
    label: 'Fragebogen-Vorschau',
    href: '/fragebogen',
    description: 'Den 12-Fragen-Fragebogen in der Admin-Vorschau durchklicken, ohne Antworten zu speichern',
  },
]

export function getClientNavItems(projectId: string, serviceType: string, companyId?: string): NavItem[] {
  const items: NavItem[] = [
    {
      label: 'Übersicht',
      href: `/dashboard?project=${projectId}`,
      description: 'Die Projektübersicht mit Status, Terminen und Unterlagen',
    },
    {
      label: 'Content-Kalender',
      href: companyId ? `/content-kalender?companyId=${companyId}` : '/content-kalender',
      description: 'Geplante Social-Media-Beiträge in Monat, Woche und Liste ansehen',
    },
    {
      label: 'Zielgruppenanalyse ausfüllen',
      href: `/fragebogen?project=${projectId}`,
      description: 'Den Fragebogen zur Zielgruppenanalyse ausfüllen oder bearbeiten',
    },
    {
      label: 'Projektübersicht ansehen',
      href: `/projekt?project=${projectId}`,
      description: 'Zugangsdaten, Dokumente, Links und Antworten des Projekts ansehen',
    },
    {
      label: 'Projektdetail ansehen',
      href: `/projekt/${projectId}`,
      description: 'Status, Meilensteine, Dokumente und Termine des Projekts ansehen',
    },
    {
      label: 'Zugangsdaten ansehen',
      href: `/projekt/zugangsdaten?project=${projectId}`,
      description: 'Zugangsdaten für dieses Projekt ansehen',
    },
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
  ]

  if (hasDeadlines(serviceType)) {
    items.push({
      label: 'Deadlines ansehen',
      href: `/projekt/deadlines?project=${projectId}`,
      description: 'Anstehende Deadlines für dieses Projekt ansehen',
    })
  }

  if (hasCalendar(serviceType)) {
    items.push({
      label: 'Termine ansehen',
      href: `/projekt/kalender?project=${projectId}`,
      description: 'Anstehende Dreh-/Content-Termine ansehen',
    })
  }

  return items
}
