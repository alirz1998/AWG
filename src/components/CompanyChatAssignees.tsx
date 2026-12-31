'use client'

import { useEffect, useState } from 'react'
import { btnPrimary } from '@/lib/ui'

type Person = { userId: string; name: string }

export default function CompanyChatAssignees({
  companyId,
  canEdit,
}: {
  companyId: string
  canEdit: boolean
}) {
  const [team, setTeam] = useState<Person[]>([])
  const [selected, setSelected] = useState<string[]>([])
  const [schemaReady, setSchemaReady] = useState(true)
  const [hint, setHint] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    async function load() {
      const response = await fetch(`/api/chat/assignees?companyId=${encodeURIComponent(companyId)}`, { cache: 'no-store' })
      const body = (await response.json().catch(() => null)) as {
        schemaReady?: unknown
        assigneeIds?: unknown
        team?: unknown
      } | null
      if (!response.ok) return
      setSchemaReady(body?.schemaReady !== false)
      setSelected(Array.isArray(body?.assigneeIds) ? body.assigneeIds.filter((id): id is string => typeof id === 'string') : [])
      setTeam(Array.isArray(body?.team) ? body.team.filter(isPerson) : [])
    }
    void load()
  }, [companyId])

  async function save() {
    setBusy(true)
    setHint(null)
    try {
      const response = await fetch('/api/chat/assignees', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ companyId, userIds: selected }),
      })
      const body = (await response.json().catch(() => null)) as { error?: unknown } | null
      setHint(response.ok ? 'Gespeichert.' : typeof body?.error === 'string' ? body.error : 'Speichern hat nicht geklappt.')
    } finally {
      setBusy(false)
    }
  }

  if (!schemaReady) {
    return <p className="mb-6 text-sm text-[var(--muted)]">Zuständige für den Chat sind noch nicht eingerichtet.</p>
  }

  return (
    <section className="mb-6 rounded-2xl border border-[var(--hairline)] bg-[var(--card)] p-4">
      <h2 className="text-sm font-medium text-white">Zuständig für den Chat</h2>
      <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">
        Kunden dieser Firma können nur mit diesen Personen eine neue Unterhaltung starten. Ist niemand gewählt, gelten alle
        AWG-Admins.
      </p>
      <ul className="mt-3 space-y-2">
        {team.map((person) => {
          const checked = selected.includes(person.userId)
          return (
            <li key={person.userId}>
              <label className="flex min-h-11 items-center gap-3 text-sm text-white">
                <input
                  type="checkbox"
                  checked={checked}
                  disabled={!canEdit}
                  onChange={() =>
                    setSelected((current) =>
                      checked ? current.filter((id) => id !== person.userId) : [...current, person.userId],
                    )
                  }
                />
                {person.name}
              </label>
            </li>
          )
        })}
      </ul>
      {canEdit ? (
        <button type="button" className={`${btnPrimary} mt-3`} onClick={() => void save()} disabled={busy}>
          Speichern
        </button>
      ) : null}
      {hint ? <p className="mt-2 text-xs text-[var(--muted)]">{hint}</p> : null}
    </section>
  )
}

function isPerson(value: unknown): value is Person {
  if (!value || typeof value !== 'object') return false
  const row = value as Person
  return typeof row.userId === 'string' && typeof row.name === 'string'
}
