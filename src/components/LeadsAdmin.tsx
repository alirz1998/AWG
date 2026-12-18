'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { PillarBars } from '@/components/MarketingReport'
import { convertLeadToCompany, deleteLead, updateLeadStatus } from '@/app/(app)/admin/leads/actions'
import { toLeadsCsv } from '@/lib/leads-csv'
import { analysisFromStoredAnswers, describeAnswers } from '@/lib/marketing-analysis'
import { parseWebsiteCheck } from '@/lib/website-check'
import { LEAD_STATUSES, LEAD_STATUS_LABELS, type LeadStatus, type MarketingLead } from '@/lib/marketing-leads'

const selectClass = 'rounded-full border-none bg-[var(--field)] px-4 py-2 text-sm text-white'

export default function LeadsAdmin({ leads }: { leads: MarketingLead[] }) {
  const router = useRouter()
  const [query, setQuery] = useState('')
  const [newsletter, setNewsletter] = useState<'alle' | 'ja' | 'nein'>('alle')
  const [status, setStatus] = useState<'alle' | LeadStatus>('alle')
  const [openId, setOpenId] = useState<string | null>(null)
  const [pendingId, setPendingId] = useState<string | null>(null)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [statusOverride, setStatusOverride] = useState<Record<string, LeadStatus>>({})
  const [convertedOverride, setConvertedOverride] = useState<Record<string, string>>({})

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return leads.filter((lead) => {
      const leadStatus = statusOverride[lead.id] ?? lead.status
      if (status !== 'alle' && leadStatus !== status) return false
      if (newsletter === 'ja' && !lead.newsletter_opt_in) return false
      if (newsletter === 'nein' && lead.newsletter_opt_in) return false
      if (!needle) return true
      const haystack = [lead.company_name, lead.email, lead.contact_name ?? ''].join(' ').toLowerCase()
      return haystack.includes(needle)
    })
  }, [leads, newsletter, query, status, statusOverride])

  const total = leads.length
  const optIns = leads.filter((lead) => lead.newsletter_opt_in).length
  const confirmed = leads.filter((lead) => lead.email_confirmed_at).length
  const average = total === 0 ? null : Math.round(leads.reduce((sum, lead) => sum + lead.score, 0) / total)

  function exportCsv() {
    const rows = filtered.map((lead) => ({
      ...lead,
      status: statusOverride[lead.id] ?? lead.status,
    }))
    const blob = new Blob([toLeadsCsv(rows)], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'marketinganalyse-leads.csv'
    link.click()
    URL.revokeObjectURL(url)
  }

  async function onStatus(id: string, next: string) {
    setError(null)
    setPendingId(id)
    const result = await updateLeadStatus(id, next)
    setPendingId(null)
    if (result.error || !isStatus(next)) {
      setError(result.error ?? 'Status konnte nicht gespeichert werden.')
      return
    }
    setStatusOverride((current) => ({ ...current, [id]: next }))
    router.refresh()
  }

  async function onDelete(id: string) {
    setError(null)
    setPendingId(id)
    const result = await deleteLead(id)
    setPendingId(null)
    setConfirmDeleteId(null)
    if (result.error) {
      setError(result.error)
      return
    }
    router.refresh()
  }

  async function onConvert(id: string) {
    setError(null)
    setPendingId(id)
    const result = await convertLeadToCompany(id)
    setPendingId(null)
    if (result.error || !result.companyId) {
      setError(result.error ?? 'Kunde konnte nicht angelegt werden.')
      return
    }
    setConvertedOverride((current) => ({ ...current, [id]: result.companyId as string }))
    setStatusOverride((current) => ({ ...current, [id]: 'kunde' }))
    router.refresh()
  }

  return (
    <div>
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Kpi label="Leads" value={String(total)} />
        <Kpi label="Newsletter" value={String(optIns)} />
        <Kpi label="Bestätigt" value={String(confirmed)} />
        <Kpi label="Ø von 30" value={average === null ? '—' : String(average)} />
      </div>

      <div className="mb-4 flex flex-col gap-2 sm:flex-row">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Firma, Name oder E-Mail"
          className="w-full rounded-full border-none bg-[var(--field)] px-5 py-2.5 text-sm text-white placeholder:text-white/40"
        />
        <select value={newsletter} onChange={(e) => setNewsletter(e.target.value as 'alle' | 'ja' | 'nein')} className={selectClass}>
          <option value="alle">Newsletter: alle</option>
          <option value="ja">Mit Opt-in</option>
          <option value="nein">Ohne Opt-in</option>
        </select>
        <select value={status} onChange={(e) => setStatus(e.target.value as 'alle' | LeadStatus)} className={selectClass}>
          <option value="alle">Status: alle</option>
          {LEAD_STATUSES.map((item) => (
            <option key={item} value={item}>
              {LEAD_STATUS_LABELS[item]}
            </option>
          ))}
        </select>
      </div>

      <div className="mb-4 flex items-center justify-between gap-3">
        <p className="text-xs text-white/50">{filtered.length} angezeigt</p>
        <button
          type="button"
          onClick={exportCsv}
          disabled={filtered.length === 0}
          className="rounded-full bg-[var(--field)] px-4 py-2 text-sm font-medium text-white transition active:scale-95 disabled:opacity-40"
        >
          CSV exportieren
        </button>
      </div>

      {error && <p className="mb-4 text-sm text-red-300">{error}</p>}

      {filtered.length === 0 ? (
        <p className="text-sm text-white/60">
          {leads.length === 0 ? 'Noch keine Anfragen über die Marketinganalyse.' : 'Keine Leads für diese Ansicht.'}
        </p>
      ) : (
        <ul className="space-y-2">
          {filtered.map((lead) => {
            const leadStatus = statusOverride[lead.id] ?? lead.status
            const companyId = convertedOverride[lead.id] ?? lead.converted_company_id
            const open = openId === lead.id
            const analysis = open ? analysisFromStoredAnswers(lead.answers) : null
            const described = open ? describeAnswers(lead.answers) : null
            return (
              <li key={lead.id} className="rounded-2xl bg-[var(--card)] p-4 text-sm">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-medium">{lead.company_name}</p>
                    <p className="text-white/70">{lead.email}</p>
                    <p className="text-white/50">
                      Score {lead.score}/30 · {lead.category_label}
                    </p>
                    <p className="text-white/50">
                      {formatDate(lead.created_at)} · {lead.newsletter_opt_in ? 'Newsletter: ja' : 'Newsletter: nein'} ·{' '}
                      {lead.email_confirmed_at ? 'Bestätigt' : 'Unbestätigt'}
                    </p>
                  </div>
                  <select
                    value={leadStatus}
                    disabled={pendingId === lead.id}
                    onChange={(e) => onStatus(lead.id, e.target.value)}
                    aria-label={`Status von ${lead.company_name}`}
                    className={selectClass}
                  >
                    {LEAD_STATUSES.map((item) => (
                      <option key={item} value={item}>
                        {LEAD_STATUS_LABELS[item]}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setOpenId(open ? null : lead.id)}
                    className="rounded-full border border-white/25 px-3 py-1.5 text-sm transition active:scale-95"
                  >
                    {open ? 'Details schließen' : 'Details'}
                  </button>
                  {companyId ? (
                    <Link
                      href={`/admin/kunden/${companyId}`}
                      className="rounded-full bg-[var(--field)] px-3 py-1.5 text-sm font-medium transition active:scale-95"
                    >
                      Kunde öffnen
                    </Link>
                  ) : (
                    <button
                      type="button"
                      disabled={pendingId === lead.id}
                      onClick={() => onConvert(lead.id)}
                      className="rounded-full bg-[var(--field)] px-3 py-1.5 text-sm font-medium transition active:scale-95 disabled:opacity-50"
                    >
                      Als AWG-Kunde anlegen
                    </button>
                  )}
                </div>

                {open && (
                  <div className="mt-4 space-y-4 border-t border-white/10 pt-4">
                    <p>
                      <span className="text-white/50">Ansprechperson: </span>
                      {lead.contact_name || '—'}
                    </p>
                    <p>
                      <span className="text-white/50">Website: </span>
                      {safeHref(lead.website) ? (
                        <a href={safeHref(lead.website)!} target="_blank" rel="noopener noreferrer" className="underline">
                          {lead.website}
                        </a>
                      ) : (
                        '—'
                      )}
                    </p>
                    <p>
                      <span className="text-white/50">Newsletter bestätigt: </span>
                      {lead.newsletter_confirmed_at ? formatDate(lead.newsletter_confirmed_at) : 'nein'}
                    </p>
                    {analysis ? (
                      <>
                        <p className="text-white/70">
                          Größter blinder Fleck: {analysis.blindSpot.label} ({analysis.blindSpot.score}/6)
                        </p>
                        <PillarBars pillars={analysis.pillars} />
                      </>
                    ) : (
                      <p className="text-white/60">Die gespeicherten Antworten konnten nicht gelesen werden.</p>
                    )}
                    <WebsiteCheckSummary value={lead.website_check} />
                    {described && (
                      <ul className="space-y-2">
                        {described.map((item) => (
                          <li key={item.question}>
                            <p className="text-white/50">{item.question}</p>
                            <p>{item.answer}</p>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}

                {confirmDeleteId === lead.id ? (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <span className="text-red-200">„{lead.company_name}“ wirklich löschen?</span>
                    <button
                      type="button"
                      disabled={pendingId === lead.id}
                      onClick={() => onDelete(lead.id)}
                      className="rounded-full bg-red-500/80 px-3 py-1.5 font-medium text-white transition active:scale-95 disabled:opacity-50"
                    >
                      Ja, löschen
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="rounded-full border border-white/30 px-3 py-1.5 transition active:scale-95"
                    >
                      Abbrechen
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(lead.id)}
                    className="mt-3 rounded-full border border-red-400/40 px-3 py-1.5 text-sm text-red-300 transition hover:bg-red-500/10 active:scale-95"
                  >
                    Löschen
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

function Kpi({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-[var(--card)] px-4 py-3">
      <p className="text-2xl font-light tabular-nums">{value}</p>
      <p className="text-xs text-white/60">{label}</p>
    </div>
  )
}

function isStatus(value: string): value is LeadStatus {
  return (LEAD_STATUSES as readonly string[]).includes(value)
}

function formatDate(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('de-AT', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'Europe/Vienna',
  }).format(date)
}

function WebsiteCheckSummary({ value }: { value: unknown }) {
  const check = parseWebsiteCheck(value)
  if (!check) return null
  const marks = Object.values(check.checks)
  const green = marks.filter((mark) => mark === 'gruen').length
  const state = !check.reachable ? 'nicht erreichbar' : `${green} von ${marks.length} Punkten grün`
  return (
    <p>
      <span className="text-white/50">Technischer Vertrauens-Check: </span>
      {state}
      {check.statusCode != null ? ` · HTTP ${check.statusCode}` : ''}
      {check.responseTimeMs != null ? ` · ${check.responseTimeMs} ms` : ''}
      {check.https ? ' · HTTPS' : ' · kein HTTPS'}
      {check.viewport ? '' : ' · Viewport fehlt'}
      {check.cta ? '' : ' · kein Kontakt-Einstieg'}
    </p>
  )
}

function safeHref(value: string | null): string | null {
  if (!value) return null
  try {
    const url = new URL(value)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
    return url.toString()
  } catch {
    return null
  }
}
