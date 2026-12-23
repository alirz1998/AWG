export const CONTRACT_CONFIRMATION_LABEL =
  'Ich bestätige, dass Vertrag und AVV unterschrieben sind.'

export const CONTRACT_CONFIRMATION_ERROR =
  'Bitte bestätigen, dass Vertrag und AVV unterschrieben sind.'

export function customerInviteRequiresContracts(projectId: string | null | undefined): boolean {
  return Boolean(projectId)
}

export function validateCustomerInviteContracts(input: {
  projectId: string | null | undefined
  contractsConfirmed: unknown
  schemaReady: boolean
}): { ok: true } | { ok: false; error: string } {
  if (!customerInviteRequiresContracts(input.projectId)) return { ok: true }
  if (!input.schemaReady) return { ok: true }
  if (input.contractsConfirmed === true) return { ok: true }
  return { ok: false, error: CONTRACT_CONFIRMATION_ERROR }
}

export function isMissingInviteContractsColumn(error: { message?: string; code?: string } | null | undefined): boolean {
  if (!error) return false
  const message = (error.message ?? '').toLowerCase()
  return (
    message.includes('contracts_confirmed_at') ||
    message.includes('contracts_confirmed_by') ||
    (message.includes('column') && message.includes('does not exist'))
  )
}
