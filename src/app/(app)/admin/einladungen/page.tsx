'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { SERVICE_LABELS, ROLE_LABELS } from '@/lib/labels'
import DeleteItemButton from '@/components/DeleteItemButton'
import { inviteDeliveryHint, sendInviteEmail } from '@/lib/invite-client'
import { CUSTOMER_INVITE_ROLES } from '@/lib/permissions'

type ProjectOption = {
  id: string
  service_type: string
  companies: { name: string } | { name: string }[]
}

type InvitationRow = {
  id: string
  email: string
  role: string
  status: string
  token: string
  expires_at: string
  projects: { service_type: string; companies: { name: string } | { name: string }[] } | { service_type: string; companies: { name: string } | { name: string }[] }[] | null
}

const ROLES = CUSTOMER_INVITE_ROLES

const STATUS_LABELS: Record<string, string> = {
  offen: 'Offen',
  angenommen: 'Angenommen',
  abgelaufen: 'Abgelaufen',
}

function projectLabel(projects: InvitationRow['projects']): string {
  const p = Array.isArray(projects) ? projects[0] : projects
  if (!p) return 'AWG-Team'
  const companyName = Array.isArray(p.companies) ? p.companies[0]?.name : p.companies?.name
  return `${companyName} — ${SERVICE_LABELS[p.service_type] ?? p.service_type}`
}

export default function AdminEinladungenPage() {
  const supabase = createClient()

  const [projects, setProjects] = useState<ProjectOption[]>([])
  const [projectId, setProjectId] = useState('')
  const [role, setRole] = useState('ansprechperson')
  const [email, setEmail] = useState('')

  const [invitations, setInvitations] = useState<InvitationRow[]>([])
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [contractsConfirmed, setContractsConfirmed] = useState(false)

  const loadInvitations = useCallback(() => {
    supabase
      .from('invitations')
      .select('id, email, role, status, token, expires_at, projects(service_type, companies(name))')
      .order('created_at', { ascending: false })
      .then(({ data }) => setInvitations((data as InvitationRow[]) ?? []))
  }, [supabase])

  useEffect(() => {
    supabase
      .from('projects')
      .select('id, service_type, companies(name)')
      .then(({ data }) => setProjects((data as ProjectOption[]) ?? []))
    loadInvitations()
  }, [supabase, loadInvitations])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError(null)

    if (!contractsConfirmed) {
      setLoading(false)
      setError('Bitte bestätigen, dass Vertrag und AVV unterschrieben sind.')
      return
    }

    const created = await fetch('/api/admin/invitations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, projectId, role, contractsConfirmed }),
    })
    const createdBody = (await created.json().catch(() => null)) as { token?: string; error?: string } | null

    if (!created.ok || !createdBody?.token) {
      setLoading(false)
      setError(createdBody?.error ?? 'Einladung konnte nicht angelegt werden.')
      return
    }

    const delivery = await sendInviteEmail(createdBody.token)
    setLoading(false)
    setNotice(inviteDeliveryHint(delivery))
    setEmail('')
    setContractsConfirmed(false)
    loadInvitations()
  }

  async function handleCopy(id: string, token: string) {
    const link = `${window.location.origin}/einladung/${token}`
    await navigator.clipboard.writeText(link)
    setCopiedId(id)
    setTimeout(() => setCopiedId((current) => (current === id ? null : current)), 2000)
  }

  return (
    <div className="mx-auto max-w-lg p-8">
      <Link href="/dashboard" className="text-sm text-white/60 underline">
        ← Zurück zum Dashboard
      </Link>
      <h1 className="mb-1 mt-4 text-2xl font-light">Kunde / Person einladen</h1>
      <p className="mb-6 text-sm text-white/60">
        Lädt eine neue Person zu einem bestehenden Kundenprojekt ein und sendet die AWG-Einladungs-E-Mail.
        Ein neues Team-Mitglied lädst du unter Mehr → Team ein. Für einen komplett neuen Kunden zuerst
        „+ Kunde“ anlegen.
      </p>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium">Projekt</label>
          <select
            required
            value={projectId}
            onChange={(e) => setProjectId(e.target.value)}
            className="mt-1 w-full rounded-full border-none bg-[var(--field)] px-5 py-3 text-white placeholder:text-white/40"
          >
            <option value="">Bitte wählen...</option>
            {projects.map((p) => {
              const companyName = Array.isArray(p.companies) ? p.companies[0]?.name : p.companies?.name
              return (
                <option key={p.id} value={p.id}>
                  {companyName} — {SERVICE_LABELS[p.service_type] ?? p.service_type}
                </option>
              )
            })}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium">Rolle</label>
          <select
            value={role}
            onChange={(e) => setRole(e.target.value)}
            className="mt-1 w-full rounded-full border-none bg-[var(--field)] px-5 py-3 text-white placeholder:text-white/40"
          >
            {ROLES.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium">E-Mail</label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1 w-full rounded-full border-none bg-[var(--field)] px-5 py-3 text-white placeholder:text-white/40"
          />
        </div>

        <label className="flex items-start gap-3 text-sm text-white">
          <input
            type="checkbox"
            required
            checked={contractsConfirmed}
            onChange={(e) => setContractsConfirmed(e.target.checked)}
            className="mt-1"
          />
          <span>Ich bestätige, dass Vertrag und AVV unterschrieben sind.</span>
        </label>

        {error && <p className="text-sm text-red-400">{error}</p>}
        {notice && <p className="text-sm text-green-300">{notice}</p>}

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-full bg-[var(--cta)] px-4 py-3 font-medium text-[var(--cta-text)] transition active:scale-95 disabled:opacity-50 disabled:active:scale-100"
        >
          {loading ? 'Wird gesendet...' : 'Einladung senden'}
        </button>
      </form>

      <h2 className="mb-3 mt-10 font-medium">Bisherige Einladungen</h2>
      {invitations.length === 0 ? (
        <p className="text-sm text-white/60">Noch keine Einladungen erstellt.</p>
      ) : (
        <ul className="space-y-2">
          {invitations.map((inv) => {
            const isExpired = inv.status === 'offen' && new Date(inv.expires_at) < new Date()
            const effectiveStatus = isExpired ? 'abgelaufen' : inv.status
            const isOpen = inv.status === 'offen' && !isExpired

            return (
              <li key={inv.id} className="rounded-2xl bg-[var(--card)] p-4 text-sm">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-medium">{inv.email}</p>
                    <p className="text-white/60">
                      {projectLabel(inv.projects)} · {ROLE_LABELS[inv.role] ?? inv.role}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${
                      effectiveStatus === 'offen'
                        ? 'border border-[var(--hairline)] bg-white/5 text-white'
                        : effectiveStatus === 'angenommen'
                          ? 'border border-[var(--hairline)] bg-white/10 text-white'
                          : 'border border-[var(--hairline)] text-[var(--muted)]'
                    }`}
                  >
                    {STATUS_LABELS[effectiveStatus] ?? effectiveStatus}
                  </span>
                </div>

                {isOpen && (
                  <div className="mt-3 flex items-center gap-2">
                    <button
                      onClick={() => handleCopy(inv.id, inv.token)}
                      className="rounded-full border border-white/30 px-3 py-1.5 text-sm font-medium transition active:scale-95 active:brightness-90"
                    >
                      {copiedId === inv.id ? 'Kopiert!' : 'Link kopieren'}
                    </button>
                    <p className="text-xs text-white/50">
                      Läuft ab am {new Date(inv.expires_at).toLocaleDateString('de-AT')}
                    </p>
                  </div>
                )}
                <DeleteItemButton table="invitations" id={inv.id} label={inv.email} onDeleted={loadInvitations} />
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
