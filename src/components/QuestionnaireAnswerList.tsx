import {
  QUESTIONNAIRE_SECTIONS,
  answerBlocks,
  legacyAnswerGroups,
  type AnswerBlock,
  type QuestionnaireAnswer,
} from '@/lib/questionnaire'

function AnswerBlocks({ blocks }: { blocks: AnswerBlock[] }) {
  return (
    <div className="mt-1 space-y-2">
      {blocks.map((block, index) => (
        <div key={`${block.label ?? ''}-${index}`}>
          {block.label && <p className="text-xs leading-snug text-white/50">{block.label}</p>}
          {block.text && <p className="whitespace-pre-wrap break-words text-white/80">{block.text}</p>}
          {block.items && block.items.length > 0 && (
            <ul className="list-disc space-y-0.5 pl-4 text-white/80">
              {block.items.map((item) => (
                <li key={item} className="whitespace-pre-wrap break-words">
                  {item}
                </li>
              ))}
            </ul>
          )}
        </div>
      ))}
    </div>
  )
}

export default function QuestionnaireAnswerList({
  answers,
}: {
  answers: Record<string, QuestionnaireAnswer> | null | undefined
}) {
  const safeAnswers = answers && typeof answers === 'object' ? answers : {}
  const legacyGroups = legacyAnswerGroups(safeAnswers)

  return (
    <div className="space-y-4">
      {QUESTIONNAIRE_SECTIONS.map((section) => (
        <div key={section.key}>
          <h3 className="mb-2 text-sm font-medium text-white/70">{section.label}</h3>
          <ul className="space-y-2">
            {section.questions.map((question) => {
              const blocks = answerBlocks(question, safeAnswers[question.key])
              return (
                <li key={question.key} className="rounded-xl border border-white/10 bg-[var(--surface)] p-3 text-sm">
                  <p className="font-medium">{question.label}</p>
                  {blocks.length > 0 ? (
                    <AnswerBlocks blocks={blocks} />
                  ) : (
                    <p className="text-white/50">Noch nicht beantwortet.</p>
                  )}
                </li>
              )
            })}
          </ul>
        </div>
      ))}

      {legacyGroups.length > 0 && (
        <div>
          <h3 className="mb-1 text-sm font-medium text-white/70">Frühere Angaben</h3>
          <p className="mb-3 text-xs leading-relaxed text-white/50">
            Aus dem bisherigen Fragebogen. Diese Antworten bleiben gespeichert und werden vom neuen Bogen nicht
            überschrieben.
          </p>
          <div className="space-y-3">
            {legacyGroups.map((group) => (
              <div key={group.label}>
                <h4 className="mb-2 text-xs font-medium text-white/55">{group.label}</h4>
                <ul className="space-y-2">
                  {group.items.map((item) => (
                    <li key={item.key} className="rounded-xl border border-white/10 bg-[var(--surface)] p-3 text-sm">
                      <p className="font-medium">{item.label}</p>
                      <AnswerBlocks blocks={item.blocks} />
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
