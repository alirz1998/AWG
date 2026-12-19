'use client'

import { useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { inviteDeliveryHint, sendInviteEmail } from '@/lib/invite-client'
import { btnPrimary } from '@/lib/ui'

const STAFF_ROLES = [
  { value: 'awg_team', label: 'AWG Team' },
  { value: 'awg_admin', label: 'AWG Admin' },
  { value: 'buchhaltung', label: 'Buchhaltung' },
]

export default function AdminTeamPage() {
  const supabase = createClient()

  const [email, setEmail] = useState('')
  const [role, setRole] = useState(STAFF_ROLES[0].value)

  const [inviteLink, setInviteLink] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError(null)
    setInviteLink(null)
    setNotice(null)

    // Team-Einladungen gehören zu keiner Firma/keinem Projekt.
    const { data: invite, error: inviteError } = await supabase
      .from('invitations')
      .insert({ email, role })
      .select('token')
      .single()

    if (inviteError || !invite) {
      setLoading(false)
      setError('Einladung konnte nicht angelegt werden.')
      return
    }

    const delivery = await sendInviteEmail(invite.token)
    setLoading(false)
    setInviteLink(`${window.location.origin}/einladung/${invite.token}`)
    setNotice(inviteDeliveryHint(delivery))
  }

  return (
    <div className="mx-auto max-w-lg p-8">
      <Link href="/dashboard" className="text-sm text-white/60 underline">
        ← Zurück zum Dashboard
      </Link>
      <div className="mb-6 mt-4 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-light">Team</h1>
          <p className="mt-2 text-sm text-white/60">
            Lade ein neues AWG-Team-Mitglied ein. Kunden und Ansprechpersonen lädst du unter Kunden → Person einladen ein.
          </p>
        </div>
        <a href="#team-einladen" className={btnPrimary}>
          + Team-Mitglied einladen
        </a>
      </div>

      <form id="team-einladen" onSubmit={handleSubmit} className="space-y-4">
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

        <div>
          <label className="block text-sm font-medium">Rolle</label>
          <select
            value={role}
            onChange={(e) => setRole(e.target.value)}
            className="mt-1 w-full rounded-full border-none bg-[var(--field)] px-5 py-3 text-white placeholder:text-white/40"
          >
            {STAFF_ROLES.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </select>
        </div>

        {error && <p className="text-sm text-red-400">{error}</p>}

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-full bg-[var(--cta)] px-4 py-3 font-medium text-[var(--cta-text)] transition active:scale-95 disabled:opacity-50 disabled:active:scale-100"
        >
          {loading ? 'Wird gesendet...' : 'Team-Mitglied einladen'}
        </button>
      </form>

      {notice && <p className="mt-4 text-sm text-green-300">{notice}</p>}
      {inviteLink && (
        <div className="mt-6 rounded-2xl border border-green-400/30 bg-green-500/10 p-4">
          <p className="text-sm font-medium text-green-300">Einladungslink:</p>
          <p className="mt-1 break-all text-sm text-green-400">{inviteLink}</p>
        </div>
      )}
    </div>
  )
}
