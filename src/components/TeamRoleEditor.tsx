'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { STAFF_INVITE_ROLES, type StaffRole } from '@/lib/permissions'
import { btnSecondary } from '@/lib/ui'

export default function TeamRoleEditor({
  userId,
  currentRole,
  disabled,
}: {
  userId: string
  currentRole: StaffRole
  disabled?: boolean
}) {
  const router = useRouter()
  const [role, setRole] = useState<StaffRole>(currentRole)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  async function handleSave() {
    setSaving(true)
    setError(null)
    setSaved(false)
    const response = await fetch('/api/admin/team/role', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, role }),
    })
    const payload = (await response.json().catch(() => null)) as { error?: string } | null
    setSaving(false)
    if (!response.ok) {
      setError(payload?.error ?? 'Rolle konnte nicht gespeichert werden.')
      return
    }
    setSaved(true)
    router.refresh()
  }

  return (
    <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
      <select
        value={role}
        disabled={disabled || saving}
        onChange={(event) => setRole(event.target.value as StaffRole)}
        className="min-h-11 flex-1 rounded-full border-none bg-[var(--field)] px-4 py-2 text-sm text-white"
      >
        {STAFF_INVITE_ROLES.map((item) => (
          <option key={item.value} value={item.value}>
            {item.label}
          </option>
        ))}
      </select>
      <button
        type="button"
        onClick={handleSave}
        disabled={disabled || saving || role === currentRole}
        className={btnSecondary}
      >
        {saving ? 'Speichert...' : 'Speichern'}
      </button>
      {saved ? <p className="text-xs text-green-300">Gespeichert.</p> : null}
      {error ? <p className="text-xs text-red-400">{error}</p> : null}
    </div>
  )
}
