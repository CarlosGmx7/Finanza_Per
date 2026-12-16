type CapacitorGlobal = { isNativePlatform?: () => boolean }

/** Enlace profundo al que vuelve la app Android tras el correo (o Google). */
export const NATIVE_AUTH_REDIRECT = 'com.finanza.app://auth/callback'

/** Corre dentro de la app Android (Capacitor); sin importar `@capacitor/core` en el paquete web. */
export function isNative(): boolean {
  if (typeof window === 'undefined') return false
  const cap = (window as unknown as { Capacitor?: CapacitorGlobal }).Capacitor
  return cap?.isNativePlatform?.() === true
}

/** A dónde manda Supabase al usuario tras abrir el enlace: la app en nativo, /auth/callback/ en web. */
export function authRedirectUrl(): string {
  return isNative() ? NATIVE_AUTH_REDIRECT : `${window.location.origin}/auth/callback/`
}
