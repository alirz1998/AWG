export function isMissingRelationError(
  error: { message?: string; code?: string } | null | undefined,
  relation: string,
): boolean {
  if (!error) return false
  const message = (error.message ?? '').toLowerCase()
  const code = (error.code ?? '').toLowerCase()
  const name = relation.toLowerCase()
  return (
    code === '42p01' ||
    code === 'pgrst205' ||
    (message.includes(name) &&
      (message.includes('does not exist') || message.includes('schema cache') || message.includes('could not find')))
  )
}
