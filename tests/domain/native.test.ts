import { afterEach, describe, expect, it, vi } from 'vitest'
import { NATIVE_AUTH_REDIRECT, authRedirectUrl, isNative } from '@/lib/native'

// El entorno de pruebas es Node: `window` se simula con lo mínimo que lee el módulo.
function stubWindow(capacitor?: unknown) {
  vi.stubGlobal('window', { Capacitor: capacitor, location: { origin: 'https://finanzapers.vercel.app' } })
}

afterEach(() => vi.unstubAllGlobals())

describe('isNative', () => {
  it('es false sin window (prerender)', () => expect(isNative()).toBe(false))
  it('es false sin Capacitor', () => {
    stubWindow()
    expect(isNative()).toBe(false)
  })
  it('es false si Capacitor dice que es web', () => {
    stubWindow({ isNativePlatform: () => false })
    expect(isNative()).toBe(false)
  })
  it('es false si Capacitor no trae isNativePlatform', () => {
    stubWindow({})
    expect(isNative()).toBe(false)
  })
  it('es true si Capacitor dice que es nativo', () => {
    stubWindow({ isNativePlatform: () => true })
    expect(isNative()).toBe(true)
  })
})

describe('authRedirectUrl', () => {
  it('exporta el enlace profundo', () => expect(NATIVE_AUTH_REDIRECT).toBe('com.finanza.app://auth/callback'))
  it('en web usa el origen sin barra final (coincide con la lista permitida de Supabase)', () => {
    stubWindow()
    expect(authRedirectUrl()).toBe('https://finanzapers.vercel.app/auth/callback')
  })
  it('en web nunca termina en barra', () => {
    stubWindow()
    expect(authRedirectUrl().endsWith('/')).toBe(false)
  })
  it('en nativo usa el enlace profundo', () => {
    stubWindow({ isNativePlatform: () => true })
    expect(authRedirectUrl()).toBe('com.finanza.app://auth/callback')
  })
})
