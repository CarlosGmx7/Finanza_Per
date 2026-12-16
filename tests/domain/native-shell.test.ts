import { describe, expect, it, vi } from 'vitest'

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: vi.fn(), back: vi.fn() }), usePathname: () => '/inicio/' }))

function ctx(over: Partial<{ closed: boolean; canGoBack: boolean; pathname: string }> = {}) {
  return {
    closeTopSheet: vi.fn(() => over.closed ?? false),
    canGoBack: over.canGoBack ?? false,
    pathname: over.pathname ?? '/movimientos/',
    goBack: vi.fn(),
    exitApp: vi.fn(),
  }
}

describe('handleBack', () => {
  it('con un panel abierto lo cierra y no sale ni navega', async () => {
    const { handleBack } = await import('@/lib/native-shell')
    const c = ctx({ closed: true, canGoBack: true, pathname: '/inicio/' })
    handleBack(c)
    expect(c.closeTopSheet).toHaveBeenCalled()
    expect(c.exitApp).not.toHaveBeenCalled()
    expect(c.goBack).not.toHaveBeenCalled()
  })

  it('en /inicio/ sale de la app aunque haya historial', async () => {
    const { handleBack } = await import('@/lib/native-shell')
    const c = ctx({ pathname: '/inicio/', canGoBack: true })
    handleBack(c)
    expect(c.exitApp).toHaveBeenCalled()
    expect(c.goBack).not.toHaveBeenCalled()
  })

  it('en /movimientos/ con historial vuelve atrás', async () => {
    const { handleBack } = await import('@/lib/native-shell')
    const c = ctx({ pathname: '/movimientos/', canGoBack: true })
    handleBack(c)
    expect(c.goBack).toHaveBeenCalled()
    expect(c.exitApp).not.toHaveBeenCalled()
  })

  it('sin historial sale de la app', async () => {
    const { handleBack } = await import('@/lib/native-shell')
    const c = ctx({ pathname: '/movimientos/', canGoBack: false })
    handleBack(c)
    expect(c.exitApp).toHaveBeenCalled()
    expect(c.goBack).not.toHaveBeenCalled()
  })
})

describe('registerSheetClose / closeTopSheet', () => {
  it('con dos paneles abiertos cierra el último y después el primero', async () => {
    const { registerSheetClose, closeTopSheet } = await import('@/ui/components/Sheet')
    const first = vi.fn()
    const second = vi.fn()
    const offFirst = registerSheetClose(first)
    const offSecond = registerSheetClose(second)
    expect(closeTopSheet()).toBe(true)
    expect(second).toHaveBeenCalledTimes(1)
    expect(first).not.toHaveBeenCalled()
    offSecond()
    expect(closeTopSheet()).toBe(true)
    expect(first).toHaveBeenCalledTimes(1)
    offFirst()
    expect(closeTopSheet()).toBe(false)
  })

  it('al desmontar un panel de en medio se quita de la pila', async () => {
    const { registerSheetClose, closeTopSheet } = await import('@/ui/components/Sheet')
    const a = vi.fn()
    const b = vi.fn()
    const offA = registerSheetClose(a)
    const offB = registerSheetClose(b)
    offA()
    closeTopSheet()
    expect(b).toHaveBeenCalled()
    expect(a).not.toHaveBeenCalled()
    offB()
    expect(closeTopSheet()).toBe(false)
  })
})

describe('loadErrorKey (aviso sin conexión)', () => {
  it('sin internet muestra "Sin conexión"', async () => {
    const { loadErrorKey } = await import('@/lib/native')
    expect(loadErrorKey({ configError: false, offline: true })).toBe('offline')
  })
  it('con internet muestra el error de carga de siempre', async () => {
    const { loadErrorKey } = await import('@/lib/native')
    expect(loadErrorKey({ configError: false, offline: false })).toBe('loadError')
  })
  it('el error de configuración manda sobre el de red', async () => {
    const { loadErrorKey } = await import('@/lib/native')
    expect(loadErrorKey({ configError: true, offline: true })).toBe('configError')
  })
})

describe('isOffline', () => {
  it('lee navigator.onLine === false', async () => {
    const { isOffline } = await import('@/lib/native')
    vi.stubGlobal('navigator', { onLine: false })
    expect(isOffline()).toBe(true)
    vi.stubGlobal('navigator', { onLine: true })
    expect(isOffline()).toBe(false)
    vi.unstubAllGlobals()
  })
})
