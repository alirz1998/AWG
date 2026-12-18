'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { isLeadStatus, isUuid, type LeadStatus } from '@/lib/marketing-leads'

async function staffClient() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return null

  const { data: roles } = await supabase
    .from('user_project_roles')
    .select('role')
    .in('role', ['awg_admin', 'awg_team'])

  if (!roles || roles.length === 0) return null
  return supabase
}

export async function updateLeadStatus(id: string, status: string): Promise<{ error: string | null }> {
  if (!isUuid(id) || !isLeadStatus(status)) return { error: 'Ungültige Angabe.' }
  const supabase = await staffClient()
  if (!supabase) return { error: 'Keine Berechtigung.' }

  const { data, error } = await supabase.from('marketing_leads').update({ status }).eq('id', id).select('id')
  if (error || !data || data.length === 0) return { error: 'Status konnte nicht gespeichert werden.' }
  revalidatePath('/admin/leads')
  return { error: null }
}

export async function deleteLead(id: string): Promise<{ error: string | null }> {
  if (!isUuid(id)) return { error: 'Ungültige Angabe.' }
  const supabase = await staffClient()
  if (!supabase) return { error: 'Keine Berechtigung.' }

  const { data, error } = await supabase.from('marketing_leads').delete().eq('id', id).select('id')
  if (error || !data || data.length === 0) return { error: 'Lead konnte nicht gelöscht werden.' }
  revalidatePath('/admin/leads')
  return { error: null }
}

export async function convertLeadToCompany(
  id: string
): Promise<{ error: string | null; companyId: string | null; already: boolean }> {
  if (!isUuid(id)) return { error: 'Ungültige Angabe.', companyId: null, already: false }
  const supabase = await staffClient()
  if (!supabase) return { error: 'Keine Berechtigung.', companyId: null, already: false }

  const { data: lead, error: leadError } = await supabase
    .from('marketing_leads')
    .select('id, company_name, converted_company_id')
    .eq('id', id)
    .maybeSingle()

  if (leadError || !lead) return { error: 'Lead wurde nicht gefunden.', companyId: null, already: false }
  if (lead.converted_company_id) {
    return { error: null, companyId: lead.converted_company_id, already: true }
  }

  const { data: companies, error: companiesError } = await supabase.from('companies').select('kundennummer')
  if (companiesError) return { error: 'Kundennummern konnten nicht gelesen werden.', companyId: null, already: false }

  const kundennummer = nextKundennummer((companies ?? []).map((row) => row.kundennummer as string | null))
  const { data: company, error: insertError } = await supabase
    .from('companies')
    .insert({ name: lead.company_name, kundennummer })
    .select('id')
    .single()

  if (insertError || !company) return { error: 'Kunde konnte nicht angelegt werden.', companyId: null, already: false }

  const { data: updated, error: updateError } = await supabase
    .from('marketing_leads')
    .update({ converted_company_id: company.id, status: 'kunde' satisfies LeadStatus })
    .eq('id', lead.id)
    .is('converted_company_id', null)
    .select('id')

  if (updateError || !updated || updated.length === 0) {
    await supabase.from('companies').delete().eq('id', company.id)
    const { data: current } = await supabase
      .from('marketing_leads')
      .select('converted_company_id')
      .eq('id', lead.id)
      .maybeSingle()
    if (current?.converted_company_id) {
      return { error: null, companyId: current.converted_company_id, already: true }
    }
    return { error: 'Die Verknüpfung zum Kunden konnte nicht gespeichert werden.', companyId: null, already: false }
  }

  revalidatePath('/admin/leads')
  revalidatePath('/admin/kunden')
  return { error: null, companyId: company.id, already: false }
}

function nextKundennummer(values: (string | null)[]): string {
  let max = 1000
  for (const value of values) {
    if (!value || !/^\d+$/.test(value)) continue
    const parsed = Number(value)
    if (Number.isSafeInteger(parsed) && parsed > max && parsed < 1_000_000) max = parsed
  }
  return String(max + 1)
}
