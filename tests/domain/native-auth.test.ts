import { afterEach, describe, expect, it, vi } from 'vitest'

const browserOpen = vi.fn(async () => {})
vi.mock('@capacitor/browser', () => ({ Browser: { open: browserOpen, close: vi.fn(async () => {}) } }))

/** Cliente de Supabase simulado: solo lo que usa native-auth. */
function fakeSupabase(exchangeError: unknown = null) {
  return {
    auth: {
      exchangeCodeForSession: vi.fn(async () => ({ data: {}, error: exchangeError })),
      signInWithOAuth: vi.fn(async () => ({ data: { provider: 'google', url: 'https://accounts.google.test/o' }, error: null })),
    },
  }
}

afterEach(() => browserOpen.mockClear())

describe('handleAuthDeepLink', () => {
  it('URL ajena → ignored sin llamar a Supabase', async () => {
    const { handleAuthDeepLink } = await import('@/lib/native-auth')
    const sb = fakeSupabase()
    expect(await handleAuthDeepLink('https://otro.test/auth/callback?code=abc', sb as never)).toBe('ignored')
    expect(await handleAuthDeepLink('com.finanza.app://otra?code=abc', sb as never)).toBe('ignored')
    expect(sb.auth.exchangeCodeForSession).not.toHaveBeenCalled()
  })

  it('?code=abc → intercambia el código y devuelve ok', async () => {
    const { handleAuthDeepLink } = await import('@/lib/native-auth')
    const sb = fakeSupabase()
    expect(await handleAuthDeepLink('com.finanza.app://auth/callback?code=abc', sb as never)).toBe('ok')
    expect(sb.auth.exchangeCodeForSession).toHaveBeenCalledWith('abc')
  })

  it('?error=access_denied → error sin intercambiar', async () => {
    const { handleAuthDeepLink } = await import('@/lib/native-auth')
    const sb = fakeSupabase()
    expect(await handleAuthDeepLink('com.finanza.app://auth/callback?error=access_denied', sb as never)).toBe('error')
    expect(sb.auth.exchangeCodeForSession).not.toHaveBeenCalled()
  })

  it('error en el fragmento (#error_description=…) → error', async () => {
    const { handleAuthDeepLink } = await import('@/lib/native-auth')
    const sb = fakeSupabase()
    expect(await handleAuthDeepLink('com.finanza.app://auth/callback#error_description=Email+link+is+invalid', sb as never)).toBe('error')
  })

  it('sin code ni error → error', async () => {
    const { handleAuthDeepLink } = await import('@/lib/native-auth')
    expect(await handleAuthDeepLink('com.finanza.app://auth/callback', fakeSupabase() as never)).toBe('error')
  })

  it('el intercambio devuelve error → error', async () => {
    const { handleAuthDeepLink } = await import('@/lib/native-auth')
    const sb = fakeSupabase({ message: 'invalid flow state' })
    expect(await handleAuthDeepLink('com.finanza.app://auth/callback?code=abc', sb as never)).toBe('error')
  })

  it('el intercambio lanza (sin red) → error', async () => {
    const { handleAuthDeepLink } = await import('@/lib/native-auth')
    const sb = fakeSupabase()
    sb.auth.exchangeCodeForSession.mockRejectedValueOnce(new Error('Failed to fetch'))
    expect(await handleAuthDeepLink('com.finanza.app://auth/callback?code=abc', sb as never)).toBe('error')
  })
})

describe('startGoogleNative', () => {
  it('pide la URL de Google sin redirigir la vista web y la abre en el navegador del sistema', async () => {
    const { startGoogleNative } = await import('@/lib/native-auth')
    const sb = fakeSupabase()
    await startGoogleNative(sb as never)
    expect(sb.auth.signInWithOAuth).toHaveBeenCalledWith({
      provider: 'google',
      options: { redirectTo: 'com.finanza.app://auth/callback', skipBrowserRedirect: true },
    })
    expect(browserOpen).toHaveBeenCalledWith({ url: 'https://accounts.google.test/o' })
  })

  it('si Supabase falla, lanza el error y no abre el navegador', async () => {
    const { startGoogleNative } = await import('@/lib/native-auth')
    const sb = fakeSupabase()
    sb.auth.signInWithOAuth.mockResolvedValueOnce({ data: { provider: 'google', url: null }, error: { message: 'boom' } } as never)
    await expect(startGoogleNative(sb as never)).rejects.toMatchObject({ message: 'boom' })
    expect(browserOpen).not.toHaveBeenCalled()
  })
})
