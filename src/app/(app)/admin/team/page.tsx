import Link from 'next/link'
import EmptyState from '@/components/EmptyState'
import QuickAction from '@/components/QuickAction'
import TeamInviteForm from '@/components/TeamInviteForm'
import TeamRoleEditor from '@/components/TeamRoleEditor'
import { ROLE_LABELS } from '@/lib/labels'
import { requireCapability } from '@/lib/permissions-server'
import { loadTeamDirectory } from '@/lib/team-server'

export default async function AdminTeamPage() {
  const access = await requireCapability('team.manage')
  const { members, invites } = await loadTeamDirectory()

  return (
    <div className="mx-auto max-w-lg px-4 py-6 sm:px-8 sm:py-8">
      <Link href="/dashboard" className="text-sm text-white/60 underline">
        ← Zurück zum Dashboard
      </Link>
      <div className="mb-6 mt-4 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-light" data-tour="team">Team</h1>
          <p className="mt-2 text-sm text-white/60">
            AWG-Mitarbeiter und offene Team-Einladungen. Kunden lädst du unter Kunden → Person einladen ein.
          </p>
        </div>
        <QuickAction href="#team-einladen" label="+ Team-Mitglied" />
      </div>

      <section className="mb-10">
        <h2 className="mb-3 font-medium">Aktuelles Team</h2>
        {members.length === 0 ? (
          <EmptyState
            title="Noch niemand im Team."
            body="Lade das erste AWG-Mitglied über das Formular unten ein."
            actionHref="#team-einladen"
            actionLabel="Jetzt einladen"
          />
        ) : (
          <ul className="space-y-2">
            {members.map((member) => (
              <li key={member.userId} className="rounded-2xl border border-[var(--hairline)] bg-[var(--card)] p-4 text-sm">
                <p className="font-medium text-white">{member.name || member.email || 'AWG-Mitglied'}</p>
                <p className="text-[var(--muted)]">
                  {member.email ?? 'E-Mail derzeit nicht verfügbar'} · {ROLE_LABELS[member.role] ?? member.role}
                </p>
                <TeamRoleEditor
                  userId={member.userId}
                  currentRole={member.role}
                  disabled={member.userId === access.userId}
                />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mb-10">
        <h2 className="mb-3 font-medium">Offene Team-Einladungen</h2>
        {invites.length === 0 ? (
          <p className="text-sm text-[var(--muted)]">Keine offenen Team-Einladungen.</p>
        ) : (
          <ul className="space-y-2">
            {invites.map((invite) => {
              const expired = new Date(invite.expires_at) < new Date()
              return (
                <li key={invite.id} className="rounded-2xl bg-[var(--card)] p-4 text-sm">
                  <p className="font-medium">{invite.email}</p>
                  <p className="text-white/60">
                    {ROLE_LABELS[invite.role] ?? invite.role} · {expired ? 'Abgelaufen' : 'Offen'}
                  </p>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <section>
        <h2 className="mb-3 font-medium">Neues Team-Mitglied einladen</h2>
        <TeamInviteForm />
      </section>
    </div>
  )
}
