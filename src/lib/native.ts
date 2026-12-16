type CapacitorGlobal = { isNativePlatform?: () => boolean }

/** Enlace profundo al que vuelve la app Android tras el correo (o Google). */
export const NATIVE_AUTH_REDIRECT = 'com.finanza.app://auth/callback'

/** Corre dentro de la app Android (Capacitor); sin importar `@capacitor/core` en el paquete web. */
export function isNative(): boolean {
  if (typeof window === 'undefined') return false
  const cap = (window as unknown as { Capacitor?: CapacitorGlobal }).Capacitor
  return cap?.isNativePlatform?.() === true
}

/**
 * A dónde manda Supabase al usuario tras abrir el enlace: la app en nativo, /auth/callback en web.
 * Sin barra final: Supabase compara la URL tal cual con su lista permitida; el host redirige a `/auth/callback/` y conserva `?code`.
 */
export function authRedirectUrl(): string {
  return isNative() ? NATIVE_AUTH_REDIRECT : `${window.location.origin}/auth/callback`
}

/** El navegador sabe que no hay internet (`navigator.onLine === false`); sin navigator cuenta como con conexión. */
export function isOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false
}

/** Qué mensaje mostrar cuando falla la carga: configuración, sin conexión o el error genérico. */
export function loadErrorKey({ configError, offline }: { configError: boolean; offline: boolean }): 'configError' | 'offline' | 'loadError' {
  if (configError) return 'configError'
  return offline ? 'offline' : 'loadError'
}
