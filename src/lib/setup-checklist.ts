export type ChecklistItemId = 'profil' | 'logo' | 'dokument' | 'meeting'

export type ChecklistItem = {
  id: ChecklistItemId
  label: string
  done: boolean
  optional: boolean
  href: string | null
}

export type SetupChecklistInput = {
  profileDone: boolean
  logoDone: boolean
  canInviteTeam: boolean
  hasDocument: boolean
  hasMeeting: boolean
  documentViewed: boolean
  meetingViewed: boolean
  projectId: string | null
}

export type SetupChecklist = {
  items: ChecklistItem[]
  doneCount: number
  totalCount: number
  complete: boolean
  progressLabel: string
}

export function customerCanInviteTeamMembers(): boolean {
  // Kunden haben heute kein Einladungsrecht. invites.customer gilt nur für AWG-Team.
  return false
}

export function buildSetupChecklist(input: SetupChecklistInput): SetupChecklist {
  const projectQuery = input.projectId ? `?project=${input.projectId}` : ''
  const items: ChecklistItem[] = [
    {
      id: 'profil',
      label: 'Profil vervollständigt',
      done: input.profileDone,
      optional: false,
      href: '/onboarding',
    },
    {
      id: 'logo',
      label: 'Logo (freiwillig)',
      done: input.logoDone,
      optional: true,
      href: '/profil',
    },
  ]

  if (input.canInviteTeam) {
    // Bleibt ungenutzt, solange Kunden niemanden einladen dürfen.
  }

  if (input.hasDocument) {
    items.push({
      id: 'dokument',
      label: 'Erstes Dokument angesehen',
      done: input.documentViewed,
      optional: false,
      href: `/projekt/dokumente${projectQuery}`,
    })
  } else if (input.hasMeeting) {
    items.push({
      id: 'meeting',
      label: 'Erstes Meeting angesehen',
      done: input.meetingViewed,
      optional: false,
      href: `/projekt/meetings${projectQuery}`,
    })
  }

  const required = items.filter((item) => !item.optional)
  const doneCount = required.filter((item) => item.done).length
  const totalCount = required.length
  return {
    items,
    doneCount,
    totalCount,
    complete: totalCount > 0 && doneCount === totalCount,
    progressLabel: `${doneCount} von ${totalCount} erledigt`,
  }
}

export function profileIsComplete(input: {
  firstName: string | null | undefined
  lastName: string | null | undefined
  companyName: string | null | undefined
  contactFirstName: string | null | undefined
  contactLastName: string | null | undefined
  profileCompletedAt: string | null | undefined
}): boolean {
  if (input.profileCompletedAt) return true
  return Boolean(
    input.firstName?.trim() &&
      input.lastName?.trim() &&
      input.companyName?.trim() &&
      input.contactFirstName?.trim() &&
      input.contactLastName?.trim(),
  )
}
