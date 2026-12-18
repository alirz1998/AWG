'use client'

import QuestionnaireWizard from '@/components/QuestionnaireWizard'
import type { QuestionnaireAnswer } from '@/lib/questionnaire'

export default function PreviewQuestionnaire({
  companyName,
  backHref,
  initialAnswers,
}: {
  companyName: string | null
  backHref: string
  initialAnswers: Record<string, QuestionnaireAnswer>
}) {
  return (
    <QuestionnaireWizard
      preview
      companyName={companyName}
      backHref={backHref}
      initialAnswers={initialAnswers}
      onSave={async () => null}
    />
  )
}
