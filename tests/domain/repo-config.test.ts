import { afterEach, describe, expect, it, vi } from 'vitest'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.resetModules()
})

describe('getRepo', () => {
  it('en producción sin Supabase y sin modo demo falla con error de configuración (no usa localStorage)', async () => {
    vi.stubEnv('NODE_ENV', 'production')
    vi.stubEnv('NEXT_PUBLIC_DEMO', '')
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', '')
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', '')
    const { getRepo, REPO_CONFIG_ERROR, isRepoConfigError } = await import('@/data/repo')
    expect(() => getRepo()).toThrow(REPO_CONFIG_ERROR)
    let err: unknown
    try { getRepo() } catch (e) { err = e }
    expect(isRepoConfigError(err)).toBe(true)
    expect(isRepoConfigError(new Error('otro'))).toBe(false)
  })
  it('en producción con modo demo usa LocalRepo', async () => {
    vi.stubEnv('NODE_ENV', 'production')
    vi.stubEnv('NEXT_PUBLIC_DEMO', '1')
    vi.stubGlobal('window', { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } })
    const { getRepo } = await import('@/data/repo')
    const { LocalRepo } = await import('@/data/local-repo')
    expect(getRepo()).toBeInstanceOf(LocalRepo)
    vi.unstubAllGlobals()
  })
})
