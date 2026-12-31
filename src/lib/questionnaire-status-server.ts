import { createClient } from '@/lib/supabase/server'
import {
  isMissingQuestionnaireSubmissionsTable,
  questionnaireIsSubmitted,
} from '@/lib/questionnaire-status'

type SupabaseServerClient = Awaited<ReturnType<typeof createClient>>

export async function loadQuestionnaireSubmitted(
  supabase: SupabaseServerClient,
  projectId: string | null | undefined,
): Promise<boolean> {
  if (!projectId) return false

  const { data, error } = await supabase
    .from('questionnaire_submissions')
    .select('submitted_at')
    .eq('project_id', projectId)
    .maybeSingle()

  if (error) {
    if (isMissingQuestionnaireSubmissionsTable(error)) return false
    return false
  }

  return questionnaireIsSubmitted(
    data && typeof data.submitted_at === 'string' ? data.submitted_at : null,
  )
}

export async function loadQuestionnaireSubmissionsByProject(
  supabase: SupabaseServerClient,
  projectIds: string[],
): Promise<Record<string, boolean>> {
  const result: Record<string, boolean> = {}
  for (const id of projectIds) result[id] = false
  if (projectIds.length === 0) return result

  const { data, error } = await supabase
    .from('questionnaire_submissions')
    .select('project_id, submitted_at')
    .in('project_id', projectIds)

  if (error) return result

  for (const row of data ?? []) {
    if (typeof row.project_id !== 'string') continue
    result[row.project_id] = questionnaireIsSubmitted(
      typeof row.submitted_at === 'string' ? row.submitted_at : null,
    )
  }
  return result
}
