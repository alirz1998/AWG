import { NextResponse, type NextRequest } from 'next/server'
import { refreshAuthSession } from '@/lib/supabase/proxy'

const PUBLIC_LEGAL_PATHS = new Set(['/impressum', '/datenschutz'])

export async function proxy(request: NextRequest) {
  // Impressum und Datenschutz bleiben ohne Login erreichbar.
  // Die Proxy erneuert höchstens die Session und leitet diese Pfade nicht auf /login um.
  if (PUBLIC_LEGAL_PATHS.has(request.nextUrl.pathname)) {
    const requestHeaders = new Headers(request.headers)
    requestHeaders.set('x-pathname', request.nextUrl.pathname)
    return NextResponse.next({ request: { headers: requestHeaders } })
  }

  return refreshAuthSession(request)
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)',
  ],
}
