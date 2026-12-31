'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

export default function QuestionnaireUnlockButton({
  projectId,
  projectLabel,
}: {
  projectId: string
  projectLabel: string
}) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function unlock() {
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      const response = await fetch('/api/admin/questionnaire/unlock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId }),
      })
      const payload = (await response.json().catch(() => null)) as { error?: string } | null
      if (!response.ok) {
        setError(payload?.error ?? 'Der Fragebogen konnte nicht freigegeben werden.')
        return
      }
      router.refresh()
    } catch {
      setError('Der Fragebogen konnte nicht freigegeben werden.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mt-3">
      <button
        type="button"
        onClick={() => void unlock()}
        disabled={busy}
        className="inline-flex min-h-11 items-center rounded-full border border-[var(--hairline)] px-4 text-sm font-medium text-white transition active:scale-95 disabled:opacity-50"
      >
        {busy ? 'Wird freigegeben...' : 'Fragebogen wieder freigeben'}
      </button>
      <p className="mt-1 text-xs text-[var(--muted)]">Für {projectLabel}. Danach kann der Kunde ihn erneut bearbeiten und abschicken.</p>
      {error ? (
        <p className="mt-1 text-xs text-red-200" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  )
}
