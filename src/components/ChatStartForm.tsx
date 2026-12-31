'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { btnPrimary, btnSecondary } from '@/lib/ui'

type Person = { userId: string; name: string }
type Company = { id: string; name: string }

type Options = {
  schemaReady?: unknown
  companies?: unknown
  team?: unknown
  customerStaff?: unknown
  fallbackAdmins?: unknown
  customerCompanyId?: unknown
}

export default function ChatStartForm({ staff }: { staff: boolean }) {
  const router = useRouter()
  const [mode, setMode] = useState<'pick' | 'customer' | 'team' | 'people'>('pick')
  const [companies, setCompanies] = useState<Company[]>([])
  const [team, setTeam] = useState<Person[]>([])
  const [customerStaff, setCustomerStaff] = useState<Person[]>([])
  const [people, setPeople] = useState<Person[]>([])
  const [companyId, setCompanyId] = useState<string | null>(null)
  const [fallbackAdmins, setFallbackAdmins] = useState(false)
  const [schemaReady, setSchemaReady] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    async function load() {
      const response = await fetch('/api/chat/start', { cache: 'no-store' })
      const body = (await response.json().catch(() => null)) as Options | null
      if (!response.ok) {
        setError('Die Auswahl konnte nicht geladen werden.')
        return
      }
      setSchemaReady(body?.schemaReady !== false)
      setCompanies(Array.isArray(body?.companies) ? body.companies.filter(isCompany) : [])
      setTeam(Array.isArray(body?.team) ? body.team.filter(isPerson) : [])
      setCustomerStaff(Array.isArray(body?.customerStaff) ? body.customerStaff.filter(isPerson) : [])
      setFallbackAdmins(body?.fallbackAdmins === true)
      setCompanyId(typeof body?.customerCompanyId === 'string' ? body.customerCompanyId : null)
      if (!staff) setMode('people')
    }
    void load()
  }, [staff])

  async function openConversation(payload: { kind: 'customer' | 'internal' | 'note'; companyId?: string; otherUserId?: string }) {
    setBusy(true)
    setError(null)
    try {
      const response = await fetch('/api/chat/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const body = (await response.json().catch(() => null)) as { conversationId?: unknown; error?: unknown } | null
      if (!response.ok || typeof body?.conversationId !== 'string') {
        setError(typeof body?.error === 'string' ? body.error : 'Die Unterhaltung konnte nicht geöffnet werden.')
        return
      }
      router.push(`/chat/${body.conversationId}`)
    } finally {
      setBusy(false)
    }
  }

  async function chooseCompany(id: string) {
    setCompanyId(id)
    setBusy(true)
    setError(null)
    try {
      const response = await fetch(`/api/chat/start?companyId=${encodeURIComponent(id)}`, { cache: 'no-store' })
      const body = (await response.json().catch(() => null)) as { people?: unknown } | null
      setPeople(Array.isArray(body?.people) ? body.people.filter(isPerson) : [])
      setMode('people')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <Link href="/chat" className="text-sm text-white/60 underline">
        ← Zurück zum Chat
      </Link>
      <h1 className="mb-2 mt-4 text-2xl font-light text-white">Neue Unterhaltung</h1>
      <p className="mb-5 text-sm text-[var(--muted)]">Wähle, mit wem du schreiben möchtest.</p>

      {!schemaReady ? <p className="text-sm text-[var(--muted)]">Der Chat ist noch nicht eingerichtet.</p> : null}
      {error ? <p className="mb-4 text-sm text-white/80">{error}</p> : null}

      {staff && mode === 'pick' ? (
        <div className="space-y-2">
          <button type="button" className={`${btnSecondary} w-full`} onClick={() => setMode('customer')} disabled={busy}>
            Kunde
          </button>
          <button type="button" className={`${btnSecondary} w-full`} onClick={() => setMode('team')} disabled={busy}>
            Team
          </button>
          <button
            type="button"
            className={`${btnPrimary} w-full`}
            onClick={() => void openConversation({ kind: 'note' })}
            disabled={busy}
          >
            Nur für mich
          </button>
        </div>
      ) : null}

      {staff && mode === 'customer' ? (
        <ChoiceList
          empty="Noch keine Kunden angelegt."
          items={companies.map((company) => ({ id: company.id, label: company.name }))}
          onPick={(id) => void chooseCompany(id)}
          disabled={busy}
        />
      ) : null}

      {staff && mode === 'team' ? (
        <ChoiceList
          empty="Kein weiteres Team-Mitglied gefunden."
          items={team.map((person) => ({ id: person.userId, label: person.name }))}
          onPick={(id) => void openConversation({ kind: 'internal', otherUserId: id })}
          disabled={busy}
        />
      ) : null}

      {mode === 'people' ? (
        <>
          {!staff && fallbackAdmins ? (
            <p className="mb-3 text-sm text-[var(--muted)]">Für deine Firma ist noch niemand fest zuständig. Du siehst die AWG-Admins.</p>
          ) : null}
          <ChoiceList
            empty={staff ? 'Für diese Firma ist noch keine Person eingeladen.' : 'Derzeit ist keine AWG-Person erreichbar.'}
            items={(staff ? people : customerStaff).map((person) => ({ id: person.userId, label: person.name }))}
            onPick={(id) =>
              void openConversation({
                kind: 'customer',
                companyId: companyId ?? undefined,
                otherUserId: id,
              })
            }
            disabled={busy}
          />
        </>
      ) : null}
    </div>
  )
}

function ChoiceList({
  items,
  empty,
  onPick,
  disabled,
}: {
  items: { id: string; label: string }[]
  empty: string
  onPick: (id: string) => void
  disabled: boolean
}) {
  if (items.length === 0) return <p className="text-sm text-[var(--muted)]">{empty}</p>
  return (
    <ul className="space-y-2">
      {items.map((item) => (
        <li key={item.id}>
          <button
            type="button"
            className="flex min-h-12 w-full items-center rounded-2xl border border-[var(--hairline)] bg-[var(--card)] px-4 text-left text-sm text-white transition hover:bg-white/5 disabled:opacity-50"
            onClick={() => onPick(item.id)}
            disabled={disabled}
          >
            {item.label}
          </button>
        </li>
      ))}
    </ul>
  )
}

function isPerson(value: unknown): value is Person {
  if (!value || typeof value !== 'object') return false
  const row = value as Person
  return typeof row.userId === 'string' && typeof row.name === 'string'
}

function isCompany(value: unknown): value is Company {
  if (!value || typeof value !== 'object') return false
  const row = value as Company
  return typeof row.id === 'string' && typeof row.name === 'string'
}
