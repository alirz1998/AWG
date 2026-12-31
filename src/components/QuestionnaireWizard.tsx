'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import {
  QUESTIONNAIRE_QUESTIONS,
  QUESTIONNAIRE_SECTIONS,
  type QuestionnaireAnswer,
  type QuestionnaireQuestion,
  countAnsweredQuestions,
  extraText,
  fieldA,
  fieldB,
  firstOpenSectionIndex,
  isQuestionAnswered,
  missingQuestions,
  optionsWithUnknown,
  orderLike,
  questionError,
  questionNumber,
  sectionIndexForKey,
  selectedChoices,
  selectedNogos,
} from '@/lib/questionnaire'

const fieldClass =
  'mt-2 w-full resize-y rounded-3xl border-none bg-[var(--field)] px-5 py-3 text-sm text-white placeholder:text-white/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white/70'

function ChoiceButton({
  role,
  pressed,
  onClick,
  children,
}: {
  role: 'radio' | 'checkbox'
  pressed: boolean
  onClick: () => void
  children: string
}) {
  return (
    <button
      type="button"
      role={role}
      aria-checked={pressed}
      onClick={onClick}
      className={`flex w-full items-start gap-3 rounded-2xl px-4 py-3 text-left text-sm transition active:scale-[0.99] ${
        pressed ? 'bg-[var(--field)] text-white ring-1 ring-white/80' : 'bg-[var(--surface)] text-white/85'
      }`}
    >
      <span
        aria-hidden
        className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center border ${
          role === 'radio' ? 'rounded-full' : 'rounded'
        } ${pressed ? 'border-white bg-white' : 'border-white/40'}`}
      >
        {pressed && (
          <span
            className={`bg-[var(--field)] ${role === 'radio' ? 'h-2 w-2 rounded-full' : 'h-2 w-2 rounded-sm'}`}
          />
        )}
      </span>
      <span>{children}</span>
    </button>
  )
}

function FreeText({
  id,
  label,
  labelledBy,
  value,
  placeholder,
  required,
  invalid,
  onChange,
}: {
  id: string
  label?: string
  labelledBy?: string
  value: string
  placeholder?: string
  required?: boolean
  invalid?: boolean
  onChange: (value: string) => void
}) {
  return (
    <div className="mt-4">
      {label && (
        <label htmlFor={id} className="block text-sm leading-snug text-white/75">
          {label}
        </label>
      )}
      <textarea
        id={id}
        rows={3}
        value={value}
        placeholder={placeholder}
        aria-labelledby={labelledBy}
        aria-required={required || undefined}
        aria-invalid={invalid || undefined}
        onChange={(event) => onChange(event.target.value)}
        className={fieldClass}
      />
    </div>
  )
}

function QuestionCard({
  question,
  answer,
  invalid,
  onChange,
  onToggleChoices,
  onToggleNogos,
}: {
  question: QuestionnaireQuestion
  answer: QuestionnaireAnswer
  invalid: boolean
  onChange: (patch: Partial<QuestionnaireAnswer>) => void
  onToggleChoices: (option: string, catalog: string[]) => void
  onToggleNogos: (option: string, catalog: string[]) => void
}) {
  const error = invalid ? questionError(question, answer) : null
  const number = questionNumber(question.key)
  const knownChoice = fieldA(answer)
  const choiceOptions =
    question.type === 'single' || question.type === 'single_plus_multi'
      ? optionsWithUnknown(question.options, knownChoice ? [knownChoice] : [])
      : []
  const multiSelected = question.type === 'multi' ? new Set(selectedChoices(answer)) : new Set<string>()
  const multiOptions = question.type === 'multi' ? optionsWithUnknown(question.options, [...multiSelected]) : []
  const nogoSelected = question.type === 'single_plus_multi' ? new Set(selectedNogos(answer)) : new Set<string>()
  const nogoOptions =
    question.type === 'single_plus_multi' ? optionsWithUnknown(question.multiOptions, [...nogoSelected]) : []

  return (
    <div
      id={`frage-${question.key}`}
      className={`scroll-mt-60 rounded-3xl bg-[var(--card)] p-4 sm:p-5 ${
        error ? 'ring-1 ring-red-300/80' : ''
      }`}
    >
      <p className="text-xs text-white/50">
        Frage {number} von {QUESTIONNAIRE_QUESTIONS.length}
      </p>
      <p id={`frage-${question.key}-label`} className="mt-1 text-sm font-medium leading-snug">
        {question.label}
      </p>
      {question.help && <p className="mt-1 text-xs leading-relaxed text-white/60">{question.help}</p>}

      {question.type === 'text' && (
        <FreeText
          id={`frage-${question.key}-text`}
          labelledBy={`frage-${question.key}-label`}
          value={answer.choice}
          placeholder={question.placeholder}
          required={question.required}
          invalid={Boolean(error)}
          onChange={(value) => onChange({ choice: value })}
        />
      )}

      {question.type === 'single' && (
        <div className="mt-3 space-y-2" role="radiogroup" aria-labelledby={`frage-${question.key}-label`}>
          {choiceOptions.map((option) => (
            <ChoiceButton
              key={option}
              role="radio"
              pressed={answer.choice === option}
              onClick={() => onChange({ choice: option })}
            >
              {option}
            </ChoiceButton>
          ))}
        </div>
      )}

      {question.type === 'multi' && (
        <div className="mt-3 space-y-2" role="group" aria-labelledby={`frage-${question.key}-label`}>
          {multiOptions.map((option) => (
            <ChoiceButton
              key={option}
              role="checkbox"
              pressed={multiSelected.has(option)}
              onClick={() => onToggleChoices(option, question.options)}
            >
              {option}
            </ChoiceButton>
          ))}
        </div>
      )}

      {question.type === 'dual_text' && (
        <div className="space-y-1">
          <FreeText
            id={`frage-${question.key}-a`}
            label={question.fieldA.label}
            value={answer.choice}
            placeholder={question.fieldA.placeholder}
            required
            invalid={Boolean(error) && !fieldA(answer)}
            onChange={(value) => onChange({ choice: value })}
          />
          <FreeText
            id={`frage-${question.key}-b`}
            label={question.fieldB.label}
            value={answer.zusatz}
            placeholder={question.fieldB.placeholder}
            required
            invalid={Boolean(error) && !fieldB(answer)}
            onChange={(value) => onChange({ zusatz: value })}
          />
        </div>
      )}

      {question.type === 'single_plus_multi' && (
        <div className="mt-3 space-y-4">
          <div>
            <p className="mb-2 text-xs font-medium uppercase tracking-wide text-white/50">{question.singleLabel}</p>
            <div className="space-y-2" role="radiogroup" aria-label={question.singleLabel}>
              {choiceOptions.map((option) => (
                <ChoiceButton
                  key={option}
                  role="radio"
                  pressed={answer.choice === option}
                  onClick={() => onChange({ choice: option })}
                >
                  {option}
                </ChoiceButton>
              ))}
            </div>
          </div>
          <div>
            <p className="mb-2 text-xs font-medium uppercase tracking-wide text-white/50">
              {question.multiLabel} <span className="normal-case tracking-normal text-white/40">optional</span>
            </p>
            <div className="space-y-2" role="group" aria-label={question.multiLabel}>
              {nogoOptions.map((option) => (
                <ChoiceButton
                  key={option}
                  role="checkbox"
                  pressed={nogoSelected.has(option)}
                  onClick={() => onToggleNogos(option, question.multiOptions)}
                >
                  {option}
                </ChoiceButton>
              ))}
            </div>
          </div>
        </div>
      )}

      {question.type !== 'dual_text' && question.type !== 'text' && question.extra && (
        <FreeText
          id={`frage-${question.key}-extra`}
          label={question.extra.label}
          value={answer.zusatz}
          placeholder={question.extra.placeholder}
          required={question.extra.required}
          invalid={Boolean(error) && question.extra.required && !extraText(answer)}
          onChange={(value) => onChange({ zusatz: value })}
        />
      )}

      {error && (
        <p className="mt-3 text-sm text-red-200" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}

export default function QuestionnaireWizard({
  companyName,
  backHref,
  initialAnswers,
  onSave,
  preview = false,
  finalizeLabel = 'Speichern',
}: {
  companyName: string | null
  backHref: string
  initialAnswers: Record<string, QuestionnaireAnswer>
  onSave: (answers: Record<string, QuestionnaireAnswer>, mode: 'draft' | 'final') => Promise<string | null>
  preview?: boolean
  finalizeLabel?: string
}) {
  const [answers, setAnswers] = useState(initialAnswers)
  const [step, setStep] = useState(() => firstOpenSectionIndex(initialAnswers))
  const [invalidKeys, setInvalidKeys] = useState<Set<string>>(new Set())
  const [saving, setSaving] = useState(false)
  const [status, setStatus] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null)
  const [scrollTick, setScrollTick] = useState(0)
  const scrollMode = useRef<'top' | 'question' | null>(null)
  const focusKey = useRef<string | null>(null)

  const section = QUESTIONNAIRE_SECTIONS[step] ?? QUESTIONNAIRE_SECTIONS[0]
  const answered = countAnsweredQuestions(answers)
  const total = QUESTIONNAIRE_QUESTIONS.length
  const lastStep = QUESTIONNAIRE_SECTIONS.length - 1

  useEffect(() => {
    const mode = scrollMode.current
    scrollMode.current = null
    if (!mode) return
    const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
    if (mode === 'question' && focusKey.current) {
      document.getElementById(`frage-${focusKey.current}`)?.scrollIntoView({ behavior, block: 'start' })
      return
    }
    document.getElementById('fragebogen-top')?.scrollIntoView({ behavior, block: 'start' })
  }, [scrollTick])

  function clearInvalid(key: string) {
    setInvalidKeys((prev) => {
      if (!prev.has(key)) return prev
      const next = new Set(prev)
      next.delete(key)
      return next
    })
  }

  function patchAnswer(key: string, patch: Partial<QuestionnaireAnswer>) {
    setAnswers((prev) => {
      const current = prev[key] ?? { choice: '', zusatz: '' }
      return { ...prev, [key]: { ...current, ...patch } }
    })
    clearInvalid(key)
    setStatus(null)
  }

  function toggleList(key: string, field: 'choices' | 'nogos', option: string, catalog: string[]) {
    setAnswers((prev) => {
      const current = prev[key] ?? { choice: '', zusatz: '' }
      const selected = field === 'choices' ? selectedChoices(current) : selectedNogos(current)
      const next = selected.includes(option) ? selected.filter((item) => item !== option) : [...selected, option]
      const ordered = orderLike(catalog, next)
      if (field === 'choices') {
        return { ...prev, [key]: { ...current, choices: ordered, choice: ordered.join(', ') } }
      }
      return { ...prev, [key]: { ...current, nogos: ordered } }
    })
    clearInvalid(key)
    setStatus(null)
  }

  function goTo(index: number) {
    scrollMode.current = 'top'
    setStep(index)
    setScrollTick((tick) => tick + 1)
  }

  async function persist(mode: 'draft' | 'final') {
    if (saving) return

    if (preview || mode === 'final') {
      const missing = missingQuestions(answers)
      if (missing.length > 0) {
        const first = missing[0]
        setInvalidKeys(new Set(missing.map((question) => question.key)))
        setStatus({
          tone: 'error',
          text: `Noch ${missing.length} Pflichtangabe${missing.length === 1 ? '' : 'n'} offen.`,
        })
        focusKey.current = first.key
        scrollMode.current = 'question'
        setStep(sectionIndexForKey(first.key))
        setScrollTick((tick) => tick + 1)
        return
      }
    }

    if (preview) {
      setInvalidKeys(new Set())
      setStatus({
        tone: 'ok',
        text: 'Vorschau geprüft – alle Pflichtfelder passen (keine Daten gespeichert)',
      })
      return
    }

    setSaving(true)
    setStatus(null)
    try {
      const error = await onSave(answers, mode)
      if (error) {
        setStatus({ tone: 'error', text: error })
        return
      }
      const complete = missingQuestions(answers).length === 0
      setStatus({
        tone: 'ok',
        text:
          mode === 'draft' && !complete
            ? 'Zwischenstand gespeichert. Du kannst später weitermachen.'
            : 'Gespeichert.',
      })
    } catch {
      setStatus({ tone: 'error', text: 'Antworten konnten nicht gespeichert werden.' })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div id="fragebogen-top" className="mx-auto max-w-2xl scroll-mt-[calc(var(--staff-bar,0px)+1rem)] px-4 py-6 pb-24 sm:px-8 sm:py-8">
      <Link href={backHref} className="text-sm text-white/60 underline">
        ← Zurück
      </Link>
      {preview && (
        <p className="mt-4 rounded-2xl border border-white/15 bg-white/5 px-4 py-3 text-sm leading-relaxed text-white/75">
          Admin-Vorschau – du kannst alle 4 Abschnitte und 12 Fragen komplett durchklicken und testen. Antworten
          werden in der Vorschau nicht in der Datenbank gespeichert.
        </p>
      )}
      {companyName && <p className="mt-4 text-sm text-white/70">{companyName}</p>}
      <h1 className="mt-1 text-2xl font-light">Zielgruppenanalyse</h1>
      <p className="mt-1 text-sm text-white/70">
        {preview
          ? 'Dieselbe Ansicht wie für Kunden.'
          : 'Zwölf Fragen in vier Abschnitten. Zwischenspeichern geht jederzeit.'}
      </p>

      <div className="sticky top-[var(--staff-bar,0px)] z-20 -mx-4 mt-5 border-b border-white/10 bg-[var(--background)] px-4 py-3 sm:-mx-8 sm:px-8">
        <div className="mb-2 flex items-baseline justify-between gap-3 text-xs text-white/70">
          <span>
            {answered} von {total} Pflichtangaben
          </span>
          <span>
            Abschnitt {step + 1} von {QUESTIONNAIRE_SECTIONS.length}
          </span>
        </div>
        <div
          className="mb-3 h-1.5 overflow-hidden rounded-full bg-white/15"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={answered}
          aria-label="Ausgefüllte Pflichtangaben"
        >
          <div
            className="h-full rounded-full bg-white transition-all"
            style={{ width: `${total === 0 ? 0 : (answered / total) * 100}%` }}
          />
        </div>
        {status && (
          <p
            className={`mb-2 text-sm ${status.tone === 'ok' ? 'text-green-300' : 'text-red-200'}`}
            role="status"
            aria-live="polite"
          >
            {status.text}
          </p>
        )}
        <nav aria-label="Abschnitte">
          <ol className="grid grid-cols-4 gap-1.5">
            {QUESTIONNAIRE_SECTIONS.map((item, index) => {
              const active = index === step
              const complete = item.questions.every((question) => isQuestionAnswered(question, answers[question.key]))
              const hasError = item.questions.some((question) => invalidKeys.has(question.key))
              return (
                <li key={item.key}>
                  <button
                    type="button"
                    aria-current={active ? 'step' : undefined}
                    onClick={() => goTo(index)}
                    className={`flex w-full flex-col items-center gap-1 rounded-2xl px-1 py-2 text-center transition active:scale-[0.98] ${
                      active ? 'bg-[var(--field)] text-white' : 'text-white/75'
                    } ${hasError ? 'ring-1 ring-red-300/80' : ''}`}
                  >
                    <span
                      className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] ${
                        active
                          ? 'bg-white text-[var(--field)]'
                          : complete
                            ? 'bg-white/10 text-white'
                            : 'bg-white/10 text-white/70'
                      }`}
                    >
                      {complete ? '✓' : index + 1}
                    </span>
                    <span className="text-[11px] leading-tight sm:text-xs">{item.shortLabel}</span>
                  </button>
                </li>
              )
            })}
          </ol>
        </nav>
      </div>

      <section className="mt-6" aria-labelledby="fragebogen-abschnitt">
        <h2 id="fragebogen-abschnitt" className="text-lg font-medium">
          {section.label}
        </h2>
        <p className="mt-1 text-sm text-white/65">{section.description}</p>
        <div className={`mt-4 space-y-4 ${saving ? 'pointer-events-none opacity-70' : ''}`}>
          {section.questions.map((question) => (
            <QuestionCard
              key={question.key}
              question={question}
              answer={answers[question.key] ?? { choice: '', zusatz: '' }}
              invalid={invalidKeys.has(question.key)}
              onChange={(patch) => patchAnswer(question.key, patch)}
              onToggleChoices={(option, catalog) => toggleList(question.key, 'choices', option, catalog)}
              onToggleNogos={(option, catalog) => toggleList(question.key, 'nogos', option, catalog)}
            />
          ))}
        </div>
      </section>

      <div className="mt-6 flex flex-col gap-2">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => goTo(Math.max(0, step - 1))}
            disabled={step === 0 || saving}
            className="w-28 rounded-full border border-white/30 px-4 py-3 text-sm font-medium disabled:opacity-40"
          >
            Zurück
          </button>
          {step < lastStep ? (
            <button
              type="button"
              onClick={() => goTo(step + 1)}
              disabled={saving}
              className="flex-1 rounded-full bg-[var(--cta)] px-4 py-3 text-sm font-medium text-[var(--cta-text)] transition active:scale-95 disabled:opacity-50"
            >
              Weiter
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void persist('final')}
              disabled={saving}
              className="flex-1 rounded-full bg-[var(--cta)] px-4 py-3 text-sm font-medium text-[var(--cta-text)] transition active:scale-95 disabled:opacity-50"
            >
              {saving ? 'Wird gespeichert...' : finalizeLabel}
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={() => void persist('draft')}
          disabled={saving}
          className="w-full rounded-full border border-white/30 px-4 py-3 text-sm font-medium transition active:scale-95 disabled:opacity-50"
        >
          {saving ? 'Wird gespeichert...' : 'Zwischenspeichern'}
        </button>
        {step < lastStep && (
          <button
            type="button"
            onClick={() => void persist('final')}
            disabled={saving}
            className="py-1 text-sm text-white/60 underline disabled:opacity-50"
          >
            Pflichtfelder prüfen und speichern
          </button>
        )}
        <p className="text-center text-xs text-white/45">
          {preview
            ? 'In der Vorschau prüfen die Buttons nur die Pflichtfelder und speichern nichts.'
            : 'Zwischenspeichern sichert den Stand, auch wenn noch etwas offen ist.'}
        </p>
      </div>
    </div>
  )
}
