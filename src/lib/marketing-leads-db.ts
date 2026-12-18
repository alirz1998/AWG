import { randomBytes } from 'crypto'
import { createServiceClient } from '@/lib/supabase/service'
import { analysisFromStoredAnswers, buildAnalysis, type MarketingAnalysis, type ValidatedSubmission } from '@/lib/marketing-analysis'
import { parseWebsiteCheck, type WebsiteCheck } from '@/lib/website-check'

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{20,200}$/

function newToken(): string {
  return randomBytes(32).toString('base64url')
}

export function isPublicToken(value: string): boolean {
  return TOKEN_PATTERN.test(value)
}

export async function insertMarketingLead(
  data: ValidatedSubmission,
  websiteCheck: WebsiteCheck | null
): Promise<{ reportToken: string; confirmationToken: string }> {
  const analysis = buildAnalysis(data.answers)
  const supabase = createServiceClient()
  const reportToken = newToken()
  const confirmationToken = newToken()

  const { error } = await supabase.from('marketing_leads').insert({
    company_name: data.companyName,
    contact_name: data.contactName,
    email: data.email,
    website: data.website,
    website_check: websiteCheck,
    newsletter_opt_in: data.newsletterOptIn,
    answers: data.answers,
    score: analysis.score,
    category_label: analysis.categoryLabel,
    confirmation_token: confirmationToken,
    report_token: reportToken,
  })

  if (error) {
    throw new Error('Lead konnte nicht gespeichert werden.')
  }

  return { reportToken, confirmationToken }
}

export type ConfirmedLead = {
  reportToken: string
  companyName: string
  newsletterOptIn: boolean
  alreadyConfirmed: boolean
}

export async function confirmMarketingLead(token: string): Promise<ConfirmedLead | null> {
  if (!isPublicToken(token)) return null
  const supabase = createServiceClient()
  const { data, error } = await supabase
    .from('marketing_leads')
    .select('id, company_name, newsletter_opt_in, email_confirmed_at, newsletter_confirmed_at, report_token')
    .eq('confirmation_token', token)
    .maybeSingle()

  if (error || !data) return null

  const alreadyConfirmed = Boolean(data.email_confirmed_at)
  if (!alreadyConfirmed || (data.newsletter_opt_in && !data.newsletter_confirmed_at)) {
    const now = new Date().toISOString()
    const patch: { email_confirmed_at?: string; newsletter_confirmed_at?: string } = {}
    if (!data.email_confirmed_at) patch.email_confirmed_at = now
    if (data.newsletter_opt_in && !data.newsletter_confirmed_at) patch.newsletter_confirmed_at = now
    if (Object.keys(patch).length > 0) {
      const { error: updateError } = await supabase.from('marketing_leads').update(patch).eq('id', data.id)
      if (updateError) throw new Error('Bestätigung konnte nicht gespeichert werden.')
    }
  }

  return {
    reportToken: data.report_token,
    companyName: data.company_name,
    newsletterOptIn: data.newsletter_opt_in,
    alreadyConfirmed,
  }
}

export async function getPublicReport(
  token: string
): Promise<{ companyName: string; analysis: MarketingAnalysis; websiteCheck: WebsiteCheck | null } | null> {
  if (!isPublicToken(token)) return null
  const supabase = createServiceClient()
  const { data, error } = await supabase
    .from('marketing_leads')
    .select('company_name, answers, website_check')
    .eq('report_token', token)
    .maybeSingle()

  if (error || !data) return null
  const analysis = analysisFromStoredAnswers(data.answers)
  if (!analysis) return null
  return { companyName: data.company_name, analysis, websiteCheck: parseWebsiteCheck(data.website_check) }
}
