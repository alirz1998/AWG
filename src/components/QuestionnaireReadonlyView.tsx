import Link from 'next/link'
import QuestionnaireAnswerList from '@/components/QuestionnaireAnswerList'
import type { QuestionnaireAnswer } from '@/lib/questionnaire'

export default function QuestionnaireReadonlyView({
  companyName,
  backHref,
  answers,
}: {
  companyName: string | null
  backHref: string
  answers: Record<string, QuestionnaireAnswer>
}) {
  return (
    <div className="mx-auto max-w-2xl px-4 py-6 pb-24 sm:px-8 sm:py-8">
      <Link href={backHref} className="text-sm text-white/60 underline">
        ← Zurück
      </Link>
      {companyName ? <p className="mt-4 text-sm text-white/70">{companyName}</p> : null}
      <h1 className="mt-1 text-2xl font-light">Fragebogen (ausgefüllt)</h1>
      <p className="mt-2 text-sm leading-relaxed text-white/70">
        Du hast den Fragebogen abgeschickt. Hier kannst du deine Angaben nur ansehen. Wenn etwas geändert
        werden soll, sag AWG Bescheid.
      </p>
      <div className="mt-6">
        <QuestionnaireAnswerList answers={answers} />
      </div>
    </div>
  )
}
