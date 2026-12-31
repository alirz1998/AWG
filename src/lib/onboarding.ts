import { hasCalendar } from '@/lib/project-features'
import {
  isCustomerRole,
  isStaffRole,
  primaryCustomerRole,
  primaryStaffRole,
  roleHasCapability,
  type RoleRow,
} from '@/lib/permissions'

export type OnboardingKind = 'customer' | 'team'
export type OnboardingStatus = 'pending' | 'in_progress' | 'done' | 'skipped'
export type OnboardingStep = 'profile' | 'tour' | 'first_task' | 'done'
export type FirstTaskKind = 'document' | 'meeting' | 'none'

export type TourStep = {
  id: string
  title: string
  body: string
  href: string
  openLabel: string
  target: string
}

export type OnboardingRecord = {
  user_id: string
  kind: OnboardingKind
  company_id: string | null
  status: OnboardingStatus
  step: OnboardingStep
  tour_index: number
}

export type CustomerTourInput = {
  role: string | null
  projectId: string | null
  companyId: string | null
  serviceType: string | null
  showContentKalender: boolean
}

export type TeamTourInput = {
  staffRole: string | null
}

export type FirstTaskInput = {
  role: string | null
  projectId: string | null
  document: { id: string; label: string } | null
  meeting: { id: string; title: string } | null
}

export type FirstTask = {
  kind: FirstTaskKind
  title: string
  body: string
  href: string | null
  actionLabel: string | null
}

const TEAM_TOUR_ROLES = new Set(['awg_team', 'awg_admin'])

export function isTeamOnboardingRole(role: string | null | undefined): boolean {
  return Boolean(role && TEAM_TOUR_ROLES.has(role))
}

export function shouldForceOnboarding(record: OnboardingRecord | null | undefined): boolean {
  if (!record) return false
  return record.status === 'pending' || record.status === 'in_progress'
}

export function onboardingIsClosed(record: OnboardingRecord | null | undefined): boolean {
  if (!record) return true
  return record.status === 'done' || record.status === 'skipped'
}

export function initialStepForKind(kind: OnboardingKind): OnboardingStep {
  return kind === 'team' ? 'tour' : 'profile'
}

export function customerTourSteps(input: CustomerTourInput): TourStep[] {
  const role = input.role && isCustomerRole(input.role) ? input.role : 'ansprechperson'
  const projectQuery = input.projectId ? `?project=${input.projectId}` : ''
  const steps: TourStep[] = [
    {
      id: 'uebersicht',
      title: 'Übersicht',
      body: 'Hier siehst du den Stand deines Projekts, neue Unterlagen und anstehende Termine.',
      href: `/dashboard${projectQuery}`,
      openLabel: 'Übersicht öffnen',
      target: 'uebersicht',
    },
  ]

  const calendarHref = input.companyId ? `/content-kalender?companyId=${input.companyId}` : '/content-kalender'
  if (input.showContentKalender && roleHasCapability(role, 'contentCalendar')) {
    steps.push({
      id: 'kalender',
      title: 'Content-Kalender',
      body: 'Hier siehst du die geplanten Beiträge zu deinem Projekt.',
      href: calendarHref,
      openLabel: 'Kalender öffnen',
      target: 'kalender',
    })
  } else if (roleHasCapability(role, 'calendar') && input.serviceType && hasCalendar(input.serviceType)) {
    steps.push({
      id: 'kalender',
      title: 'Kalender',
      body: 'Hier stehen die Termine zu deinem Projekt.',
      href: `/projekt/kalender${projectQuery}`,
      openLabel: 'Kalender öffnen',
      target: 'kalender',
    })
  }

  if (input.showContentKalender && roleHasCapability(role, 'approvals')) {
    steps.push({
      id: 'freigabe',
      title: 'Freigabe',
      body: 'Hier gibst du Beiträge frei oder wünschst eine Änderung.',
      href: calendarHref,
      openLabel: 'Freigabe öffnen',
      target: 'freigabe',
    })
  }

  if (roleHasCapability(role, 'documents')) {
    steps.push({
      id: 'dokumente',
      title: 'Dokumente',
      body: 'Hier öffnest und lädst du die Dateien zu deinem Projekt.',
      href: `/projekt/dokumente${projectQuery}`,
      openLabel: 'Dokumente öffnen',
      target: 'dokumente',
    })
  }

  if (roleHasCapability(role, 'projects')) {
    steps.push({
      id: 'projekte',
      title: 'Projekte',
      body: 'Hier siehst du den Stand deines Projekts.',
      href: `/projekt${projectQuery}`,
      openLabel: 'Projekte öffnen',
      target: 'projekte',
    })
  }

  steps.push({
    id: 'mehr',
    title: 'Mehr',
    body: 'Unter Mehr findest du dein Profil und kannst die Tour später neu starten.',
    href: '/dashboard',
    openLabel: 'Mehr öffnen',
    target: 'mehr',
  })

  steps.push({
    id: 'chat',
    title: 'Chat',
    body: 'Hier schreibst du uns direkt.',
    href: '/dashboard',
    openLabel: 'Chat öffnen',
    target: 'chat',
  })

  return steps
}

export function teamTourSteps(input: TeamTourInput): TourStep[] {
  const role = input.staffRole
  if (!isTeamOnboardingRole(role)) return []

  const steps: TourStep[] = [
    {
      id: 'uebersicht',
      title: 'Übersicht',
      body: 'Hier siehst du Kunden, laufende Projekte und die nächsten Termine. Von hier startest du die tägliche Arbeit.',
      href: '/dashboard',
      openLabel: 'Übersicht öffnen',
      target: 'uebersicht',
    },
    {
      id: 'kalender',
      title: 'Content-Kalender',
      body: 'Hier prüfst du geplante Beiträge der Kunden.',
      href: '/content-kalender',
      openLabel: 'Content-Kalender öffnen',
      target: 'kalender',
    },
    {
      id: 'dokumente',
      title: 'Dokumente',
      body: 'Hier lädst du Dateien zu einem Kundenprojekt hoch.',
      href: '/admin/dokumente',
      openLabel: 'Dokumente öffnen',
      target: 'dokumente',
    },
  ]

  if (role === 'awg_admin') {
    steps.push({
      id: 'team',
      title: 'Team',
      body: 'Hier lädst du neue AWG-Mitglieder ein und siehst, wer schon Zugang hat.',
      href: '/admin/team',
      openLabel: 'Team öffnen',
      target: 'team',
    })
  }

  steps.push({
    id: 'chat',
    title: 'Chat',
    body: 'Hier schreibst du Kunden und dem Team direkt.',
    href: '/dashboard',
    openLabel: 'Chat öffnen',
    target: 'chat',
  })

  return steps
}

export function tourStepsForRoles(
  roles: readonly RoleRow[] | null | undefined,
  extras: Omit<CustomerTourInput, 'role'> & { staffRole?: string | null },
): { kind: OnboardingKind; steps: TourStep[] } | null {
  const staff = extras.staffRole ?? primaryStaffRole(roles)
  if (isTeamOnboardingRole(staff)) {
    return { kind: 'team', steps: teamTourSteps({ staffRole: staff }) }
  }
  const customer = primaryCustomerRole(roles)
  if (!customer) return null
  return {
    kind: 'customer',
    steps: customerTourSteps({
      role: customer,
      projectId: extras.projectId,
      companyId: extras.companyId,
      serviceType: extras.serviceType,
      showContentKalender: extras.showContentKalender,
    }),
  }
}

export function customerSeesTeamTourContent(steps: readonly TourStep[]): boolean {
  return steps.some((step) => step.href.startsWith('/admin'))
}

export function resolveFirstTask(input: FirstTaskInput): FirstTask {
  const role = input.role && isCustomerRole(input.role) ? input.role : 'ansprechperson'
  const projectQuery = input.projectId ? `?project=${input.projectId}` : ''

  if (input.document && roleHasCapability(role, 'documents')) {
    return {
      kind: 'document',
      title: 'Erstes Dokument',
      body: `Öffne ${input.document.label}. So findest du später alle Unterlagen wieder.`,
      href: `/projekt/dokumente${projectQuery}`,
      actionLabel: 'Dokument ansehen',
    }
  }

  if (input.meeting && roleHasCapability(role, 'meetings')) {
    return {
      kind: 'meeting',
      title: 'Erstes Meeting',
      body: `${input.meeting.title} ist eingetragen. Eine Bestätigung gibt es im Portal noch nicht. Du kannst den Termin hier ansehen.`,
      href: `/projekt/meetings${projectQuery}`,
      actionLabel: 'Meeting ansehen',
    }
  }

  return {
    kind: 'none',
    title: 'Alles bereit',
    body: 'Sobald ein Dokument oder ein Meeting da ist, findest du es in der Übersicht. Du kannst das Portal jetzt nutzen.',
    href: null,
    actionLabel: null,
  }
}

export function nextStepAfter(
  kind: OnboardingKind,
  step: OnboardingStep,
): OnboardingStep {
  if (kind === 'team') return 'done'
  if (step === 'profile') return 'tour'
  if (step === 'tour') return 'first_task'
  return 'done'
}

export function applyOnboardingAction(
  record: OnboardingRecord,
  action: 'advance' | 'back' | 'skip' | 'restart' | 'resume',
  tourLength: number,
): OnboardingRecord {
  if (action === 'restart') {
    return {
      ...record,
      status: 'in_progress',
      step: 'tour',
      tour_index: 0,
    }
  }

  if (action === 'skip') {
    return { ...record, status: 'skipped', step: 'done', tour_index: record.tour_index }
  }

  if (action === 'resume') {
    if (onboardingIsClosed(record)) return record
    return { ...record, status: 'in_progress' }
  }

  if (action === 'back') {
    if (record.step !== 'tour') return record
    return { ...record, status: 'in_progress', tour_index: Math.max(0, record.tour_index - 1) }
  }

  if (record.step === 'tour') {
    const nextIndex = record.tour_index + 1
    if (nextIndex < tourLength) {
      return { ...record, status: 'in_progress', tour_index: nextIndex }
    }
    const step = nextStepAfter(record.kind, 'tour')
    return {
      ...record,
      status: step === 'done' ? 'done' : 'in_progress',
      step,
      tour_index: nextIndex,
    }
  }

  const step = nextStepAfter(record.kind, record.step)
  return {
    ...record,
    status: step === 'done' ? 'done' : 'in_progress',
    step,
  }
}

export function pathAllowedDuringOnboarding(pathname: string, record: OnboardingRecord, steps: readonly TourStep[]): boolean {
  if (pathname === '/onboarding' || pathname.startsWith('/onboarding/')) return true
  if (record.step !== 'tour' && record.step !== 'first_task') return false
  const allowed = new Set(steps.map((step) => step.href.split('?')[0]))
  allowed.add('/dashboard')
  allowed.add('/projekt/dokumente')
  allowed.add('/projekt/meetings')
  allowed.add('/projekt/kalender')
  allowed.add('/projekt/deadlines')
  allowed.add('/content-kalender')
  allowed.add('/projekt')
  allowed.add('/profil')
  allowed.add('/admin/dokumente')
  allowed.add('/admin/team')
  const path = pathname.split('?')[0] ?? pathname
  return [...allowed].some((href) => path === href || path.startsWith(`${href}/`))
}

export function canRestartTour(roles: readonly RoleRow[] | null | undefined): boolean {
  const staff = primaryStaffRole(roles)
  if (isTeamOnboardingRole(staff)) return true
  if (staff && isStaffRole(staff)) return false
  return Boolean(primaryCustomerRole(roles))
}

export function missingOnboardingSchema(error: { message?: string; code?: string } | null | undefined): boolean {
  if (!error) return false
  const message = (error.message ?? '').toLowerCase()
  const code = (error.code ?? '').toLowerCase()
  return (
    code === '42p01' ||
    code === '42703' ||
    code === 'pgrst202' ||
    code === 'pgrst204' ||
    code === 'pgrst205' ||
    message.includes('user_onboarding') ||
    message.includes('company_onboarding') ||
    message.includes('contracts_confirmed') ||
    message.includes('assign_company_kundennummer') ||
    message.includes('save_onboarding_profile') ||
    ((message.includes('does not exist') || message.includes('schema cache') || message.includes('could not find')) &&
      (message.includes('onboarding') || message.includes('logo_path') || message.includes('kundennummer')))
  )
}
