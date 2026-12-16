'use client'
import { useEffect } from 'react'
import { keyboardInset } from './keyboard-inset'
import { useRouter } from 'next/navigation'
import type { PluginListenerHandle } from '@capacitor/core'
import { closeTopSheet } from '@/ui/components/Sheet'
import { isNative } from './native'

export type BackContext = {
  closeTopSheet: () => boolean
  canGoBack: boolean
  pathname: string
  goBack: () => void
  exitApp: () => void
}

/** Botón Atrás de Android: cierra el panel abierto; en Inicio sale; si hay historial vuelve; si no, sale. */
export function handleBack(ctx: BackContext): void {
  if (ctx.closeTopSheet()) return
  if (ctx.pathname === '/inicio/') ctx.exitApp()
  else if (ctx.canGoBack) ctx.goBack()
  else ctx.exitApp()
}

/** Ruta con barra final (la exportación usa `trailingSlash`), para comparar con `/inicio/`. */
function withSlash(pathname: string): string {
  return pathname.endsWith('/') ? pathname : `${pathname}/`
}

/**
 * Color de la franja (`--band`) como `#rrggbb`. `--band` es un `color-mix(…)`: se resuelve pintándolo
 * en un elemento y luego en un lienzo de 1 px, que siempre entrega sRGB.
 */
function bandColorHex(): string | null {
  const probe = document.createElement('div')
  probe.style.cssText = 'position:absolute;width:0;height:0;background-color:var(--band)'
  document.body.appendChild(probe)
  const color = getComputedStyle(probe).backgroundColor
  probe.remove()
  const ctx = document.createElement('canvas').getContext('2d')
  if (!ctx || !color) return null
  ctx.fillStyle = color
  ctx.fillRect(0, 0, 1, 1)
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data
  return `#${[r, g, b].map((n) => n.toString(16).padStart(2, '0')).join('')}`
}

/**
 * Marca el enlace como procesado; `false` si ya lo estaba. Un código solo se canjea una vez, y el enlace
 * de arranque (`getLaunchUrl`) se repite si la vista web se recarga: se guarda en `sessionStorage`.
 */
function markHandled(url: string): boolean {
  const key = `finanza:deeplink:${url}`
  try {
    if (sessionStorage.getItem(key)) return false
    sessionStorage.setItem(key, '1')
  } catch {
    // Sin sessionStorage se procesa igual.
  }
  return true
}

/** Ajustes de la app Android (barra de estado, botón Atrás, enlace de inicio de sesión). En web no hace nada. */
export function NativeShell() {
  const router = useRouter()

  useEffect(() => {
    if (!isNative()) return
    let disposed = false
    const handles: PluginListenerHandle[] = []
    let observer: MutationObserver | null = null
    let mql: MediaQueryList | null = null
    let paint: (() => void) | null = null

    void (async () => {
      // Carga diferida: en web (Vercel) no se descarga nada de Capacitor.
      const [{ App }, { Browser }, { StatusBar, Style }, { Keyboard }, { handleAuthDeepLink }, { createClient }] = await Promise.all([
        import('@capacitor/app'),
        import('@capacitor/browser'),
        import('@capacitor/status-bar'),
        import('@capacitor/keyboard'),
        import('./native-auth'),
        import('@/lib/supabase/client'),
      ])
      if (disposed) return

      // Barra de estado del color de la franja, con texto claro; se repinta al cambiar de tema o acento.
      paint = () => {
        const color = bandColorHex()
        if (color) void StatusBar.setBackgroundColor({ color }).catch(() => {})
        void StatusBar.setStyle({ style: Style.Dark }).catch(() => {})
      }
      paint()
      observer = new MutationObserver(() => paint?.())
      observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'style'] })
      mql = window.matchMedia('(prefers-color-scheme: dark)')
      mql.addEventListener('change', paint)

      const onUrl = async (url: string) => {
        if (!markHandled(url)) return
        const supabase = createClient()
        if (!supabase) return
        const result = await handleAuthDeepLink(url, supabase)
        if (result === 'ignored') return
        await Browser.close().catch(() => {})
        router.replace(result === 'ok' ? '/inicio/' : `/login/?error=${result}`)
      }

      // Teclado: deja espacio abajo (--kb-inset en <body>) y lleva el campo activo a la vista, para que no lo tape.
      let baseHeight = window.innerHeight
      const setInset = (px: number) => document.body.style.setProperty('--kb-inset', `${px}px`)
      const showActive = () => {
        const el = document.activeElement
        if (el instanceof HTMLElement && el !== document.body) el.scrollIntoView({ block: 'center', behavior: 'smooth' })
      }

      const listeners = await Promise.all([
        Keyboard.addListener('keyboardWillShow', () => {
          baseHeight = Math.max(baseHeight, window.innerHeight)
        }),
        Keyboard.addListener('keyboardDidShow', ({ keyboardHeight }) => {
          requestAnimationFrame(() => {
            setInset(keyboardInset(keyboardHeight, baseHeight, window.innerHeight))
            requestAnimationFrame(showActive)
          })
        }),
        Keyboard.addListener('keyboardWillHide', () => setInset(0)),
        App.addListener('backButton', ({ canGoBack }) =>
          handleBack({
            closeTopSheet,
            canGoBack,
            pathname: withSlash(window.location.pathname),
            goBack: () => window.history.back(),
            exitApp: () => void App.exitApp(),
          }),
        ),
        App.addListener('appUrlOpen', (e) => void onUrl(e.url)),
      ])
      if (disposed) {
        listeners.forEach((h) => void h.remove())
        return
      }
      handles.push(...listeners)

      // App abierta en frío desde el enlace del correo o de Google.
      const launch = await App.getLaunchUrl().catch(() => undefined)
      if (!disposed && launch?.url) void onUrl(launch.url)
    })().catch(() => {
      // Un plugin que falte no debe romper la app: sin él solo se pierde ese ajuste nativo.
    })

    return () => {
      disposed = true
      observer?.disconnect()
      if (mql && paint) mql.removeEventListener('change', paint)
      handles.forEach((h) => void h.remove())
    }
  }, [router])

  return null
}
