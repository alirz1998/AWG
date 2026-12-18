// Zielgruppenanalyse fürs AWG-Onboarding.
//
// Speicherformat bleibt die Tabelle `questionnaire_responses`:
// `section`, `question_key` und `answer` (Text mit JSON).
// Jede Antwort enthält immer `choice` und `zusatz`, damit ältere Leser
// und bereits gespeicherte Zeilen gültig bleiben. Mehrfachauswahlen liegen
// zusätzlich in `choices` bzw. `nogos`, weil einzelne Optionen selbst
// Kommas enthalten und sich nicht verlustfrei aus einem String lesen lassen.
// Ältere Schlüssel (z. B. `altersgruppe`) werden nicht überschrieben.

export type ExtraField = {
  label: string
  placeholder?: string
  required: boolean
}

export type DualField = {
  label: string
  placeholder: string
}

type QuestionBase = {
  section: SectionKey
  key: string
  label: string
  help?: string
}

export type TextQuestion = QuestionBase & {
  type: 'text'
  required: boolean
  placeholder?: string
}

export type SingleQuestion = QuestionBase & {
  type: 'single'
  options: string[]
  extra?: ExtraField
}

export type MultiQuestion = QuestionBase & {
  type: 'multi'
  options: string[]
  /** Mindestanzahl gewählter Optionen. */
  min: number
  extra?: ExtraField
}

export type DualTextQuestion = QuestionBase & {
  type: 'dual_text'
  fieldA: DualField
  fieldB: DualField
}

export type SinglePlusMultiQuestion = QuestionBase & {
  type: 'single_plus_multi'
  singleLabel: string
  options: string[]
  multiLabel: string
  multiOptions: string[]
  extra?: ExtraField
}

export type QuestionnaireQuestion =
  | TextQuestion
  | SingleQuestion
  | MultiQuestion
  | DualTextQuestion
  | SinglePlusMultiQuestion

export type QuestionnaireAnswer = {
  choice: string
  zusatz: string
  /** Mehrfachauswahl. Quelle der Wahrheit, sobald gesetzt. */
  choices?: string[]
  /** No-Gos bei `single_plus_multi`. */
  nogos?: string[]
  /** Ältere oder alternative Freitext-Ablage. Wird beim Lesen berücksichtigt. */
  text?: string
  textB?: string
}

export type AnswerBlock = {
  label?: string
  text?: string
  items?: string[]
}

export type QuestionnaireSection = {
  key: SectionKey
  label: string
  shortLabel: string
  description: string
  questions: QuestionnaireQuestion[]
}

export type LegacyAnswerItem = {
  key: string
  label: string
  blocks: AnswerBlock[]
}

export type LegacyAnswerGroup = {
  label: string
  items: LegacyAnswerItem[]
}

const SECTION_META = [
  {
    key: 'geschaeft_angebot',
    label: 'Geschäft & Fokus-Angebot',
    shortLabel: 'Angebot',
    description: 'Welche Leistung wir in den Mittelpunkt stellen und was ein Auftrag wert ist.',
  },
  {
    key: 'wunschkunde_einwaende',
    label: 'Wunschkunde, Kaufauslöser & Einwände',
    shortLabel: 'Kunde',
    description: 'Wen wir ansprechen, was den Kauf auslöst und wo es vor dem Abschluss hakt.',
  },
  {
    key: 'vertrauen_marke',
    label: 'Vertrauen, Beweise & Markenstimme',
    shortLabel: 'Marke',
    description: 'Womit ihr Vertrauen belegt und wie der Auftritt klingen soll.',
  },
  {
    key: 'content_ziel',
    label: 'Content-Realität & 90-Tage-Ziel',
    shortLabel: 'Ziel',
    description: 'Was für Reels, Fotos und Ads schon da ist und woran wir den Erfolg festmachen.',
  },
] as const

type SectionKey = (typeof SECTION_META)[number]['key']

export const QUESTIONNAIRE_QUESTIONS: QuestionnaireQuestion[] = [
  {
    type: 'text',
    section: 'geschaeft_angebot',
    key: 'fokus_angebot',
    label: 'Welche 1–2 Leistungen oder Produkte sollen durch unsere Zusammenarbeit gezielt stärker verkauft werden?',
    help: 'Bitte konkret – z. B. ‚Badsanierungen ab 15.000 €‘ statt ‚Installationen‘.',
    required: true,
    placeholder: 'z. B. Badsanierungen ab 15.000 €',
  },
  {
    type: 'single',
    section: 'geschaeft_angebot',
    key: 'auftragswert',
    label: 'In welcher Größenordnung liegt ein typischer Auftrag bei diesem Fokus-Angebot?',
    options: [
      'Unter 500 €',
      '500–2.500 €',
      '2.500–10.000 €',
      '10.000–50.000 €',
      'Über 50.000 €',
      'Wiederkehrend (Abo/Retainer)',
    ],
    extra: {
      label: 'Wie lange dauert es typischerweise von der ersten Anfrage bis zur Zusage? (z. B. 1 Tag, 2 Wochen, 3 Monate)',
      placeholder: 'z. B. 1 Tag, 2 Wochen, 3 Monate',
      required: false,
    },
  },
  {
    type: 'multi',
    section: 'geschaeft_angebot',
    key: 'kundenquelle',
    label: 'Woher kommen eure besten (nicht nur die meisten) Kunden heute wirklich?',
    options: [
      'Persönliche Empfehlungen',
      'Google-Suche / Maps',
      'Instagram / TikTok / Facebook',
      'Laufkundschaft / Standort',
      'Messen & Netzwerke',
      'Bestehende Stammkunden',
      'Bezahlte Werbung (Ads)',
      'Sonstiges',
    ],
    min: 1,
    extra: {
      label: 'Details oder welcher Kanal die besten Aufträge bringt (optional)',
      required: false,
    },
  },
  {
    type: 'multi',
    section: 'wunschkunde_einwaende',
    key: 'wunschkunde',
    label: 'Wen wollt ihr konkret erreichen?',
    options: [
      'Privatkunden (B2C)',
      'Geschäftskunden / KMU (B2B)',
      'Lokal (Umkreis bis ca. 50 km)',
      'Österreichweit',
      'Ganzer DACH-Raum',
    ],
    min: 1,
    extra: {
      label:
        'Beschreibt euren absoluten Wunschkunden in 2 Sätzen (Lebenssituation, Beruf/Branche, konkretes Problem – bitte nicht ‚alle von 25–65‘).',
      required: true,
    },
  },
  {
    type: 'multi',
    section: 'wunschkunde_einwaende',
    key: 'kaufausloeser',
    label: 'Der konkrete Kaufauslöser: Was ist im Leben oder Betrieb eures Kunden passiert, kurz bevor er bei euch anfragt?',
    options: [
      'Akutes Problem / Notfall',
      'Konkreter Anlass (Umzug, Umbau, Saison, Event, Wachstum)',
      'Unzufriedenheit mit bisherigem Anbieter',
      'Wunsch nach mehr Zeit / Entlastung',
      'Wunsch nach besserem Auftritt / Status',
      'Preis- oder Angebotsvergleich',
    ],
    min: 1,
    extra: {
      label: 'Typische Situation in einem Satz (z. B. ‚Wenn der alte Dienstleister nicht mehr erreichbar ist‘).',
      placeholder: 'z. B. Wenn der alte Dienstleister nicht mehr erreichbar ist',
      required: false,
    },
  },
  {
    type: 'multi',
    section: 'wunschkunde_einwaende',
    key: 'einwaende',
    label: 'Was sind die 2–3 häufigsten Einwände oder Zweifel, bevor jemand bei euch kauft?',
    options: [
      '„Zu teuer / kein Budget“',
      '„Keine Zeit mich darum zu kümmern“',
      '„Bringt das wirklich was?“',
      '„Schlechte Erfahrung mit anderem Anbieter“',
      '„Muss das erst intern abstimmen“',
      '„Wir machen das bisher selbst“',
    ],
    min: 1,
    extra: {
      label: 'Wie sagen Kunden das wörtlich im Gespräch?',
      required: true,
    },
  },
  {
    type: 'dual_text',
    section: 'wunschkunde_einwaende',
    key: 'wettbewerb_unterschied',
    label: 'Wen nennen Kunden im Vergleich zu euch – und was macht ihr nachweisbar anders?',
    fieldA: {
      label: '2–3 echte Mitbewerber (Name oder Website/Instagram)',
      placeholder: 'Name, Website oder Instagram',
    },
    fieldB: {
      label:
        'Was ist bei euch konkret anders? (Bitte ohne ‚Qualität, Service, Zuverlässigkeit‘ – z. B. garantierte Lieferzeit, fixer Ansprechpartner, Spezialisierung, Methode)',
      placeholder: 'z. B. fixer Ansprechpartner, Termin in 10 Tagen, nur Altbau',
    },
  },
  {
    type: 'multi',
    section: 'vertrauen_marke',
    key: 'beweise',
    label: 'Welche echten Beweise für eure Arbeit habt ihr heute schon griffbereit?',
    options: [
      'Vorher-Nachher-Fotos oder -Videos',
      'Schriftliche Kundenstimmen / Google-Bewertungen',
      'Video-Testimonials',
      'Konkrete Zahlen & Ergebnisse',
      'Bekannte Referenzkunden / Logos',
      'Zertifikate, Preise oder Presse',
      'Aktuell fast nichts davon',
    ],
    min: 1,
    extra: {
      label: 'Auf welches Kundenprojekt der letzten 12 Monate seid ihr am meisten stolz – und warum?',
      required: false,
    },
  },
  {
    type: 'single_plus_multi',
    section: 'vertrauen_marke',
    key: 'tonalitaet_nogos',
    label: 'Wie soll euer Auftritt wirken – und was geht für euch gar nicht?',
    singleLabel: 'Tonalität',
    options: [
      'Direkt, locker & auf Augenhöhe (Du)',
      'Sympathisch-professionell & nahbar (Du/Sie je nach Kanal)',
      'Seriös, klar & kompetent (Sie)',
      'Kantig, humorvoll & auffällig',
    ],
    multiLabel: 'No-Gos',
    multiOptions: [
      'Keine gestellten Stockfotos',
      'Keine peinlichen Tanz-/Meme-Trends',
      'Keine Rabatt- oder Billig-Schreierei',
      'Keine steife Konzernsprache',
      'Keine privaten Einblicke / Kinder / Familie',
    ],
    extra: {
      label: 'Weitere No-Gos oder Wünsche (optional)',
      required: false,
    },
  },
  {
    type: 'single',
    section: 'content_ziel',
    key: 'kamera_gesicht',
    label: 'Wer kann für Reels, Videos und Fotos vor der Kamera stehen?',
    options: [
      'Geschäftsführung / Inhaber (gerne und regelmäßig)',
      'Geschäftsführung (ungern, aber mit klarer Anleitung machbar)',
      'Mitarbeiter / Team',
      'Niemand vor der Kamera – lieber Produkt, Arbeit & Off-Stimme',
      'Noch unklar',
    ],
    extra: {
      label: 'Name & Rolle der Person(en) + wie viel Zeit pro Monat realistisch für Aufnahmen da ist.',
      required: false,
    },
  },
  {
    type: 'multi',
    section: 'content_ziel',
    key: 'material_kanaele',
    label: 'Welches Material und welche Kanäle gibt es schon?',
    options: [
      'Professionelle Fotos (aktuell)',
      'Rohvideos / Drohnenmaterial',
      'Handy-Clips aus dem Alltag',
      'Aktives Instagram / TikTok / Facebook / LinkedIn',
      'Bestehende Website / Landingpage',
      'Werbekonto (Meta / Google Ads)',
      'Wir starten bei null',
    ],
    min: 1,
    extra: {
      label: 'Links zu bestehenden Profilen / Drive-Ordnern, falls vorhanden.',
      required: false,
    },
  },
  {
    type: 'single',
    section: 'content_ziel',
    key: 'ziel_90_tage',
    label: 'Woran merken wir in 90 Tagen gemeinsam, dass sich die Zusammenarbeit gelohnt hat?',
    options: [
      'Planbar mehr qualifizierte Kundenanfragen',
      'Höherwertige Kunden / bessere Marge',
      'Neue Mitarbeiter gewinnen',
      'Stärkere lokale Bekanntheit & Vertrauen',
      'Professioneller Auftritt, hinter dem wir endlich stehen',
    ],
    extra: {
      label: 'Konkretes Wunsch-Ergebnis in einem Satz (z. B. ‚Mindestens 10 passende Anfragen pro Monat für Badsanierungen‘).',
      placeholder: 'z. B. Mindestens 10 passende Anfragen pro Monat für Badsanierungen',
      required: true,
    },
  },
]

const LEGACY_QUESTIONS: { key: string; sectionLabel: string; label: string }[] = [
  {
    key: 'altersgruppe',
    sectionLabel: 'Aktuelle Zielgruppe',
    label: 'In welcher Altersgruppe ist eure aktuelle Zielgruppe hauptsächlich?',
  },
  {
    key: 'geschlecht',
    sectionLabel: 'Aktuelle Zielgruppe',
    label: 'Wie ist die Geschlechterverteilung eurer Zielgruppe?',
  },
  {
    key: 'region',
    sectionLabel: 'Aktuelle Zielgruppe',
    label: 'Wo befindet sich eure Zielgruppe hauptsächlich?',
  },
  {
    key: 'hauptziel',
    sectionLabel: 'Ziele der Zusammenarbeit',
    label: 'Was ist euer wichtigstes Ziel für die Zusammenarbeit mit AWG?',
  },
  {
    key: 'tone_of_voice',
    sectionLabel: 'Ziele der Zusammenarbeit',
    label: 'Wie soll die Marke nach außen wirken?',
  },
  {
    key: 'abgrenzung',
    sectionLabel: 'Wettbewerb & Positionierung',
    label: 'Was unterscheidet euch am meisten von der Konkurrenz?',
  },
]

function buildSections(): QuestionnaireSection[] {
  const questionsBySection = new Map<SectionKey, QuestionnaireQuestion[]>()
  for (const question of QUESTIONNAIRE_QUESTIONS) {
    const list = questionsBySection.get(question.section) ?? []
    list.push(question)
    questionsBySection.set(question.section, list)
  }

  return SECTION_META.map((section) => ({
    key: section.key,
    label: section.label,
    shortLabel: section.shortLabel,
    description: section.description,
    questions: questionsBySection.get(section.key) ?? [],
  }))
}

export const QUESTIONNAIRE_SECTIONS: QuestionnaireSection[] = buildSections()

function assertNever(value: never): never {
  throw new Error(`Unbekannter Fragetyp: ${JSON.stringify(value)}`)
}

function emptyAnswer(): QuestionnaireAnswer {
  return { choice: '', zusatz: '' }
}

function textOf(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function uniqueStrings(values: unknown): string[] {
  if (!Array.isArray(values)) return []
  const seen = new Set<string>()
  const result: string[] = []
  for (const value of values) {
    if (typeof value !== 'string') continue
    const trimmed = value.trim()
    if (!trimmed || seen.has(trimmed)) continue
    seen.add(trimmed)
    result.push(trimmed)
  }
  return result
}

export function fieldA(answer: QuestionnaireAnswer | undefined): string {
  if (!answer || typeof answer !== 'object') return ''
  return textOf(answer.choice) || textOf(answer.text)
}

export function fieldB(answer: QuestionnaireAnswer | undefined): string {
  if (!answer || typeof answer !== 'object') return ''
  return textOf(answer.zusatz) || textOf(answer.textB)
}

export function extraText(answer: QuestionnaireAnswer | undefined): string {
  if (!answer || typeof answer !== 'object') return ''
  return textOf(answer.zusatz)
}

export function selectedChoices(answer: QuestionnaireAnswer | undefined): string[] {
  const fromArray = uniqueStrings(answer?.choices)
  if (fromArray.length > 0) return fromArray
  // Kein Split am Komma: Optionen wie „Umzug, Umbau, …“ wären sonst nicht eindeutig.
  const choice = textOf(answer?.choice)
  return choice ? [choice] : []
}

export function selectedNogos(answer: QuestionnaireAnswer | undefined): string[] {
  return uniqueStrings(answer?.nogos)
}

export function orderLike(options: readonly string[], selected: readonly string[]): string[] {
  const wanted = new Set(selected)
  const ordered = options.filter((option) => wanted.has(option))
  for (const item of selected) {
    if (!options.includes(item)) ordered.push(item)
  }
  return ordered
}

/** Katalog-Reihenfolge, unbekannte gespeicherte Werte hinten angehängt. */
export function optionsWithUnknown(options: readonly string[], selected: readonly string[]): string[] {
  const extra: string[] = []
  for (const item of selected) {
    if (item && !options.includes(item) && !extra.includes(item)) extra.push(item)
  }
  return extra.length > 0 ? [...options, ...extra] : [...options]
}

/** Formularzustand: Freitext liegt in `choice`/`zusatz`, Listen in `choices`/`nogos`. */
export function formAnswer(answer: QuestionnaireAnswer | undefined): QuestionnaireAnswer {
  const choice = fieldA(answer)
  const zusatz = fieldB(answer)
  const choices = uniqueStrings(answer?.choices)
  const nogos = uniqueStrings(answer?.nogos)
  return {
    choice,
    zusatz,
    ...(choices.length > 0 ? { choices } : {}),
    ...(nogos.length > 0 ? { nogos } : {}),
  }
}

export function parseQuestionnaireAnswer(raw: unknown): QuestionnaireAnswer {
  let value = raw

  if (typeof value === 'string') {
    const trimmed = value.trim()
    if (!trimmed || trimmed === 'null' || trimmed === 'undefined') return emptyAnswer()
    try {
      value = JSON.parse(trimmed) as unknown
    } catch {
      return { choice: trimmed, zusatz: '' }
    }
    if (typeof value === 'string') {
      const nested = value.trim()
      if (!nested) return emptyAnswer()
      try {
        value = JSON.parse(nested) as unknown
      } catch {
        return { choice: nested, zusatz: '' }
      }
    }
  }

  if (typeof value === 'number' || typeof value === 'boolean') {
    return { choice: String(value), zusatz: '' }
  }

  if (Array.isArray(value)) {
    const choices = uniqueStrings(value)
    return choices.length > 0 ? { choice: choices.join(', '), zusatz: '', choices } : emptyAnswer()
  }

  if (!value || typeof value !== 'object') return emptyAnswer()

  const record = value as Record<string, unknown>
  const choices = uniqueStrings(record.choices)
  const nogos = uniqueStrings(record.nogos)
  const text = textOf(record.text)
  const textB = textOf(record.textB)

  return {
    choice: textOf(record.choice),
    zusatz: textOf(record.zusatz),
    ...(choices.length > 0 ? { choices } : {}),
    ...(nogos.length > 0 ? { nogos } : {}),
    ...(text ? { text } : {}),
    ...(textB ? { textB } : {}),
  }
}

export function isQuestionAnswered(
  question: QuestionnaireQuestion,
  answer: QuestionnaireAnswer | undefined
): boolean {
  switch (question.type) {
    case 'text':
      return !question.required || fieldA(answer).length > 0
    case 'single':
      if (!fieldA(answer)) return false
      if (question.extra?.required && !extraText(answer)) return false
      return true
    case 'multi':
      if (selectedChoices(answer).length < question.min) return false
      if (question.extra?.required && !extraText(answer)) return false
      return true
    case 'dual_text':
      return fieldA(answer).length > 0 && fieldB(answer).length > 0
    case 'single_plus_multi':
      if (!fieldA(answer)) return false
      if (question.extra?.required && !extraText(answer)) return false
      return true
    default:
      return assertNever(question)
  }
}

export function questionError(
  question: QuestionnaireQuestion,
  answer: QuestionnaireAnswer | undefined
): string | null {
  if (isQuestionAnswered(question, answer)) return null

  switch (question.type) {
    case 'text':
      return 'Bitte kurz und konkret ausfüllen.'
    case 'single':
      if (!fieldA(answer)) return 'Bitte eine Option wählen.'
      return 'Bitte das Zusatzfeld ausfüllen.'
    case 'multi':
      if (selectedChoices(answer).length < question.min) {
        return question.min > 1
          ? `Bitte mindestens ${question.min} Optionen wählen.`
          : 'Bitte mindestens eine Option wählen.'
      }
      return 'Bitte den Text dazu ausfüllen.'
    case 'dual_text':
      if (!fieldA(answer)) return 'Bitte Mitbewerber eintragen.'
      return 'Bitte den konkreten Unterschied eintragen.'
    case 'single_plus_multi':
      if (!fieldA(answer)) return 'Bitte eine Tonalität wählen.'
      return 'Bitte das Zusatzfeld ausfüllen.'
    default:
      return assertNever(question)
  }
}

export function missingQuestions(
  answers: Record<string, QuestionnaireAnswer>
): QuestionnaireQuestion[] {
  return QUESTIONNAIRE_QUESTIONS.filter((question) => !isQuestionAnswered(question, answers[question.key]))
}

export function countAnsweredQuestions(answers: Record<string, QuestionnaireAnswer>): number {
  return QUESTIONNAIRE_QUESTIONS.length - missingQuestions(answers).length
}

export function countAnsweredFromRows(
  rows: { question_key?: unknown; answer?: unknown }[] | null | undefined
): number {
  const answers: Record<string, QuestionnaireAnswer> = {}
  for (const row of rows ?? []) {
    if (!row || typeof row.question_key !== 'string') continue
    answers[row.question_key] = parseQuestionnaireAnswer(row.answer)
  }
  return countAnsweredQuestions(answers)
}

export function firstOpenSectionIndex(answers: Record<string, QuestionnaireAnswer>): number {
  const index = QUESTIONNAIRE_SECTIONS.findIndex((section) =>
    section.questions.some((question) => !isQuestionAnswered(question, answers[question.key]))
  )
  return index === -1 ? 0 : index
}

export function sectionIndexForKey(key: string): number {
  const index = QUESTIONNAIRE_SECTIONS.findIndex((section) =>
    section.questions.some((question) => question.key === key)
  )
  return index === -1 ? 0 : index
}

export function questionNumber(key: string): number {
  const index = QUESTIONNAIRE_QUESTIONS.findIndex((question) => question.key === key)
  return index === -1 ? 0 : index + 1
}

export function toStoredAnswer(
  question: QuestionnaireQuestion,
  answer: QuestionnaireAnswer | undefined
): QuestionnaireAnswer {
  switch (question.type) {
    case 'text':
      return { choice: fieldA(answer), zusatz: '' }
    case 'single':
      return { choice: fieldA(answer), zusatz: extraText(answer) }
    case 'multi': {
      const choices = orderLike(question.options, selectedChoices(answer))
      return {
        choice: choices.join(', '),
        zusatz: extraText(answer),
        ...(choices.length > 0 ? { choices } : {}),
      }
    }
    case 'dual_text':
      return { choice: fieldA(answer), zusatz: fieldB(answer) }
    case 'single_plus_multi': {
      const nogos = orderLike(question.multiOptions, selectedNogos(answer))
      return {
        choice: fieldA(answer),
        zusatz: extraText(answer),
        ...(nogos.length > 0 ? { nogos } : {}),
      }
    }
    default:
      return assertNever(question)
  }
}

export function storedAnswerJson(
  question: QuestionnaireQuestion,
  answer: QuestionnaireAnswer | undefined
): string {
  return JSON.stringify(toStoredAnswer(question, answer))
}

function blocksForQuestion(
  question: QuestionnaireQuestion,
  answer: QuestionnaireAnswer | undefined
): AnswerBlock[] {
  switch (question.type) {
    case 'text': {
      const text = fieldA(answer)
      return text ? [{ text }] : []
    }
    case 'single': {
      const blocks: AnswerBlock[] = []
      const choice = fieldA(answer)
      const extra = extraText(answer)
      if (choice) blocks.push({ text: choice })
      if (extra) blocks.push({ label: question.extra?.label ?? 'Ergänzung', text: extra })
      return blocks
    }
    case 'multi': {
      const blocks: AnswerBlock[] = []
      const items = orderLike(question.options, selectedChoices(answer))
      const extra = extraText(answer)
      if (items.length > 0) blocks.push({ items })
      if (extra) blocks.push({ label: question.extra?.label ?? 'Ergänzung', text: extra })
      return blocks
    }
    case 'dual_text': {
      const blocks: AnswerBlock[] = []
      const first = fieldA(answer)
      const second = fieldB(answer)
      if (first) blocks.push({ label: question.fieldA.label, text: first })
      if (second) blocks.push({ label: question.fieldB.label, text: second })
      return blocks
    }
    case 'single_plus_multi': {
      const blocks: AnswerBlock[] = []
      const tone = fieldA(answer)
      const nogos = orderLike(question.multiOptions, selectedNogos(answer))
      const extra = extraText(answer)
      if (tone) blocks.push({ label: question.singleLabel, text: tone })
      if (nogos.length > 0) blocks.push({ label: question.multiLabel, items: nogos })
      if (extra) blocks.push({ label: question.extra?.label ?? 'Ergänzung', text: extra })
      return blocks
    }
    default:
      return assertNever(question)
  }
}

export function answerBlocks(
  question: QuestionnaireQuestion,
  answer: QuestionnaireAnswer | undefined
): AnswerBlock[] {
  const blocks = blocksForQuestion(question, answer)
  if (blocks.length > 0) return blocks
  return storedAnswerBlocks(answer)
}

export function storedAnswerBlocks(answer: QuestionnaireAnswer | undefined): AnswerBlock[] {
  if (!answer || typeof answer !== 'object') return []

  const choices = uniqueStrings(answer.choices)
  const nogos = uniqueStrings(answer.nogos)
  const text = textOf(answer.text)
  const textB = textOf(answer.textB)
  const choice = textOf(answer.choice)
  const zusatz = textOf(answer.zusatz)
  const blocks: AnswerBlock[] = []
  const primary = choice || text

  if (choices.length > 0) blocks.push({ items: choices })

  const choiceRepeatsList = choices.length > 0 && (choices.includes(primary) || choices.join(', ') === primary)
  if (primary && !choiceRepeatsList) blocks.push({ text: primary })
  if (text && text !== choice && text !== primary) blocks.push({ text })

  if (textB) blocks.push({ label: 'Weiteres', text: textB })
  if (zusatz && zusatz !== textB && zusatz !== primary) {
    blocks.push({ label: 'Ergänzung', text: zusatz })
  }

  if (nogos.length > 0) blocks.push({ label: 'No-Gos', items: nogos })
  return blocks
}

function humanizeKey(key: string): string {
  const cleaned = key.replace(/[_-]+/g, ' ').trim()
  if (!cleaned) return 'Angabe'
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1)
}

export function legacyAnswerGroups(
  answers: Record<string, QuestionnaireAnswer> | null | undefined
): LegacyAnswerGroup[] {
  if (!answers || typeof answers !== 'object') return []

  const current = new Set(QUESTIONNAIRE_QUESTIONS.map((question) => question.key))
  const groups = new Map<string, LegacyAnswerGroup>()
  const seen = new Set<string>()

  function push(sectionLabel: string, item: LegacyAnswerItem) {
    const group = groups.get(sectionLabel)
    if (group) group.items.push(item)
    else groups.set(sectionLabel, { label: sectionLabel, items: [item] })
  }

  for (const legacy of LEGACY_QUESTIONS) {
    seen.add(legacy.key)
    if (current.has(legacy.key)) continue
    const blocks = storedAnswerBlocks(answers[legacy.key])
    if (blocks.length === 0) continue
    push(legacy.sectionLabel, { key: legacy.key, label: legacy.label, blocks })
  }

  for (const [key, answer] of Object.entries(answers)) {
    if (current.has(key) || seen.has(key)) continue
    const blocks = storedAnswerBlocks(answer)
    if (blocks.length === 0) continue
    push('Weitere frühere Angaben', { key, label: humanizeKey(key), blocks })
  }

  return [...groups.values()]
}
