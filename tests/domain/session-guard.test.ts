import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'

const replace = vi.fn()
let client: unknown = null

vi.mock('next/navigation', () => ({ useRouter: () => ({ replace }) }))
vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => `t:${key}` }))
vi.mock('@/lib/supabase/client', () => ({ createClient: () => client }))

type AuthCallback = (event: string, session: unknown) => void

/** Cliente de Supabase simulado: getSession devuelve `session`; guarda el oyente de onAuthStateChange. */
function fakeSupabase(session: unknown) {
  const listeners: AuthCallback[] = []
  const unsubscribe = vi.fn()
  return {
    listeners,
    unsubscribe,
    auth: {
      getSession: vi.fn(async () => ({ data: { session }, error: null })),
      onAuthStateChange: vi.fn((cb: AuthCallback) => {
        listeners.push(cb)
        return { data: { subscription: { unsubscribe } } }
      }),
    },
  }
}

const flush = () => new Promise((r) => setTimeout(r, 0))

afterEach(() => {
  replace.mockReset()
  client = null
})

describe('watchSession', () => {
  it('sin sesión manda a /login/', async () => {
    const { watchSession } = await import('@/ui/session-guard')
    const ready = vi.fn()
    const sb = fakeSupabase(null)
    watchSession(sb as never, { replace, ready })
    await flush()
    expect(replace).toHaveBeenCalledWith('/login/')
    expect(ready).not.toHaveBeenCalled()
  })

  it('con sesión deja pasar (muestra los hijos)', async () => {
    const { watchSession } = await import('@/ui/session-guard')
    const ready = vi.fn()
    const sb = fakeSupabase({ user: { id: 'u1' } })
    watchSession(sb as never, { replace, ready })
    await flush()
    expect(ready).toHaveBeenCalled()
    expect(replace).not.toHaveBeenCalled()
  })

  it('al cerrar sesión (SIGNED_OUT) manda a /login/ y al limpiar se desuscribe', async () => {
    const { watchSession } = await import('@/ui/session-guard')
    const sb = fakeSupabase({ user: { id: 'u1' } })
    const stop = watchSession(sb as never, { replace, ready: vi.fn() })
    await flush()
    sb.listeners.forEach((cb) => cb('SIGNED_OUT', null))
    expect(replace).toHaveBeenCalledWith('/login/')
    stop()
    expect(sb.unsubscribe).toHaveBeenCalled()
  })

  it('tras limpiar no redirige aunque la respuesta llegue tarde', async () => {
    const { watchSession } = await import('@/ui/session-guard')
    const sb = fakeSupabase(null)
    const stop = watchSession(sb as never, { replace, ready: vi.fn() })
    stop()
    await flush()
    expect(replace).not.toHaveBeenCalled()
  })
})

describe('watchSession sin internet', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('si getSession falla sin conexión avisa offline en vez de mandar a /login/', async () => {
    const { watchSession } = await import('@/ui/session-guard')
    vi.stubGlobal('navigator', { onLine: false })
    const sb = fakeSupabase(null)
    sb.auth.getSession.mockRejectedValueOnce(new Error('Failed to fetch'))
    const offline = vi.fn()
    watchSession(sb as never, { replace, ready: vi.fn(), offline })
    await flush()
    expect(offline).toHaveBeenCalled()
    expect(replace).not.toHaveBeenCalled()
  })

  it('sin sesión y sin conexión (no pudo renovar el token) avisa offline', async () => {
    const { watchSession } = await import('@/ui/session-guard')
    vi.stubGlobal('navigator', { onLine: false })
    const offline = vi.fn()
    watchSession(fakeSupabase(null) as never, { replace, ready: vi.fn(), offline })
    await flush()
    expect(offline).toHaveBeenCalled()
    expect(replace).not.toHaveBeenCalled()
  })

  it('con copia guardada entra aunque el dispositivo diga que hay internet y la red falle', async () => {
    const { watchSession } = await import('@/ui/session-guard')
    vi.stubGlobal('navigator', { onLine: true })
    const sb = fakeSupabase(null)
    sb.auth.getSession.mockResolvedValueOnce({ data: { session: null }, error: new TypeError('Failed to fetch') } as never)
    const ready = vi.fn()
    watchSession(sb as never, { replace, ready, offline: vi.fn(), hasOfflineCopy: () => true })
    await flush()
    expect(ready).toHaveBeenCalled()
    expect(replace).not.toHaveBeenCalled()
  })

  it('si getSession falla con conexión sigue mandando a /login/', async () => {
    const { watchSession } = await import('@/ui/session-guard')
    vi.stubGlobal('navigator', { onLine: true })
    const sb = fakeSupabase(null)
    sb.auth.getSession.mockRejectedValueOnce(new Error('boom'))
    const offline = vi.fn()
    watchSession(sb as never, { replace, ready: vi.fn(), offline })
    await flush()
    expect(replace).toHaveBeenCalledWith('/login/')
    expect(offline).not.toHaveBeenCalled()
  })
})

describe('<SessionGuard>', () => {
  it('en modo demo (sin cliente de Supabase) muestra los hijos de inmediato', async () => {
    client = null
    const { SessionGuard } = await import('@/ui/session-guard')
    const html = renderToString(createElement(SessionGuard, null, createElement('p', null, 'hijos')))
    expect(html).toContain('hijos')
    expect(replace).not.toHaveBeenCalled()
  })

  it('con cliente de Supabase muestra "Cargando…" mientras revisa la sesión', async () => {
    client = fakeSupabase({ user: { id: 'u1' } })
    const { SessionGuard } = await import('@/ui/session-guard')
    const html = renderToString(createElement(SessionGuard, null, createElement('p', null, 'hijos')))
    expect(html).not.toContain('hijos')
    expect(html).toContain('t:loading')
  })
})
