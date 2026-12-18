import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { userIsAwgStaff } from '@/lib/view-as-server'
import {
  parseViewAsCookie,
  serializeViewAsCookie,
  VIEW_AS_COOKIE,
  viewAsCookieOptions,
  type ViewAsTarget,
} from '@/lib/view-as'

const MAX_AGE_SECONDS = 60 * 60 * 12

type Payload = {
  action: string
  target: string
  companyId: string
  json: boolean
}

function secureFromRequest(request: Request): boolean {
  return new URL(request.url).protocol === 'https:'
}

async function readPayload(request: Request): Promise<Payload> {
  const contentType = request.headers.get('content-type') ?? ''
  if (contentType.includes('application/json')) {
    const body = (await request.json().catch(() => null)) as {
      action?: unknown
      target?: unknown
      companyId?: unknown
    } | null
    return {
      action: typeof body?.action === 'string' ? body.action : '',
      target: typeof body?.target === 'string' ? body.target : '',
      companyId: typeof body?.companyId === 'string' ? body.companyId : '',
      json: true,
    }
  }

  const form = await request.formData()
  const action = form.get('action')
  const target = form.get('target')
  const companyId = form.get('companyId')
  return {
    action: typeof action === 'string' ? action : '',
    target: typeof target === 'string' ? target : '',
    companyId: typeof companyId === 'string' ? companyId : '',
    json: false,
  }
}

function applyCookie(response: NextResponse, request: Request, cookie?: { value: string } | { clear: true }) {
  if (!cookie) return
  const secure = secureFromRequest(request)
  if ('clear' in cookie) {
    response.cookies.set(VIEW_AS_COOKIE, '', viewAsCookieOptions(secure, 0))
    return
  }
  response.cookies.set(VIEW_AS_COOKIE, cookie.value, viewAsCookieOptions(secure, MAX_AGE_SECONDS))
}

function finish(
  request: Request,
  json: boolean,
  status: number,
  message: string,
  redirectTo?: string,
  cookie?: { value: string } | { clear: true }
) {
  if (!redirectTo) {
    const response = json
      ? NextResponse.json({ error: message }, { status })
      : new NextResponse(message, { status, headers: { 'content-type': 'text/plain; charset=utf-8' } })
    response.headers.set('Cache-Control', 'no-store')
    return response
  }

  const response = json
    ? NextResponse.json({ ok: true, redirectTo }, { status: 200 })
    : NextResponse.redirect(new URL(redirectTo, request.url), 303)
  applyCookie(response, request, cookie)
  response.headers.set('Cache-Control', 'no-store')
  return response
}

export async function POST(request: Request) {
  const payload = await readPayload(request).catch(
    (): Payload => ({ action: '', target: '', companyId: '', json: true })
  )

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    return finish(request, payload.json, 401, 'Nicht angemeldet.')
  }

  if (!(await userIsAwgStaff(supabase, user.id))) {
    return finish(request, payload.json, 403, 'Nur AWG-Team darf die Kunden-Ansicht öffnen.')
  }

  if (payload.action === 'stop') {
    return finish(request, payload.json, 200, 'Kunden-Ansicht beendet.', '/admin', { clear: true })
  }

  if (payload.action !== 'start') {
    return finish(request, payload.json, 400, 'Unbekannte Aktion.')
  }

  let target: ViewAsTarget
  if (payload.target === 'demo') {
    target = { mode: 'demo' }
  } else if (payload.target === 'company') {
    const parsed = parseViewAsCookie(`company:${payload.companyId.trim()}`)
    if (!parsed || parsed.mode !== 'company') {
      return finish(request, payload.json, 400, 'Ungültige Firma.')
    }
    const { data: company } = await supabase.from('companies').select('id').eq('id', parsed.companyId).maybeSingle()
    if (!company) {
      return finish(request, payload.json, 404, 'Firma nicht gefunden.')
    }
    target = parsed
  } else {
    return finish(request, payload.json, 400, 'Unbekanntes Ziel.')
  }

  return finish(request, payload.json, 200, 'Kunden-Ansicht aktiv.', '/dashboard', {
    value: serializeViewAsCookie(target),
  })
}
