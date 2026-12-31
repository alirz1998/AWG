'use client'

import { useState } from 'react'
import TourCoachmark from '@/components/TourCoachmark'
import type { TourStep } from '@/lib/onboarding'

const STEPS: TourStep[] = [
  { id: 'uebersicht', title: 'Übersicht', body: 'Hier siehst du den Stand deines Projekts.', href: '/tour-vorschau', openLabel: 'Öffnen', target: 'uebersicht' },
  { id: 'kalender', title: 'Content-Kalender', body: 'Hier siehst du die geplanten Beiträge.', href: '/tour-vorschau', openLabel: 'Öffnen', target: 'kalender' },
  { id: 'freigabe', title: 'Freigabe', body: 'Hier gibst du Beiträge frei oder wünschst eine Änderung.', href: '/tour-vorschau', openLabel: 'Öffnen', target: 'freigabe' },
  { id: 'dokumente', title: 'Dokumente', body: 'Hier öffnest du die Dateien zu deinem Projekt.', href: '/tour-vorschau', openLabel: 'Öffnen', target: 'dokumente' },
]

export default function TourPreview() {
  const [index, setIndex] = useState(0)

  return (
    <div className="min-h-screen bg-[var(--background)] px-4 py-6 text-white">
      <h1 data-tour="uebersicht" className="inline-block text-2xl font-light">
        Übersicht
      </h1>
      <p data-tour="kalender" className="mt-10 text-lg">
        Content-Kalender
      </p>
      <p data-tour="freigabe" className="mt-10 text-lg">
        Freigabe
      </p>
      <p data-tour="dokumente" className="mt-10 text-lg">
        Dokumente
      </p>
      <TourCoachmark
        steps={STEPS}
        index={index}
        onLocalAction={(action) => {
          if (action === 'back') setIndex((value) => Math.max(0, value - 1))
          if (action === 'advance') setIndex((value) => Math.min(STEPS.length - 1, value + 1))
        }}
      />
    </div>
  )
}
