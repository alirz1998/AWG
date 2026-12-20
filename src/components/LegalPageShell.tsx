import Link from 'next/link'
import AwgLogo from '@/components/AwgLogo'
import Footer from '@/components/Footer'
import { getAuthUser } from '@/lib/auth-session'

export default async function LegalPageShell({
  title,
  children,
}: {
  title: string
  children: React.ReactNode
}) {
  const user = await getAuthUser()
  const backHref = user ? '/dashboard' : '/login'
  const backLabel = user ? '← Zur Übersicht' : '← Zurück zum Login'

  return (
    <div id="top" className="flex min-h-screen flex-col bg-[var(--background)]">
      <header className="mx-auto flex w-full max-w-3xl items-center justify-between px-4 pt-8 sm:px-8">
        <Link href={backHref} className="inline-flex items-center">
          <AwgLogo className="h-10 w-auto" />
        </Link>
        <Link href={backHref} className="text-sm text-[var(--muted)] hover:text-white">
          {backLabel}
        </Link>
      </header>
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-8">
        <article className="rounded-3xl border border-[var(--hairline)] bg-[var(--card)] p-6 sm:p-8">
          <h1 className="text-2xl font-light text-white sm:text-3xl">{title}</h1>
          <div className="mt-6 space-y-6 text-sm leading-relaxed text-[var(--muted)]">{children}</div>
        </article>
      </main>
      <Footer />
    </div>
  )
}
