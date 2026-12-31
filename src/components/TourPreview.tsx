'use client'

import { useState } from 'react'
import TourCoachmark from '@/components/TourCoachmark'
import type { TourStep } from '@/lib/onboarding'

const STEPS: TourStep[] = [
  { id: 'uebersicht', title: 'Übersicht', body: 'Hier siehst du den Stand deines Projekts.', href: '/tour-vorschau', openLabel: 'Öffnen', target: 'uebersicht' },
  { id: 'kalender', title: 'Content-Kalender', body: 'Hier siehst du die geplanten Beiträge.', href: '/tour-vorschau', openLabel: 'Öffnen', target: 'kalender' },
  { id: 'mehr', title: 'Mehr', body: 'Unter Mehr findest du dein Profil und kannst die Tour später neu starten.', href: '/tour-vorschau', openLabel: 'Öffnen', target: 'mehr' },
  { id: 'chat', title: 'Chat', body: 'Hier schreibst du uns direkt.', href: '/tour-vorschau', openLabel: 'Öffnen', target: 'chat' },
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
      <button
        type="button"
        data-tour="chat"
        className="fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] right-4 z-40 inline-flex h-14 w-14 items-center justify-center rounded-full border border-[var(--hairline)] bg-[var(--card)] text-white"
      >
        Chat
      </button>
      <nav
        aria-label="Hauptnavigation"
        className="fixed inset-x-0 bottom-0 z-50 border-t border-[var(--hairline)] bg-[var(--background)] pb-[env(safe-area-inset-bottom)]"
      >
        <ul className="grid grid-cols-5 px-1 pt-1">
          {['Übersicht', 'Kalender', 'Dokumente', 'Projekt', 'Mehr'].map((label) => (
            <li key={label}>
              <span
                data-tour={label === 'Mehr' ? 'mehr' : undefined}
                className="flex min-h-14 items-center justify-center text-[11px] text-[var(--muted)]"
              >
                {label}
              </span>
            </li>
          ))}
        </ul>
      </nav>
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
