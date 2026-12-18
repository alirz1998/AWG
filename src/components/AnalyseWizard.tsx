'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { PillarBars, ScoreHero } from '@/components/MarketingReport'
import { QUESTIONS, buildAnalysis, type AnswerMap, type QuestionId } from '@/lib/marketing-analysis'

type Phase = 'company' | 'questions' | 'unlock'

const fieldClass =
  'mt-1 w-full rounded-full border-none bg-[var(--field)] px-5 py-3 text-white placeholder:text-white/40'

export default function AnalyseWizard() {
  const router = useRouter()
  const [phase, setPhase] = useState<Phase>('company')
  const [questionIndex, setQuestionIndex] = useState(0)
  const [companyName, setCompanyName] = useState('')
  const [website, setWebsite] = useState('')
  const [contactName, setContactName] = useState('')
  const [email, setEmail] = useState('')
  const [newsletterOptIn, setNewsletterOptIn] = useState(false)
  const [fax, setFax] = useState('')
  const [answers, setAnswers] = useState<Partial<Record<QuestionId, string>>>({})
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [softDone, setSoftDone] = useState(false)

  const question = QUESTIONS[questionIndex]
  const answerMap = useMemo(() => completeAnswers(answers), [answers])
  const analysis = answerMap ? buildAnalysis(answerMap) : null

  function selectOption(questionId: QuestionId, optionId: string) {
    setAnswers((current) => ({ ...current, [questionId]: optionId }))
  }

  function goNextQuestion() {
    if (!question || !answers[question.id]) return
    if (questionIndex < QUESTIONS.length - 1) {
      setQuestionIndex((index) => index + 1)
      return
    }
    setPhase('unlock')
  }

  async function handleUnlock(e: React.FormEvent) {
    e.preventDefault()
    if (!answerMap) return
    setLoading(true)
    setError(null)

    try {
      const response = await fetch('/api/analyse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          companyName,
          contactName,
          website,
          email,
          newsletterOptIn,
          fax,
          answers: answerMap,
        }),
      })
      const data = (await response.json()) as { error?: string; reportUrl?: string; ok?: boolean }
      if (!response.ok) {
        setError(data.error || 'Die Analyse konnte gerade nicht gespeichert werden.')
        setLoading(false)
        return
      }
      if (data.reportUrl) {
        router.push(data.reportUrl)
        return
      }
      setSoftDone(true)
      setLoading(false)
    } catch {
      setError('Die Analyse konnte gerade nicht gespeichert werden. Bitte versuch es gleich noch einmal.')
      setLoading(false)
    }
  }

  if (softDone) {
    return (
      <div className="mx-auto max-w-lg px-6 py-16">
        <div className="rounded-3xl bg-[var(--card)] p-8 text-center shadow-sm">
          <h1 className="text-2xl font-light">Danke</h1>
          <p className="mt-3 text-sm leading-relaxed text-white/75">
            Wir haben deine Anfrage aufgenommen. Wenn das ein Versehen war, lade die Seite neu und sende das Formular noch einmal.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-2xl px-6 py-8">
      <Progress phase={phase} questionIndex={questionIndex} />

      {phase === 'company' && (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (!companyName.trim()) {
              setError('Bitte den Firmennamen angeben.')
              return
            }
            setError(null)
            setPhase('questions')
          }}
          className="rounded-3xl bg-[var(--card)] p-6 shadow-sm sm:p-8"
        >
          <h1 className="text-2xl font-light">Kostenlose Marketinganalyse</h1>
          <p className="mt-2 text-sm leading-relaxed text-white/75">
            In etwa einer Minute siehst du, wo euer Marketing steht — mit Reifegrad, größtem blindem Fleck und drei Schritten für die nächsten 14 Tage. Unverbindlich.
          </p>

          <div className="mt-6 space-y-4">
            <div>
              <label htmlFor="companyName" className="block text-sm font-medium">
                Firmenname
              </label>
              <input
                id="companyName"
                required
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                className={fieldClass}
                autoComplete="organization"
              />
            </div>
            <div>
              <label htmlFor="website" className="block text-sm font-medium">
                Website <span className="font-normal text-white/50">(optional)</span>
              </label>
              <input
                id="website"
                type="text"
                inputMode="url"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                placeholder="beispiel.at"
                className={fieldClass}
                autoComplete="url"
              />
            </div>
            <div>
              <label htmlFor="contactName" className="block text-sm font-medium">
                Ansprechperson <span className="font-normal text-white/50">(optional)</span>
              </label>
              <input
                id="contactName"
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                className={fieldClass}
                autoComplete="name"
              />
            </div>
          </div>

          <Honeypot value={fax} onChange={setFax} />

          {error && <p className="mt-4 text-sm text-red-300">{error}</p>}

          <button
            type="submit"
            className="mt-6 w-full rounded-full bg-[var(--field)] px-4 py-3 font-medium text-white transition active:scale-95 active:brightness-90"
          >
            Weiter zu den Fragen
          </button>
        </form>
      )}

      {phase === 'questions' && question && (
        <div className="rounded-3xl bg-[var(--card)] p-6 shadow-sm sm:p-8">
          <p className="text-xs uppercase tracking-[0.14em] text-white/50">
            Frage {questionIndex + 1} von {QUESTIONS.length}
          </p>
          <h1 className="mt-2 text-2xl font-light">{question.prompt}</h1>
          <fieldset className="mt-5 space-y-2">
            <legend className="sr-only">{question.prompt}</legend>
            {question.options.map((option) => {
              const selected = answers[question.id] === option.id
              return (
                <label
                  key={option.id}
                  className={`block cursor-pointer rounded-2xl px-4 py-3 text-sm leading-relaxed transition active:scale-[0.99] ${
                    selected ? 'bg-[var(--field)] ring-2 ring-white/80' : 'bg-[var(--surface)] hover:brightness-110'
                  }`}
                >
                  <input
                    type="radio"
                    name={question.id}
                    value={option.id}
                    checked={selected}
                    onChange={() => selectOption(question.id, option.id)}
                    className="sr-only"
                  />
                  {option.label}
                </label>
              )
            })}
          </fieldset>
          <div className="mt-6 flex gap-3">
            <button
              type="button"
              onClick={() => {
                if (questionIndex === 0) setPhase('company')
                else setQuestionIndex((index) => index - 1)
              }}
              className="rounded-full border border-white/25 px-4 py-3 text-sm font-medium transition active:scale-95"
            >
              Zurück
            </button>
            <button
              type="button"
              disabled={!answers[question.id]}
              onClick={goNextQuestion}
              className="flex-1 rounded-full bg-[var(--field)] px-4 py-3 text-sm font-medium text-white transition active:scale-95 active:brightness-90 disabled:opacity-40 disabled:active:scale-100"
            >
              {questionIndex === QUESTIONS.length - 1 ? 'Score anzeigen' : 'Weiter'}
            </button>
          </div>
        </div>
      )}

      {phase === 'unlock' && analysis && (
        <div>
          <ScoreHero score={analysis.score} categoryLabel={analysis.categoryLabel} categorySummary={analysis.categorySummary} />

          <section className="mt-4 rounded-3xl bg-[var(--card)] p-6 shadow-sm">
            <h2 className="mb-4 text-lg font-light">Die fünf Säulen</h2>
            <PillarBars pillars={analysis.pillars} />
          </section>

          <section className="mt-4 rounded-3xl bg-[var(--surface)] p-6 shadow-sm">
            <h2 className="text-lg font-light">Die volle Auswertung</h2>
            <ul className="mt-3 space-y-1 text-sm text-white/75">
              <li>Scharfe Diagnose eures größten blinden Flecks</li>
              <li>3 Quick-Wins für die nächsten 14 Tage</li>
              <li>2 Fragen zum Weiterdenken</li>
            </ul>
            <p className="mt-3 text-sm text-white/60">
              Gib deine E-Mail an, dann öffnet sich der Bericht. Wenn du eine Website angegeben hast, prüfen wir sie dabei technisch mit. Speichern kannst du den Bericht über den Link.
            </p>
          </section>

          <form onSubmit={handleUnlock} className="relative mt-4 rounded-3xl bg-[var(--card)] p-6 shadow-sm">
            <Honeypot value={fax} onChange={setFax} />
            <label htmlFor="email" className="block text-sm font-medium">
              E-Mail-Adresse
            </label>
            <input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              className={fieldClass}
            />

            <label className="mt-4 flex items-start gap-3 text-sm leading-relaxed text-white/80">
              <input
                type="checkbox"
                checked={newsletterOptIn}
                onChange={(e) => setNewsletterOptIn(e.target.checked)}
                className="mt-1 h-4 w-4 shrink-0 accent-white"
              />
              <span>
                Ich möchte gelegentlich Marketing-Tipps und den Newsletter von AWG erhalten. Ich kann diese Einwilligung jederzeit widerrufen, zum Beispiel über den Abmeldelink in jeder E-Mail.
              </span>
            </label>

            <p className="mt-4 text-xs leading-relaxed text-white/55">
              Mit dem Absenden speichern wir Firma, Antworten und E-Mail, um dir die Auswertung bereitzustellen und dich zu deiner Anfrage kontaktieren zu können. Mehr dazu in der{' '}
              <a href="https://awgit.at/datenschutzerklaerung" className="underline" target="_blank" rel="noopener noreferrer">
                Datenschutzerklärung
              </a>
              .
            </p>

            {error && <p className="mt-4 text-sm text-red-300">{error}</p>}

            <div className="mt-5 flex gap-3">
              <button
                type="button"
                onClick={() => {
                  setPhase('questions')
                  setQuestionIndex(QUESTIONS.length - 1)
                }}
                className="rounded-full border border-white/25 px-4 py-3 text-sm font-medium transition active:scale-95"
              >
                Zurück
              </button>
              <button
                type="submit"
                disabled={loading}
                className="flex-1 rounded-full bg-[var(--field)] px-4 py-3 text-sm font-medium text-white transition active:scale-95 active:brightness-90 disabled:opacity-50 disabled:active:scale-100"
              >
                {loading ? 'Wird gespeichert...' : 'Auswertung freischalten'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}

function completeAnswers(answers: Partial<Record<QuestionId, string>>): AnswerMap | null {
  for (const question of QUESTIONS) {
    if (!answers[question.id]) return null
  }
  return answers as AnswerMap
}

function Progress({ phase, questionIndex }: { phase: Phase; questionIndex: number }) {
  const label = phase === 'company' ? 'Angaben' : phase === 'questions' ? `Frage ${questionIndex + 1} von ${QUESTIONS.length}` : 'Auswertung'
  const width = phase === 'company' ? 8 : phase === 'questions' ? 12 + ((questionIndex + 1) / QUESTIONS.length) * 70 : 100
  return (
    <div className="mb-4">
      <div className="mb-2 flex justify-between text-xs text-white/50">
        <span>{label}</span>
        <span>{phase === 'unlock' ? 'Schritt 2 von 2' : 'Schritt 1 von 2'}</span>
      </div>
      <div className="h-1 overflow-hidden rounded-full bg-white/15">
        <div className="h-full rounded-full bg-white transition-all" style={{ width: `${width}%` }} />
      </div>
    </div>
  )
}

function Honeypot({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <div className="absolute -left-[9999px] h-0 overflow-hidden" aria-hidden="true">
      <label>
        Fax
        <input
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      </label>
    </div>
  )
}
