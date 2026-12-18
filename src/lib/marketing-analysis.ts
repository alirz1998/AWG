// Regelbasierte Marketinganalyse für /analyse.
// 10 Fragen, 5 Säulen, 0–3 Punkte je Frage, 0–6 je Säule, 0–30 gesamt.
// Dieselben Antworten ergeben immer denselben Bericht.

export const PILLAR_IDS = ['positionierung', 'vertrauen', 'conversion', 'sichtbarkeit', 'messbarkeit'] as const

export type PillarId = (typeof PILLAR_IDS)[number]

export const QUESTION_IDS = ['f1', 'f2', 'f3', 'f4', 'f5', 'f6', 'f7', 'f8', 'f9', 'f10'] as const

export type QuestionId = (typeof QUESTION_IDS)[number]

export const PILLAR_MAX = 6
export const SCORE_MAX = 30

export type AnswerMap = Record<QuestionId, '0' | '1' | '2' | '3'>

export type PillarResult = {
  id: PillarId
  label: string
  score: number
  max: number
}

export type BlindSpot = {
  id: PillarId
  label: string
  score: number
  diagnosis: string
  quickWins: [string, string, string]
  reflections: [string, string]
  transition: string
}

export type MarketingAnalysis = {
  score: number
  maxScore: number
  percent: number
  categoryLabel: string
  categorySummary: string
  pillars: PillarResult[]
  blindSpot: BlindSpot
}

export type PublicQuestion = {
  id: QuestionId
  pillar: PillarId
  prompt: string
  options: { id: '0' | '1' | '2' | '3'; label: string }[]
}

const PILLAR_LABELS: Record<PillarId, string> = {
  positionierung: 'Positionierung & Klarheit',
  vertrauen: 'Vertrauen & Beweise',
  conversion: 'Anfragen-System & Conversion',
  sichtbarkeit: 'Sichtbarkeit & Content-System',
  messbarkeit: 'Messbarkeit & Planbarkeit',
}

const PLAYBOOKS: Record<PillarId, Omit<BlindSpot, 'id' | 'label' | 'score'>> = {
  positionierung: {
    diagnosis:
      'Ihr seid für Außenstehende austauschbar. Solange Interessenten in den ersten Sekunden nicht verstehen, für wen ihr arbeitet und was euch vom billigeren Anbieter unterscheidet, vergleichen sie euch über den Preis – oder klicken weiter. Gutes Handwerk hilft nichts, wenn es außen nach Standard klingt.',
    quickWins: [
      'Streicht Floskeln wie „Qualität, Service, individuell“ aus Bio und Startseite und ersetzt sie durch einen Satz nach dem Muster: „Wir helfen [konkrete Zielgruppe] in [Region] bei [konkretes Ergebnis].“',
      'Schreibt die 3 häufigsten Gründe auf, warum bestehende Kunden euch weiterempfehlen – und macht genau diese 3 Punkte zur Hauptbotschaft eures Profils.',
      'Legt ein klares Fokus-Angebot fest, das ihr die nächsten 90 Tage nach außen in den Vordergrund stellt, statt alles gleichzeitig zu bewerben.',
    ],
    reflections: [
      'Welcher Satz über euer Unternehmen könnte eins zu eins genauso bei euren drei größten Konkurrenten stehen?',
      'Wenn ihr ab morgen nur noch eine einzige Leistung bewerben dürftet – welche bringt euch die besten Kunden und die beste Marge?',
    ],
    transition:
      'Wenn ihr wollt, schärfen wir eure Positionierung in einem kurzen, ehrlichen 20-Minuten-Check – so, dass sie nicht nur auf Papier gut klingt, sondern auf Social Media und eurer Website sofort zieht.',
  },
  sichtbarkeit: {
    diagnosis:
      'Ihr seid ein gut gehütetes Geheimnis. Eure besten potenziellen Kunden wissen schlicht nicht, dass es euch gibt – und buchen stattdessen schlechtere Anbieter, die einfach regelmäßig in ihrem Feed auftauchen. Ohne sichtbares Gesicht und festen Rhythmus bleibt Wachstum reiner Zufall.',
    quickWins: [
      'Dreht diese Woche 3 kurze, ungeschönte Videos (30–45 Sek.) direkt aus eurem Arbeitsalltag: ein echtes Problem, wie ihr es löst, was das Ergebnis ist.',
      'Blockt einen festen 2-Stunden-Termin pro Monat im Kalender nur für Content-Aufnahmen – statt „wenn mal Zeit ist“.',
      'Zeigt echte Menschen aus dem Team vor der Kamera statt Logos und Stockbildern; Menschen kaufen von Menschen, nicht von Grafiken.',
    ],
    reflections: [
      'Wie viele Menschen aus eurer Zielgruppe haben euch in den letzten 7 Tagen gesehen, die euch vorher noch nicht kannten?',
      'Was hält euch wirklich davon ab, eure tägliche Arbeit ungeschönt zu zeigen – Zeitmangel oder der Anspruch, dass es perfekt sein muss?',
    ],
    transition:
      'Wenn ihr keinen Bock auf leere Social-Media-Spielereien habt, sondern ein simples Content- und Reel-System wollt, das zu eurem Alltag passt, schauen wir uns im kurzen Erstgespräch an, welche 3 Formate bei euch sofort funktionieren.',
  },
  vertrauen: {
    diagnosis:
      'Interessenten glauben Behauptungen nicht mehr – sie wollen Beweise sehen, bevor sie anfragen. Wenn euer Auftritt veraltet wirkt oder keine echten Ergebnisse zeigt, verliert ihr gerade die kaufkräftigsten Kunden still und leise, noch bevor ihr überhaupt wisst, dass sie gesucht haben.',
    quickWins: [
      'Ruft 5 zufriedene Kunden aus den letzten 6 Monaten an und bittet um eine konkrete Google-Bewertung (inkl. was das Problem war und was sich verbessert hat) – nicht nur „Top Service“.',
      'Dokumentiert ab sofort bei jedem Projekt 1 Vorher-Foto/Clip, 1 Moment aus der Umsetzung und 1 finales Ergebnis.',
      'Pinnt eure 3 stärksten Beweise (Projekt, Kundenstimme, Einblick hinter die Kulissen) ganz oben in eurem Instagram-Profil an.',
    ],
    reflections: [
      'Würdet ihr selbst bei einem fremden Betrieb buchen, der online genau so aussieht wie ihr heute?',
      'Welches eurer letzten 10 Kundenprojekte wäre der stärkste Beweis für euer Können – und warum sieht es niemand?',
    ],
    transition:
      'Im kurzen AWG-Check gehen wir euren Auftritt einmal knallhart aus Sicht eines skeptischen Neukunden durch und zeigen euch, welche Beweise euch sofort das meiste Vertrauen bringen.',
  },
  conversion: {
    diagnosis:
      'Selbst wenn Leute euch finden, tropfen sie auf dem letzten Meter wieder ab. Ein allgemeines „Schreiben Sie uns“-Formular, fehlende klare Einstiegsangebote und zähes Nachfassen kosten euch bares Geld – ihr zahlt mit Aufmerksamkeit, aber kassiert die Anfrage nicht ein.',
    quickWins: [
      'Baut einen klaren, reibungsarmen nächsten Schritt ein (z. B. kurzes Rückruf-Formular mit 3 Feldern oder direkte DM-Aufforderung mit klarem Stichwort) – sichtbar ganz oben.',
      'Führt eine feste Reaktions-Regel ein: Jede eingehende Anfrage bekommt innerhalb von maximal 4 Werkstunden eine persönliche Antwort.',
      'Setzt für jedes offene Angebot eine feste Nachfass-Erinnerung nach 3 Tagen und nach 10 Tagen – ohne aufdringlich zu sein, einfach verbindlich.',
    ],
    reflections: [
      'Wie viele Klicks und wie viel Mut braucht ein Interessent heute, um mit euch ins Gespräch zu kommen?',
      'Wie viele Anfragen aus den letzten 6 Monaten sind im Sande verlaufen, weil niemand nachgehakt hat?',
    ],
    transition:
      'Wenn ihr aus bestehender Aufmerksamkeit endlich mehr konkrete Anfragen machen wollt, schauen wir im 20-Minuten-Check gemeinsam auf eure größten Abbruchstellen – ohne Verkaufsdruck.',
  },
  messbarkeit: {
    diagnosis:
      'Ihr fahrt auf Sicht und nennt das Strategie. Solange ihr nicht wisst, woher gute Kunden wirklich kommen und was ein neuer Auftrag kostet, könnt ihr nichts gezielt skalieren – und reagiert erst, wenn die Auftragslage schon dünn wird.',
    quickWins: [
      'Legt eine einfache Tabelle (oder CRM-Liste) an und tragt ab sofort bei jeder Anfrage 3 Dinge ein: Datum, genaue Quelle (Instagram, Google, Empfehlung …), Status/Auftragswert.',
      'Fragt ab morgen jeden neuen Interessenten im ersten Gespräch genau eine Frage: „Wo sind Sie das erste Mal auf uns aufmerksam geworden – und was hat den Ausschlag gegeben?“',
      'Streicht eine laufende Marketing-Maßnahme, von der ihr seit 6 Monaten keinen einzigen nachweisbaren Kontakt habt, und steckt Zeit oder Budget in den Kanal, der wirklich liefert.',
    ],
    reflections: [
      'Wenn ihr morgen 1.000 € zusätzlich ins Marketing stecken müsstet – wüsstet ihr anhand echter Daten, wohin damit?',
      'Wie viele Wochen könntet ihr ohne eine einzige neue Empfehlung ruhig schlafen?',
    ],
    transition:
      'Wenn ihr raus aus dem Bauchgefühl wollt, legen wir im kurzen AWG-Gespräch gemeinsam fest, welche 2–3 Kennzahlen für euren Betrieb wirklich zählen und wie ihr sie ohne Aufwand sichtbar macht.',
  },
}

function options(labels: [string, string, string, string]): PublicQuestion['options'] {
  return [
    { id: '0', label: labels[0] },
    { id: '1', label: labels[1] },
    { id: '2', label: labels[2] },
    { id: '3', label: labels[3] },
  ]
}

export const QUESTIONS: PublicQuestion[] = [
  {
    id: 'f1',
    pillar: 'positionierung',
    prompt:
      'Wenn ein Fremder euer Instagram-Profil oder eure Website öffnet – versteht er in 5 Sekunden, wofür ihr steht und für wen ihr arbeitet?',
    options: options([
      'Nein – da stehen allgemeine Sätze wie „Qualität, Service, individuell“ oder es gibt gar keinen klaren Auftritt.',
      'Nur grob – man erkennt die Branche, aber nicht, warum man ausgerechnet euch wählen sollte.',
      'Größtenteils – Leistung und Region sind klar, aber austauschbar mit 5 anderen Anbietern.',
      'Glasklar – Zielgruppe, konkretes Ergebnis und Unterschied zum Wettbewerb sitzen im ersten Blick.',
    ]),
  },
  {
    id: 'f2',
    pillar: 'positionierung',
    prompt: 'Warum buchen Kunden bei euch statt beim günstigeren Mitbewerber – und steht genau das sichtbar nach außen?',
    options: options([
      'Ehrlich gesagt: meistens über den Preis oder weil sie uns halt schon kennen.',
      'Unsere Arbeit ist besser, aber außen sieht man das nirgends – wir erklären es erst im Gespräch.',
      'Wir haben ein klares Alleinstellungsmerkmal, kommunizieren es aber nur vereinzelt.',
      'Unser Unterschied ist klar benannt und zieht sich sichtbar durch Reels, Website und Angebote.',
    ]),
  },
  {
    id: 'f3',
    pillar: 'sichtbarkeit',
    prompt: 'Wie regelmäßig taucht ihr aktuell bei potenziellen Neukunden auf, die euch noch NICHT kennen?',
    options: options([
      'Praktisch gar nicht – wir leben fast nur von Stammkunden und Mundpropaganda.',
      'Schubweise – mal ein paar Posts oder eine Anzeige, dann wochenlang Funkstille.',
      'Regelmäßig, aber die Inhalte erreichen fast nur bestehende Follower, Freunde oder Kollegen.',
      'Planbar jede Woche – über kurze Videos, lokale Reichweite oder laufende Kampagnen vor neuen Augen.',
    ]),
  },
  {
    id: 'f4',
    pillar: 'sichtbarkeit',
    prompt: 'Wer ist das Gesicht eurer Marke nach außen?',
    options: options([
      'Niemand – nur Logo, Stockfotos oder Produktbilder ohne echte Menschen.',
      'Ab und zu ein Teamfoto, aber niemand spricht direkt in die Kamera oder zeigt echte Arbeit.',
      'Einzelne Einblicke gibt es, aber ohne rotes Konzept oder Wiedererkennungswert.',
      'Echte Menschen aus dem Betrieb zeigen regelmäßig Arbeit, Haltung und Alltag – man erkennt uns sofort.',
    ]),
  },
  {
    id: 'f5',
    pillar: 'vertrauen',
    prompt: 'Wie beweist ihr einem skeptischen Interessenten, dass ihr wirklich abliefert – bevor er zum Hörer greift?',
    options: options([
      'Gar nicht – er muss uns einfach glauben oder selbst nachfragen.',
      'Ein paar Google-Bewertungen oder Logos, aber keine konkreten Einblicke in echte Projekte.',
      'Einzelne Referenzen oder Vorher-Nachher-Bilder, aber veraltet oder schwer zu finden.',
      'Aktuelle Kundenstimmen, echte Projekt-Einblicke und sichtbare Ergebnisse sind überall leicht zugänglich.',
    ]),
  },
  {
    id: 'f6',
    pillar: 'vertrauen',
    prompt: 'Wenn jemand heute euren Namen googelt oder euer Social-Media-Profil checkt – was ist sein erster Eindruck?',
    options: options([
      'Veraltet, leer oder peinlich – wir schicken Interessenten lieber gar nicht erst dorthin.',
      'Okay, aber man sieht sofort, dass seit Monaten nichts mehr passiert ist.',
      'Professionell und ordentlich, aber ziemlich glatt und ohne echte Persönlichkeit.',
      'Aktiv, glaubwürdig und genau auf dem Niveau, auf dem wir auch im echten Leben arbeiten.',
    ]),
  },
  {
    id: 'f7',
    pillar: 'conversion',
    prompt: 'Was passiert, wenn jemand Interesse an euch hat, aber noch nicht bereit ist, direkt anzurufen?',
    options: options([
      'Nichts – er klickt weg und ist für immer verloren.',
      'Er landet auf einem allgemeinen Kontaktformular („Schreiben Sie uns“), das kaum jemand ausfüllt.',
      'Er kann uns folgen oder per DM schreiben, aber wir geben keinen klaren nächsten Schritt vor.',
      'Es gibt einen klaren, niedrigschwelligen Einstieg (z. B. Kurzanfrage, Check, Rückruf-Option), der regelmäßig genutzt wird.',
    ]),
  },
  {
    id: 'f8',
    pillar: 'conversion',
    prompt: 'Wie schnell und strukturiert reagiert ihr auf eine neue Anfrage (Website, DM, E-Mail, Telefon)?',
    options: options([
      'Wenn Zeit ist – manchmal dauert es mehrere Tage oder Anfragen gehen im Alltag unter.',
      'Meist innerhalb von 1–2 Tagen, aber ohne festen Ablauf und ohne Nachfassen.',
      'Schnell am selben Tag, aber wer nicht sofort zusagt, wird selten systematisch nachverfolgt.',
      'Jede Anfrage bekommt zügig eine klare Antwort, einen definierten nächsten Schritt und sauberes Follow-up.',
    ]),
  },
  {
    id: 'f9',
    pillar: 'messbarkeit',
    prompt: 'Wisst ihr genau, welcher Kanal euch in den letzten 90 Tagen welche Anfragen und Aufträge gebracht hat?',
    options: options([
      'Keine Ahnung – Hauptsache es kommt irgendwie genug rein.',
      'Nur nach Bauchgefühl („Ich glaube, das meiste waren Empfehlungen“).',
      'Teilweise – wir fragen im Gespräch manchmal nach, aber ohne saubere Übersicht.',
      'Ja – wir tracken jede Anfrage nach Quelle und wissen, was sich rechnet und was nur Geld kostet.',
    ]),
  },
  {
    id: 'f10',
    pillar: 'messbarkeit',
    prompt: 'Wenn nächsten Monat 2 Stammkunden wegbrechen – habt ihr einen Hebel, um planbar neue Anfragen hochzufahren?',
    options: options([
      'Nein – dann hoffen wir auf Empfehlungen oder drehen hektisch am Preis.',
      'Wir würden spontan irgendwas posten oder Anzeigen schalten, ohne zu wissen, ob es zieht.',
      'Wir haben erste funktionierende Maßnahmen, aber noch keinen verlässlichen Rhythmus.',
      'Ja – wir wissen genau, welche Inhalte, Angebote oder Kampagnen wir verstärken müssen.',
    ]),
  },
]

const QUESTION_BY_ID = new Map(QUESTIONS.map((question) => [question.id, question]))

function categoryFor(score: number): { label: string; summary: string } {
  if (score <= 9) {
    return {
      label: 'Blindflug',
      summary: 'Kunden kommen eher trotz als wegen eures Marketings.',
    }
  }
  if (score <= 17) {
    return {
      label: 'Zufallsprinzip',
      summary: 'Einzelne gute Ansätze, aber kein verlässliches System.',
    }
  }
  if (score <= 24) {
    return {
      label: 'Solides Fundament mit Bremsklotz',
      summary: 'Ihr verschenkt Anfragen an einer klaren Engstelle.',
    }
  }
  return {
    label: 'Stark aufgestellt',
    summary: 'Jetzt geht es um gezielte Skalierung statt Baustellen flicken.',
  }
}

export function buildAnalysis(answers: AnswerMap): MarketingAnalysis {
  const pillars: PillarResult[] = PILLAR_IDS.map((id) => {
    const questions = QUESTIONS.filter((question) => question.pillar === id)
    const score = questions.reduce((sum, question) => sum + Number(answers[question.id]), 0)
    return { id, label: PILLAR_LABELS[id], score, max: PILLAR_MAX }
  })

  const score = pillars.reduce((sum, pillar) => sum + pillar.score, 0)
  const category = categoryFor(score)
  const weakest = [...pillars].sort(
    (a, b) => a.score - b.score || PILLAR_IDS.indexOf(a.id) - PILLAR_IDS.indexOf(b.id)
  )[0]
  const playbook = PLAYBOOKS[weakest.id]

  return {
    score,
    maxScore: SCORE_MAX,
    percent: Math.round((score / SCORE_MAX) * 100),
    categoryLabel: category.label,
    categorySummary: category.summary,
    pillars,
    blindSpot: {
      id: weakest.id,
      label: weakest.label,
      score: weakest.score,
      diagnosis: playbook.diagnosis,
      quickWins: playbook.quickWins,
      reflections: playbook.reflections,
      transition: playbook.transition,
    },
  }
}

export function describeAnswers(answers: unknown): { question: string; answer: string }[] | null {
  if (!isAnswerMap(answers)) return null
  return QUESTIONS.map((question) => ({
    question: question.prompt,
    answer: question.options.find((option) => option.id === answers[question.id])!.label,
  }))
}

function isAnswerMap(value: unknown): value is AnswerMap {
  if (!value || typeof value !== 'object') return false
  const record = value as Record<string, unknown>
  for (const question of QUESTIONS) {
    const selected = record[question.id]
    if (selected !== '0' && selected !== '1' && selected !== '2' && selected !== '3') return false
    if (!QUESTION_BY_ID.get(question.id)?.options.some((option) => option.id === selected)) return false
  }
  return true
}

export type ValidatedSubmission = {
  companyName: string
  contactName: string | null
  website: string | null
  email: string
  newsletterOptIn: boolean
  answers: AnswerMap
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function validateSubmission(
  body: unknown
):
  | { ok: true; honeypot: true }
  | { ok: true; honeypot: false; data: ValidatedSubmission }
  | { ok: false; error: string } {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'Die Angaben konnten nicht gelesen werden.' }
  }
  const record = body as Record<string, unknown>

  const fax = record.fax
  if (typeof fax === 'string' ? fax.trim().length > 0 : fax != null) {
    return { ok: true, honeypot: true }
  }

  const companyName = readText(record.companyName, 160)
  if (!companyName.ok) {
    return {
      ok: false,
      error: companyName.reason === 'missing' ? 'Bitte den Firmennamen angeben.' : 'Der Firmenname ist zu lang.',
    }
  }

  const contactName = readText(record.contactName, 120)
  if (!contactName.ok && contactName.reason !== 'missing') {
    return { ok: false, error: 'Der Name der Ansprechperson ist zu lang.' }
  }

  const emailRaw = typeof record.email === 'string' ? record.email.trim().toLowerCase() : ''
  if (!emailRaw || emailRaw.length > 254 || !EMAIL_PATTERN.test(emailRaw)) {
    return { ok: false, error: 'Bitte eine gültige E-Mail-Adresse angeben.' }
  }

  const websiteResult = sanitizeWebsite(record.website)
  if (websiteResult === 'invalid') {
    return { ok: false, error: 'Bitte eine gültige Website angeben oder das Feld leer lassen.' }
  }

  if (!record.answers || typeof record.answers !== 'object') {
    return { ok: false, error: 'Bitte alle Fragen beantworten.' }
  }
  if (!isAnswerMap(record.answers)) {
    return { ok: false, error: 'Bitte alle Fragen vollständig beantworten.' }
  }

  if (typeof record.newsletterOptIn !== 'boolean') {
    return { ok: false, error: 'Die Angaben konnten nicht gelesen werden.' }
  }

  return {
    ok: true,
    honeypot: false,
    data: {
      companyName: companyName.value,
      contactName: contactName.ok ? contactName.value : null,
      website: websiteResult,
      email: emailRaw,
      newsletterOptIn: record.newsletterOptIn,
      answers: record.answers,
    },
  }
}

function readText(value: unknown, max: number): { ok: true; value: string } | { ok: false; reason: 'missing' | 'invalid' } {
  if (value == null || value === '') return { ok: false, reason: 'missing' }
  if (typeof value !== 'string') return { ok: false, reason: 'invalid' }
  const trimmed = value.trim().replace(/\s+/g, ' ')
  if (!trimmed) return { ok: false, reason: 'missing' }
  if (trimmed.length > max) return { ok: false, reason: 'invalid' }
  return { ok: true, value: trimmed }
}

function sanitizeWebsite(value: unknown): string | null | 'invalid' {
  if (value == null) return null
  if (typeof value !== 'string') return 'invalid'
  const trimmed = value.trim()
  if (!trimmed) return null
  if (trimmed.length > 300) return 'invalid'
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
  let url: URL
  try {
    url = new URL(withScheme)
  } catch {
    return 'invalid'
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return 'invalid'
  if (url.username || url.password) return 'invalid'
  if (!url.hostname.includes('.') || url.hostname.includes(' ')) return 'invalid'
  url.hash = ''
  const href = url.toString()
  if (href.length > 300) return 'invalid'
  return href
}

export function analysisFromStoredAnswers(answers: unknown): MarketingAnalysis | null {
  if (!isAnswerMap(answers)) return null
  return buildAnalysis(answers)
}
