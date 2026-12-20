'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { inviteDeliveryHint, sendInviteEmail } from '@/lib/invite-client'
import { STAFF_INVITE_ROLES } from '@/lib/permissions'
import { btnPrimary } from '@/lib/ui'

export default function TeamInviteForm() {
  const supabase = createClient()

  const [email, setEmail] = useState('')
  const [role, setRole] = useState(STAFF_INVITE_ROLES[0].value)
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
    setEmail('')
  }

  return (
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
          onChange={(e) => setRole(e.target.value as typeof role)}
          className="mt-1 w-full rounded-full border-none bg-[var(--field)] px-5 py-3 text-white placeholder:text-white/40"
        >
          {STAFF_INVITE_ROLES.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          ))}
        </select>
      </div>

      {error && <p className="text-sm text-red-400">{error}</p>}

      <button type="submit" disabled={loading} className={`${btnPrimary} w-full`}>
        {loading ? 'Wird gesendet...' : 'Team-Mitglied einladen'}
      </button>

      {notice && <p className="text-sm text-green-300">{notice}</p>}
      {inviteLink && (
        <div className="rounded-2xl border border-green-400/30 bg-green-500/10 p-4">
          <p className="text-sm font-medium text-green-300">Einladungslink:</p>
          <p className="mt-1 break-all text-sm text-green-400">{inviteLink}</p>
        </div>
      )}
    </form>
  )
}
