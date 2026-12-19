import { STAFF_NAV_ITEMS, getClientNavItems, type NavItem } from '@/lib/navigation'

export type PortalNavMode = 'staff' | 'customer' | 'buchhaltung'

export type PortalTab = {
  href: string
  label: string
  shortLabel: string
  icon: 'home' | 'folder' | 'calendar' | 'target' | 'user' | 'menu' | 'invoice'
}

export type PortalNav = {
  mode: PortalNavMode
  showContentKalender: boolean
  kundennummer: string | null
  menuItems: NavItem[]
  desktopLinks: { href: string; label: string }[]
  mobileTabs: PortalTab[]
}

export function greetingForHour(hour: number): string {
  if (hour < 11) return 'Guten Morgen'
  if (hour < 18) return 'Guten Tag'
  return 'Guten Abend'
}

export function viennaHour(now = new Date()): number {
  const hour = new Intl.DateTimeFormat('en-GB', {
    hour: 'numeric',
    hourCycle: 'h23',
    timeZone: 'Europe/Vienna',
  }).format(now)
  return Number.parseInt(hour, 10)
}

export function buildPortalNav(input: {
  mode: PortalNavMode
  showContentKalender: boolean
  kundennummer?: string | null
  projectId?: string | null
  serviceType?: string | null
  companyId?: string | null
}): PortalNav {
  const kundennummer = input.kundennummer ?? null

  if (input.mode === 'buchhaltung') {
    return {
      mode: 'buchhaltung',
      showContentKalender: false,
      kundennummer,
      menuItems: [
        {
          label: 'Buchhaltung',
          href: '/admin/buchhaltung',
          description: 'Rechnungen scannen und ablegen',
        },
        {
          label: 'Profil',
          href: '/profil',
          description: 'Eigenes Profil bearbeiten',
        },
      ],
      desktopLinks: [{ href: '/admin/buchhaltung', label: 'Buchhaltung' }],
      mobileTabs: [
        { href: '/admin/buchhaltung', label: 'Buchhaltung', shortLabel: 'Buchhaltung', icon: 'invoice' },
        { href: '/profil', label: 'Profil', shortLabel: 'Profil', icon: 'user' },
      ],
    }
  }

  if (input.mode === 'staff') {
    return {
      mode: 'staff',
      showContentKalender: true,
      kundennummer,
      menuItems: STAFF_NAV_ITEMS,
      desktopLinks: [
        { href: '/dashboard', label: 'Übersicht' },
        { href: '/content-kalender', label: 'Content-Kalender' },
      ],
      mobileTabs: [
        { href: '/dashboard', label: 'Übersicht', shortLabel: 'Übersicht', icon: 'home' },
        { href: '/content-kalender', label: 'Content-Kalender', shortLabel: 'Kalender', icon: 'calendar' },
        { href: '#menu', label: 'Menü', shortLabel: 'Menü', icon: 'menu' },
      ],
    }
  }

  const projectId = input.projectId ?? null
  const serviceType = input.serviceType ?? 'webdesign'
  const companyId = input.companyId ?? undefined
  const menuItems = projectId
    ? getClientNavItems(projectId, serviceType, companyId, input.showContentKalender)
    : [
        { label: 'Übersicht', href: '/dashboard', description: 'Die Projektübersicht' },
        { label: 'Profil', href: '/profil', description: 'Eigenes Profil bearbeiten' },
      ]

  const desktopLinks = [
    { href: '/dashboard', label: 'Übersicht' },
    { href: '/projekt', label: 'Projekte' },
    ...(input.showContentKalender ? [{ href: '/content-kalender', label: 'Content-Kalender' }] : []),
  ]

  const mobileTabs: PortalTab[] = [
    { href: '/dashboard', label: 'Übersicht', shortLabel: 'Übersicht', icon: 'home' },
    { href: '/projekt', label: 'Projekte', shortLabel: 'Projekte', icon: 'folder' },
  ]

  if (input.showContentKalender) {
    mobileTabs.push({
      href: '/content-kalender',
      label: 'Content-Kalender',
      shortLabel: 'Kalender',
      icon: 'calendar',
    })
  } else {
    mobileTabs.push({
      href: '/fragebogen',
      label: 'Fragebogen',
      shortLabel: 'Fragebogen',
      icon: 'target',
    })
  }

  mobileTabs.push({ href: '/profil', label: 'Profil', shortLabel: 'Profil', icon: 'user' })

  return {
    mode: 'customer',
    showContentKalender: input.showContentKalender,
    kundennummer,
    menuItems,
    desktopLinks,
    mobileTabs,
  }
}
