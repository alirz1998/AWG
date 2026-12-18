// Regelbasierte Marketinganalyse für den öffentlichen Funnel /analyse.
// Reine Funktionen, kein Netzwerk: dieselben Antworten ergeben immer denselben Bericht.

export const PILLAR_IDS = ['website', 'social', 'ads', 'audience', 'funnel', 'tracking'] as const

export type PillarId = (typeof PILLAR_IDS)[number]

export const QUESTION_IDS = [...PILLAR_IDS, 'bottleneck'] as const

export type QuestionId = (typeof QUESTION_IDS)[number]

export type BottleneckId = PillarId | 'capacity'

export type AnswerMap = Record<PillarId, string> & { bottleneck: BottleneckId }

export type QuickWin = {
  title: string
  text: string
}

export type Insight = {
  title: string
  text: string
}

export type PillarResult = {
  id: PillarId
  label: string
  score: number
  answer: string
}

export type MarketingAnalysis = {
  score: number
  categoryLabel: string
  categorySummary: string
  pillars: PillarResult[]
  strengths: Insight[]
  bottlenecks: Insight[]
  statedBottleneck: string
  quickWins: QuickWin[]
}

type ScoredOption = {
  id: string
  label: string
  score: number
  gap: string
  strength?: string
  quickWin: QuickWin
}

type BottleneckOption = {
  id: BottleneckId
  label: string
}

export type PublicQuestion = {
  id: QuestionId
  prompt: string
  options: { id: string; label: string }[]
}

const CAPACITY_WIN: QuickWin = {
  title: 'Eine Person, 30 Minuten, jeden Montag',
  text: 'Benennt eine zuständige Person und einen festen Termin von 30 Minuten. In dem Termin nur drei Punkte: Was ist diese Woche veröffentlicht oder nachgefasst, welche Anfragen sind offen, was bleibt liegen. Kein neues Tool. Vier Wochen durchhalten, bevor ihr irgendetwas anderes aufbaut.',
}

const WEBSITE: ScoredOption[] = [
  {
    id: 'none',
    label: 'Wir haben keine eigene Website.',
    score: 15,
    gap: 'Ohne eigene Seite fehlt der Ort, an dem Interessenten in Ruhe prüfen, ob ihr der richtige Partner seid. Anfragen hängen dann fast nur an Empfehlung und Zufall.',
    quickWin: {
      title: 'Eine Seite, die Anfragen annimmt',
      text: 'In 30 Tagen reicht eine einzelne Seite: für wen ihr arbeitet, welches Problem ihr löst, ein konkreter Beweis (Projekt, Zahl oder Stimme) und ein Formular mit höchstens vier Feldern. Die Telefonnummer als klickbarer Link. Kein Menü mit zehn Punkten, bevor diese Seite steht.',
    },
  },
  {
    id: 'brochure',
    label: 'Die Website ist online, eher wie eine Visitenkarte.',
    score: 40,
    gap: 'Eine Visitenkarte informiert, sie holt aber selten eine Anfrage. Wer nicht in den ersten Sekunden sieht, ob ihr zuständig seid, geht zurück zur Suche.',
    quickWin: {
      title: 'Die Startseite auf eine Handlung zuspitzen',
      text: 'Nehmt die bestehende Startseite und streicht, was nicht zur Anfrage führt. Oben stehen Zielkunde, Angebot und der nächste Schritt. Ein Beweis direkt darunter. Formular oder Telefonnummer sind auf dem Handy ohne langes Scrollen erreichbar. Vier Wochen nur diese Seite, nicht der ganze Auftritt.',
    },
  },
  {
    id: 'leads',
    label: 'Solide Seite mit Kontaktweg, aber unregelmäßig Anfragen.',
    score: 70,
    strength: 'Ihr habt eine Website, über die Menschen euch erreichen können. Das ist mehr, als viele Betriebe im Alltag wirklich nutzen.',
    gap: 'Der Kontaktweg steht. Unregelmäßige Anfragen heißen meist: das Angebot ist nicht spitz genug, oder ihr seht nicht, welche Seite überhaupt besucht wird.',
    quickWin: {
      title: 'Eine Leistung, eine Zielgruppe, vier Wochen',
      text: 'Wählt die Leistung, die ihr am liebsten verkauft, und die Seite dazu. Schärft die Überschrift auf genau diese Zielgruppe. Messt vier Wochen nur zwei Zahlen: Aufrufe dieser Seite und Anfragen, die sich darauf beziehen. Alles andere bleibt, wie es ist.',
    },
  },
  {
    id: 'strong',
    label: 'Klare Seite, die regelmäßig qualifizierte Anfragen bringt.',
    score: 92,
    strength: 'Eure Website ist ein verlässlicher Anfragekanal und nicht nur eine digitale Visitenkarte.',
    gap: 'Hier liegt ihr vorn. Die Aufgabe ist, den Kanal zu halten, nicht ihn neu aufzusetzen.',
    quickWin: {
      title: 'Die Seite halten, die schon liefert',
      text: 'Ändert nicht, was Anfragen bringt. Haltet fest, welche Seite und welches Angebot die Gespräche auslösen. Einmal im Monat prüfen: Welche Frage kommt am Telefon, die die Seite noch nicht beantwortet? Nur diesen Satz ergänzen, nichts sonst umbauen.',
    },
  },
]

const SOCIAL: ScoredOption[] = [
  {
    id: 'silent',
    label: 'Kaum oder gar nicht aktiv.',
    score: 12,
    gap: 'Wer online nicht vorkommt, wird bei der kurzen Recherche vor dem Anruf leicht übersehen — auch wenn die Arbeit selbst gut ist.',
    quickWin: {
      title: 'Acht Beiträge, ein Thema, zwei Slots pro Woche',
      text: 'Nicht „mehr posten“, sondern ein Thema, das eure Kunden diese Woche wirklich beschäftigt. Skizziert acht Beiträge für vier Wochen, zwei feste Veröffentlichungstage. Jeder Beitrag endet mit einer konkreten Frage oder einem Angebot, nicht mit „Folgt uns“.',
    },
  },
  {
    id: 'sporadic',
    label: 'Ab und zu ein Beitrag, ohne festen Rhythmus.',
    score: 38,
    gap: 'Gelegentliche Beiträge bauen kein Wiedererkennen auf. Wer euch drei Wochen nicht sieht, erinnert sich nicht, wenn der Bedarf da ist.',
    quickWin: {
      title: 'Vier Wochen lang denselben Slot halten',
      text: 'Legt zwei Wochentage fest und veröffentlicht dort, auch wenn der Beitrag schlicht ist: ein Ergebnis, eine Kundenfrage, ein Blick hinter die Arbeit. Am Sonntag die beiden nächsten Beiträge in Stichpunkten, nicht als Perfektionsprojekt. Nach vier Wochen zählt nur, ob der Rhythmus gehalten hat.',
    },
  },
  {
    id: 'regular',
    label: 'Mehrere Beiträge im Monat, aber ohne klare Linie.',
    score: 68,
    strength: 'Ihr seid sichtbar und bleibt am Thema dran. Der Rhythmus ist da, die Linie noch nicht.',
    gap: 'Regelmäßigkeit ohne Linie wirkt beschäftigt, aber nicht wiedererkennbar. Follower sehen Aktivität, nicht wofür ihr steht.',
    quickWin: {
      title: 'Eine Linie, die man nach drei Beiträgen erkennt',
      text: 'Schreibt einen Satz: Für wen ist der Kanal, und welche Frage beantwortet ihr immer wieder. Die nächsten acht Beiträge dürfen nur zu diesem Satz passen. Formate auf zwei begrenzen, zum Beispiel Ergebnis und Einwand. Alles andere pausiert für 30 Tage.',
    },
  },
  {
    id: 'system',
    label: 'Fester Rhythmus mit wiedererkennbarer Linie.',
    score: 90,
    strength: 'Social Media läuft bei euch als System, nicht als gute Vorsätze. Das ist selten und tragfähig.',
    gap: 'Der Kanal steht. Der feinere Hebel ist, ob die Beiträge auch Gespräche auslösen.',
    quickWin: {
      title: 'Vom Beitrag zum Gespräch zählen',
      text: 'Lasst den Redaktionsplan in Ruhe. Hängt vier Wochen lang an jeden Beitrag eine eindeutige Reaktion: Antwort, Anfrage oder Gespräch. Notiert die Zahl montags. Beiträge, die nichts auslösen, fliegen im nächsten Monat aus dem Plan, auch wenn sie schön aussehen.',
    },
  },
]

const ADS: ScoredOption[] = [
  {
    id: 'none',
    label: 'Keine bezahlte Reichweite. Wir setzen auf organisch und Empfehlung.',
    score: 42,
    gap: 'Organisch und Empfehlung sind eine gesunde Basis. Bezahlte Reichweite ist kein Pflichtfehler — sie ist ein Hebel, den ihr noch nicht nutzt, wenn die Anfragen planbar wachsen sollen.',
    quickWin: {
      title: 'Erst entscheiden, ob ein Test überhaupt dran ist',
      text: '30 Tage lang kein Kampagnen-Bauprojekt. Schreibt auf: welches eine Angebot ihr bewerben würdet, wen genau, und was eine Anfrage euch wert ist. Wenn diese drei Sätze nicht stehen, ist Budget der falsche nächste Schritt. Wenn sie stehen, reicht danach ein kleiner Test mit Deckel.',
    },
  },
  {
    id: 'stalled',
    label: 'Schon Geld ausgegeben, ohne klares Ergebnis.',
    score: 36,
    gap: 'Geld ohne saubere Zahl ist der teuerste Zustand: Ihr wisst nicht, ob Werbung nicht passt oder ob ihr sie nicht lesen konntet.',
    quickWin: {
      title: 'Eine Kampagne, ein Ziel, ein Deckel',
      text: 'Alles pausieren, was läuft. 30 Tage nur ein Angebot, eine eng beschriebene Zielgruppe, ein kleines Tagesbudget und eine einzige Conversion: die Anfrage, nicht der Klick. Einmal pro Woche die Kosten pro Anfrage notieren. Ohne diese Zahl keine zweite Kampagne.',
    },
  },
  {
    id: 'running',
    label: 'Kampagnen laufen, die Ergebnisse schwanken.',
    score: 72,
    strength: 'Ihr schaltet nicht nur, ihr seid im Markt. Schwankung ist normal, solange ihr sie einer Ursache zuordnet.',
    gap: 'Laufende Kampagnen ohne festen Wochenblick werden teuer, bevor jemand merkt, welches Motiv oder welche Zielgruppe zieht.',
    quickWin: {
      title: 'Ein Wochenzettel für die eine Kennzahl',
      text: 'Wählt eine Kennzahl, zum Beispiel Kosten pro qualifizierter Anfrage. Jeden Montag dieselbe Zeile: Ausgabe, Anfragen, Kosten pro Anfrage, was ihr diese Woche anpasst. Nur eine Änderung pro Woche. Nach vier Einträgen seht ihr, ob die Schwankung am Motiv, an der Zielgruppe oder am Angebot liegt.',
    },
  },
  {
    id: 'managed',
    label: 'Kampagnen mit Ziel, Budget und nachvollziehbaren Kosten pro Anfrage.',
    score: 93,
    strength: 'Bezahlte Reichweite ist bei euch steuerbar. Ihr kennt die Kosten pro Anfrage und entscheidet daran.',
    gap: 'Der Kanal ist geführt. Der nächste Gewinn liegt in der Qualität der Anfragen, nicht in mehr Budget.',
    quickWin: {
      title: 'Anfragequalität vor mehr Budget',
      text: 'Erhöht 30 Tage lang kein Budget. Markiert jede Anfrage aus Ads als passend oder unpassend und notiert den Grund in einem Satz. Nur Zielgruppen oder Formulierungen ändern, die unpassende Anfragen erzeugen. Mehr Budget erst, wenn der Anteil passender Anfragen stabil ist.',
    },
  },
]

const AUDIENCE: ScoredOption[] = [
  {
    id: 'everyone',
    label: 'Eigentlich alle, die unsere Leistung brauchen.',
    score: 12,
    gap: '„Alle“ ist keine Zielgruppe. Texte, Anzeigen und Gespräche werden dann beliebig, und die richtigen Leute erkennen sich nicht.',
    quickWin: {
      title: 'Eine Seite, die das Team wirklich benutzt',
      text: 'Ein Dokument, eine Seite: wer in den letzten guten Aufträgen tatsächlich gekauft hat, welches Problem teuer war, welcher Satz sie abholt, welcher Einwand kommt. Die nächsten Website-Texte und Beiträge nur noch gegen dieses Blatt prüfen. Nicht fünf Personas, eine.',
    },
  },
  {
    id: 'rough',
    label: 'Grobe Vorstellung, zum Beispiel Branche oder Region — nicht festgehalten.',
    score: 45,
    gap: 'Eine grobe Vorstellung im Kopf reicht nicht, sobald zwei Personen Texte schreiben oder Anfragen annehmen. Dann driftet die Ansprache auseinander.',
    quickWin: {
      title: 'Die grobe Vorstellung auf eine Seite bringen',
      text: 'Schreibt die Zielgruppe so auf, dass eine neue Kollegin sie ohne Rückfrage nutzen kann: Branche oder Situation, Region, das teure Problem, ein Satz, den diese Menschen sagen. 30 Tage lang jeder neue Text nur, wenn er zu dieser Seite passt.',
    },
  },
  {
    id: 'defined',
    label: 'Konkrete Zielgruppe, im Team bekannt.',
    score: 74,
    strength: 'Ihr wisst, wen ihr ansprechen wollt, und das Team trägt dasselbe Bild. Das macht Texte und Gespräche deutlich schärfer.',
    gap: 'Bekannt im Team ist stark. Was fehlt, ist oft die schriftliche Form, damit neue Texte nicht wieder weicher werden.',
    quickWin: {
      title: 'Das gemeinsame Bild festhalten und daran prüfen',
      text: 'Bringt die bekannte Zielgruppe auf eine Seite, inklusive des häufigsten Einwands und des Angebots dagegen. Legt die Seite neben die drei wichtigsten Texte (Website, Angebot, nächster Beitrag) und streicht Sätze, die auch für jeden anderen Betrieb gelten könnten.',
    },
  },
  {
    id: 'written',
    label: 'Schriftlich: wer, welches Problem, welcher Einwand, welches Angebot.',
    score: 95,
    strength: 'Eure Zielgruppe ist festgehalten, nicht nur im Kopf. Dadurch bleiben Angebot und Ansprache stabil.',
    gap: 'Die Schärfe ist da. Sie nutzt nur etwas, wenn neue Maßnahmen sie auch verwenden.',
    quickWin: {
      title: 'Die Zielgruppe gegen echte Gespräche halten',
      text: 'Ändert das Blatt nicht aus dem Bauch. Sammelt 30 Tage lang Einwände aus echten Gesprächen. Einmal am Monatsende: Steht der Einwand schon auf der Seite, und beantwortet ihn die Website? Nur diese Lücke schließen.',
    },
  },
]

const FUNNEL: ScoredOption[] = [
  {
    id: 'chance',
    label: 'Unterschiedlich. Meist Anruf, Mail oder Zufall.',
    score: 15,
    gap: 'Ohne festen Weg hängt jede Anfrage an der Person, die gerade rangeht. Gute Interessenten gehen unter, weil niemand denselben nächsten Schritt erwartet.',
    quickWin: {
      title: 'Jede Anfrage bekommt denselben nächsten Schritt',
      text: 'Legt einen Weg fest, der in einen Satz passt: Anfrage kommt herein, eine benannte Person antwortet innerhalb eines Werktags, der nächste Schritt ist ein Gespräch mit Termin. Eine einfache Liste reicht: Datum, Name, Status. Vier Wochen keine Ausnahme „wir melden uns schon“.',
    },
  },
  {
    id: 'inbox',
    label: 'Formular oder Mail, danach kümmert sich, wer gerade Zeit hat.',
    score: 42,
    gap: 'Das Formular sammelt Anfragen, die Zuständigkeit ist aber unklar. Genau dort versanden warme Kontakte.',
    quickWin: {
      title: 'Eine zuständige Person, eine Frist',
      text: 'Benennt eine Person, die neue Anfragen besitzt, auch wenn sie später weitergibt. Frist: Reaktion innerhalb eines Werktags, mit einem konkreten Terminvorschlag statt „Danke, wir melden uns“. Freitags 15 Minuten: Was ist noch offen?',
    },
  },
  {
    id: 'owned',
    label: 'Fester Ablauf von der Anfrage bis zum Gespräch.',
    score: 73,
    strength: 'Von der Anfrage bis zum Gespräch gibt es bei euch einen Weg, nicht nur gute Absichten.',
    gap: 'Der Ablauf bis zum Gespräch steht. Offen bleibt oft, was mit Anfragen passiert, die nicht sofort zusagen.',
    quickWin: {
      title: 'Das Nachfassen in den Ablauf schreiben',
      text: 'Ergänzt den bestehenden Weg um einen einzigen Nachfass: wenn nach dem ersten Gespräch keine Entscheidung da ist, ein festes Datum und ein Satz, wer sich meldet. 30 Tage lang jede solche Anfrage mit Datum in der Liste. Kein neues CRM, bevor diese eine Schleife sitzt.',
    },
  },
  {
    id: 'visible',
    label: 'Ablauf mit Zuständigkeit, Nachfassen und Überblick über offene Anfragen.',
    score: 95,
    strength: 'Anfragen haben bei euch eine zuständige Person, einen nächsten Schritt und einen Überblick. Das ist der Kern eines funktionierenden Vertriebs.',
    gap: 'Der Funnel ist sichtbar. Feinschliff heißt, die offenen Punkte wirklich im Termin zu schließen.',
    quickWin: {
      title: 'Den Überblick im Wochenrhythmus schließen',
      text: 'Lasst das System, wie es ist. Ein fester Kurztermin pro Woche nur für offene Anfragen: wer wartet auf uns, wer wartet auf eine Entscheidung, was ist älter als 14 Tage. Alles, was älter ist, bekommt entweder einen Termin oder wird bewusst geschlossen.',
    },
  },
]

const TRACKING: ScoredOption[] = [
  {
    id: 'blind',
    label: 'Wir sehen nicht, woher Anfragen kommen.',
    score: 10,
    gap: 'Ohne Herkunft entscheidet ihr über Zeit und Budget aus dem Gefühl. Kanäle, die nichts bringen, bleiben, und Kanäle, die tragen, werden nicht ausgebaut.',
    quickWin: {
      title: 'Drei Zahlen, vier Montage',
      text: 'Keine neue Software. Eine Tabelle mit drei Spalten: Anfragen diese Woche, Herkunft (Website, Empfehlung, Ads, Social, sonstiges), Gespräche daraus. Eine Person trägt sie jeden Montag für die Vorwoche ein. Nach vier Wochen wisst ihr, welcher Kanal überhaupt ein Gespräch wert ist.',
    },
  },
  {
    id: 'gut',
    label: 'Bauchgefühl, manchmal eine Rückfrage im Gespräch.',
    score: 34,
    gap: 'Bauchgefühl trifft oft die großen Linien und verpasst die leisen. Eine Rückfrage im Gespräch ist besser als nichts, aber sie ist nicht vergleichbar.',
    quickWin: {
      title: 'Die Rückfrage zur Pflichtzeile machen',
      text: 'Jede neue Anfrage bekommt vor der Antwort eine Herkunft, notiert in derselben Liste. Die Frage im Gespräch bleibt zusätzlich: „Wie sind Sie auf uns gekommen?“ Montags die Verteilung ansehen, nicht interpretieren. Nach 30 Tagen die eine Quelle streichen oder stärken, die klar aus der Reihe fällt.',
    },
  },
  {
    id: 'partial',
    label: 'Einzelne Kanäle sehen wir, zum Beispiel Google oder Meta.',
    score: 66,
    strength: 'Ihr seht zumindest einzelne Kanäle in Zahlen und entscheidet nicht mehr komplett im Nebel.',
    gap: 'Einzelne Kanäle zu sehen reicht nicht, solange Empfehlung, Website und Social daneben unsichtbar bleiben. Dann wirkt der gemessene Kanal wichtiger, als er ist.',
    quickWin: {
      title: 'Die fehlenden Kanäle neben die bekannten Zahlen stellen',
      text: 'Lasst das bestehende Tracking an. Ergänzt vier Wochen lang nur die Herkunft, die das Tool nicht sieht: Empfehlung, direkt, Social organisch. Eine Zeile pro Anfrage. Am Ende des Monats die Kanäle nebeneinander, inklusive der bisher unsichtbaren.',
    },
  },
  {
    id: 'weekly',
    label: 'Wir wissen je Kanal, was Anfragen bringt, und schauen regelmäßig drauf.',
    score: 94,
    strength: 'Ihr könnt sagen, welcher Kanal Anfragen bringt, und ihr schaut regelmäßig hin. Damit lassen sich Budget und Zeit begründen.',
    gap: 'Die Messung steht. Der Gewinn liegt jetzt darin, eine Entscheidung aus den Zahlen auch wirklich zu treffen.',
    quickWin: {
      title: 'Eine Entscheidung aus den letzten vier Wochen',
      text: 'Keine neue Kennzahl. Nehmt die vorhandenen Zahlen und trefft eine Entscheidung für die nächsten 30 Tage: ein Kanal bekommt mehr Aufmerksamkeit, einer wird gekürzt. Schreibt den Satz auf und prüft am Ende des Monats nur, ob ihr euch daran gehalten habt.',
    },
  },
]

const BOTTLENECKS: BottleneckOption[] = [
  { id: 'website', label: 'Die Website bringt zu wenig qualifizierte Anfragen.' },
  { id: 'social', label: 'Wir sind online zu wenig sichtbar.' },
  { id: 'ads', label: 'Bezahlte Werbung fehlt oder rechnet sich nicht.' },
  { id: 'audience', label: 'Wir sprechen zu viele oder die falschen Leute an.' },
  { id: 'funnel', label: 'Anfragen kommen, aber wir verlieren sie unterwegs.' },
  { id: 'tracking', label: 'Wir entscheiden ohne klare Zahlen.' },
  { id: 'capacity', label: 'Es fehlt weniger an Ideen als an Zeit und einer zuständigen Person.' },
]

const PILLARS: { id: PillarId; label: string; prompt: string; options: ScoredOption[] }[] = [
  {
    id: 'website',
    label: 'Website & Conversion',
    prompt: 'Wie arbeitet eure Website für euch?',
    options: WEBSITE,
  },
  {
    id: 'social',
    label: 'Social Media & Content',
    prompt: 'Wie regelmäßig seid ihr auf Social Media sichtbar?',
    options: SOCIAL,
  },
  {
    id: 'ads',
    label: 'Performance Ads & Reichweite',
    prompt: 'Wie geht ihr mit bezahlter Reichweite um?',
    options: ADS,
  },
  {
    id: 'audience',
    label: 'Zielgruppen-Klarheit',
    prompt: 'Wie klar ist eure Zielgruppe beschrieben?',
    options: AUDIENCE,
  },
  {
    id: 'funnel',
    label: 'Lead-Generierung & Funnel',
    prompt: 'Was passiert, wenn sich jemand für euch interessiert?',
    options: FUNNEL,
  },
  {
    id: 'tracking',
    label: 'Messbarkeit & Tracking',
    prompt: 'Könnt ihr sagen, woher eure Anfragen kommen?',
    options: TRACKING,
  },
]

export const QUESTIONS: PublicQuestion[] = [
  ...PILLARS.map((pillar) => ({
    id: pillar.id,
    prompt: pillar.prompt,
    options: pillar.options.map((option) => ({ id: option.id, label: option.label })),
  })),
  {
    id: 'bottleneck',
    prompt: 'Wo drückt der Schuh gerade am meisten?',
    options: BOTTLENECKS.map((option) => ({ id: option.id, label: option.label })),
  },
]

const PILLAR_BY_ID = new Map(PILLARS.map((pillar) => [pillar.id, pillar]))

function categoryFor(score: number): { label: string; summary: string } {
  if (score < 40) {
    return {
      label: 'Frühe Basis mit viel Potenzial',
      summary:
        'Mehrere Grundlagen sind noch offen. Das ist keine Bewertung der Arbeit, sondern eine Reihenfolge: In den nächsten 30 Tagen einen Kanal und einen Anfrageweg verlässlich machen, nicht alles gleichzeitig.',
    }
  }
  if (score < 65) {
    return {
      label: 'Solide Basis mit Luft nach oben',
      summary:
        'Die Basis steht. Was meist fehlt, ist nicht noch ein Kanal, sondern Schärfe: wen ihr ansprecht, was als Anfrage zählt und woran ihr in vier Wochen erkennt, ob es wirkt.',
    }
  }
  if (score < 85) {
    return {
      label: 'Guter Stand, gezielt nachschärfen',
      summary:
        'Vieles läuft schon. Der Hebel liegt in den ein, zwei Stellen, die hinter dem Rest zurückbleiben — dort gehen Anfragen verloren, die der übrige Auftritt schon erzeugt.',
    }
  }
  return {
    label: 'Stark aufgestellt',
    summary:
      'Ihr seid überdurchschnittlich klar aufgestellt. Der nächste Schritt ist Feinschliff und Konstanz, nicht ein neuer Grundaufbau.',
  }
}

export function buildAnalysis(answers: AnswerMap): MarketingAnalysis {
  const pillars: PillarResult[] = PILLARS.map((pillar) => {
    const option = pillar.options.find((item) => item.id === answers[pillar.id])
    if (!option) {
      throw new Error(`Unbekannte Antwort für ${pillar.id}`)
    }
    return {
      id: pillar.id,
      label: pillar.label,
      score: option.score,
      answer: option.label,
    }
  })

  const score = Math.round(pillars.reduce((sum, pillar) => sum + pillar.score, 0) / pillars.length)
  const category = categoryFor(score)
  const stated = BOTTLENECKS.find((item) => item.id === answers.bottleneck)
  if (!stated) {
    throw new Error('Unbekannter Engpass')
  }

  const strengths = [...pillars]
    .filter((pillar) => pillar.score >= 65)
    .sort((a, b) => b.score - a.score)
    .slice(0, 2)
    .map((pillar) => {
      const option = PILLAR_BY_ID.get(pillar.id)!.options.find((item) => item.score === pillar.score)!
      return {
        title: pillar.label,
        text: option.strength ?? `${pillar.answer} Das trägt euch schon.`,
      }
    })

  const weak = [...pillars]
    .filter((pillar) => pillar.score < 75)
    .sort((a, b) => a.score - b.score || PILLAR_IDS.indexOf(a.id) - PILLAR_IDS.indexOf(b.id))

  const bottleneckSource = weak.length > 0 ? weak.slice(0, 2) : [...pillars].sort((a, b) => a.score - b.score).slice(0, 1)
  const bottlenecks = bottleneckSource.map((pillar) => {
    const option = PILLAR_BY_ID.get(pillar.id)!.options.find((item) => item.label === pillar.answer)!
    return { title: pillar.label, text: option.gap }
  })

  const quickWinIds: (PillarId | 'capacity')[] = []
  if (answers.bottleneck === 'capacity') {
    quickWinIds.push('capacity')
  } else {
    quickWinIds.push(answers.bottleneck)
  }
  const byWeakness = [...pillars].sort(
    (a, b) => a.score - b.score || PILLAR_IDS.indexOf(a.id) - PILLAR_IDS.indexOf(b.id)
  )
  for (const pillar of byWeakness) {
    if (quickWinIds.length >= 3) break
    if (!quickWinIds.includes(pillar.id)) quickWinIds.push(pillar.id)
  }

  const quickWins = quickWinIds.slice(0, 3).map((id) => {
    if (id === 'capacity') return CAPACITY_WIN
    const pillar = PILLAR_BY_ID.get(id)!
    const option = pillar.options.find((item) => item.id === answers[id])!
    return option.quickWin
  })

  return {
    score,
    categoryLabel: category.label,
    categorySummary: category.summary,
    pillars,
    strengths,
    bottlenecks,
    statedBottleneck: stated.label,
    quickWins,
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
  for (const pillar of PILLARS) {
    const selected = record[pillar.id]
    if (typeof selected !== 'string') return false
    if (!pillar.options.some((option) => option.id === selected)) return false
  }
  const bottleneck = record.bottleneck
  if (typeof bottleneck !== 'string') return false
  if (!BOTTLENECKS.some((option) => option.id === bottleneck)) return false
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
  const answersRecord = record.answers as Record<string, unknown>
  if (!isAnswerMap(answersRecord)) {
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
      answers: answersRecord,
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
  url.username = ''
  url.password = ''
  const href = url.toString()
  if (href.length > 300) return 'invalid'
  return href
}

export function analysisFromStoredAnswers(answers: unknown): MarketingAnalysis | null {
  if (!isAnswerMap(answers)) return null
  return buildAnalysis(answers)
}

