export default function ViewAsBanner({ label }: { label: string }) {
  return (
    <div className="sticky top-0 z-40 border-b border-black/10 bg-amber-300 text-black">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm font-semibold leading-snug sm:text-base">Kunden-Ansicht aktiv: {label}</p>
        <form action="/api/admin/view-as" method="POST" className="sm:shrink-0">
          <input type="hidden" name="action" value="stop" />
          <button
            type="submit"
            className="min-h-11 w-full rounded-full bg-black px-4 py-2.5 text-sm font-semibold text-white transition active:scale-95 sm:w-auto"
          >
            Zurück zum Admin-Portal
          </button>
        </form>
      </div>
    </div>
  )
}
