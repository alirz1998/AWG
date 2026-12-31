import { createClient } from '@/lib/supabase/server'
import { getAuthUser, getUserProjectRoles, unwrapOne } from '@/lib/auth-session'
import { filterDocumentsByRole, primaryCustomerRole, primaryStaffRole } from '@/lib/permissions'
import { missingOnboardingSchema } from '@/lib/onboarding'
import {
  buildSetupChecklist,
  customerCanInviteTeamMembers,
  profileIsComplete,
  type SetupChecklist,
} from '@/lib/setup-checklist'
import { getActiveViewAs } from '@/lib/view-as-server'

export async function markSetupViewed(kind: 'document' | 'meeting'): Promise<void> {
  const user = await getAuthUser()
  if (!user) return
  try {
    const supabase = await createClient()
    const column = kind === 'document' ? 'document_viewed_at' : 'meeting_viewed_at'
    const updated = await supabase
      .from('user_onboarding')
      .update({ [column]: new Date().toISOString() })
      .eq('user_id', user.id)
      .is(column, null)
    if (updated.error && missingOnboardingSchema(updated.error)) return
  } catch {
    // Ohne Migration bleibt die Seite nutzbar.
  }
}

export async function loadSetupChecklist(): Promise<SetupChecklist | null> {
  const user = await getAuthUser()
  if (!user) return null
  if (await getActiveViewAs()) return null

  const roles = await getUserProjectRoles()
  if (primaryStaffRole(roles) || !primaryCustomerRole(roles)) return null

  const projectRole = roles.find((row) => row.project_id)
  const project = unwrapOne(projectRole?.projects)
  const company = unwrapOne(project?.companies)
  if (!project?.id || !company?.id) return null

  const supabase = await createClient()
  const role = primaryCustomerRole(roles)
  const [{ data: documents }, { data: meeting }, onboarding, companyOnboarding, companyRow] = await Promise.all([
    supabase.from('documents').select('id, doc_type').eq('project_id', project.id).limit(20),
    supabase.from('meetings').select('id').eq('project_id', project.id).limit(1).maybeSingle(),
    supabase
      .from('user_onboarding')
      .select('document_viewed_at, meeting_viewed_at')
      .eq('user_id', user.id)
      .maybeSingle(),
    supabase
      .from('company_onboarding')
      .select('contact_first_name, contact_last_name, profile_completed_at, logo_path')
      .eq('company_id', company.id)
      .maybeSingle(),
    supabase.from('companies').select('name, logo_path').eq('id', company.id).maybeSingle(),
  ])

  if (onboarding.error && missingOnboardingSchema(onboarding.error)) return null

  const visibleDocs = filterDocumentsByRole(
    ((documents as { id: string; doc_type: string }[] | null) ?? []),
    role,
  )
  const firstName = typeof user.user_metadata?.vorname === 'string' ? user.user_metadata.vorname : ''
  const lastName = typeof user.user_metadata?.nachname === 'string' ? user.user_metadata.nachname : ''
  const logoPath =
    (typeof companyRow.data?.logo_path === 'string' && companyRow.data.logo_path) ||
    (typeof companyOnboarding.data?.logo_path === 'string' && companyOnboarding.data.logo_path) ||
    null

  return buildSetupChecklist({
    profileDone: profileIsComplete({
      firstName,
      lastName,
      companyName: typeof companyRow.data?.name === 'string' ? companyRow.data.name : company.name,
      contactFirstName:
        (typeof companyOnboarding.data?.contact_first_name === 'string' && companyOnboarding.data.contact_first_name) ||
        firstName,
      contactLastName:
        (typeof companyOnboarding.data?.contact_last_name === 'string' && companyOnboarding.data.contact_last_name) ||
        lastName,
      profileCompletedAt:
        typeof companyOnboarding.data?.profile_completed_at === 'string'
          ? companyOnboarding.data.profile_completed_at
          : null,
    }),
    logoDone: Boolean(logoPath),
    canInviteTeam: customerCanInviteTeamMembers(),
    hasDocument: visibleDocs.length > 0,
    hasMeeting: Boolean(meeting?.id),
    documentViewed: Boolean(onboarding.data?.document_viewed_at),
    meetingViewed: Boolean(onboarding.data?.meeting_viewed_at),
    projectId: project.id,
  })
}
