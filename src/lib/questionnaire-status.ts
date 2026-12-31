import { isMissingRelationError } from '@/lib/schema-missing'

export const QUESTIONNAIRE_SUBMISSIONS_TABLE = 'questionnaire_submissions'

export function isMissingQuestionnaireSubmissionsTable(
  error: { message?: string; code?: string } | null | undefined,
): boolean {
  return isMissingRelationError(error, QUESTIONNAIRE_SUBMISSIONS_TABLE)
}

export function questionnaireIsSubmitted(submittedAt: string | null | undefined): boolean {
  return typeof submittedAt === 'string' && submittedAt.trim().length > 0
}

export function customerCanEditQuestionnaire(submitted: boolean): boolean {
  return !submitted
}

export type CustomerQuestionnairePlacement = 'tab' | 'more-readonly' | 'hidden'

export function customerQuestionnairePlacement(input: {
  submitted: boolean
  hasCapability: boolean
}): CustomerQuestionnairePlacement {
  if (!input.hasCapability) return 'hidden'
  return input.submitted ? 'more-readonly' : 'tab'
}

export function staffCanUnlockQuestionnaire(staffRole: string | null | undefined): boolean {
  return staffRole === 'awg_admin' || staffRole === 'awg_team'
}

export function customerCanUnlockQuestionnaire(): boolean {
  return false
}

export function questionnaireMoreLabel(): string {
  return 'Fragebogen (ausgefüllt)'
}

export function questionnaireViewHref(projectId?: string | null): string {
  return projectId ? `/fragebogen?project=${projectId}` : '/fragebogen'
}
