export default function ViewAsStartForm({
  target,
  companyId,
  label = 'Als Kunde ansehen',
  className = 'min-h-11 w-full rounded-full bg-[var(--field)] px-4 py-2.5 text-sm font-medium text-white transition active:scale-95 active:brightness-90 sm:w-auto',
}: {
  target: 'demo' | 'company'
  companyId?: string
  label?: string
  className?: string
}) {
  return (
    <form action="/api/admin/view-as" method="POST">
      <input type="hidden" name="action" value="start" />
      <input type="hidden" name="target" value={target} />
      {companyId ? <input type="hidden" name="companyId" value={companyId} /> : null}
      <button type="submit" className={className}>
        {label}
      </button>
    </form>
  )
}
