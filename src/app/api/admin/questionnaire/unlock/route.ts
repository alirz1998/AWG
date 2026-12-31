import { NextResponse } from 'next/server'
import { getAuthUser, getUserProjectRoles } from '@/lib/auth-session'
import { primaryStaffRole } from '@/lib/permissions'
import { staffCanUnlockQuestionnaire } from '@/lib/questionnaire-status'
import { isMissingQuestionnaireSubmissionsTable } from '@/lib/questionnaire-status'
import { createClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function POST(request: Request) {
  const user = await getAuthUser()
  if (!user) {
    return NextResponse.json({ error: 'Nicht angemeldet.' }, { status: 401 })
  }

  const roles = await getUserProjectRoles()
  const staffRole = primaryStaffRole(roles)
  if (!staffCanUnlockQuestionnaire(staffRole)) {
    return NextResponse.json({ error: 'Nur AWG darf den Fragebogen wieder freigeben.' }, { status: 403 })
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Die Angaben konnten nicht gelesen werden.' }, { status: 400 })
  }

  const projectId =
    body && typeof body === 'object' && 'projectId' in body ? (body as { projectId?: unknown }).projectId : null
  if (typeof projectId !== 'string' || !UUID.test(projectId)) {
    return NextResponse.json({ error: 'Ungültiges Projekt.' }, { status: 400 })
  }

  const supabase = await createClient()
  const { data: project } = await supabase.from('projects').select('id').eq('id', projectId).maybeSingle()
  if (!project) {
    return NextResponse.json({ error: 'Projekt nicht gefunden.' }, { status: 404 })
  }

  const { error } = await supabase.from('questionnaire_submissions').delete().eq('project_id', projectId)
  if (error) {
    if (isMissingQuestionnaireSubmissionsTable(error)) {
      return NextResponse.json(
        { error: 'Die Sperre ist in der Datenbank noch nicht eingerichtet.' },
        { status: 503 },
      )
    }
    return NextResponse.json({ error: 'Der Fragebogen konnte nicht freigegeben werden.' }, { status: 500 })
  }

  return NextResponse.json({ ok: true })
}
