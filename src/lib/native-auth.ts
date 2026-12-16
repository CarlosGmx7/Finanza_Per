import { Browser } from '@capacitor/browser'
import type { SupabaseClient } from '@supabase/supabase-js'
import { NATIVE_AUTH_REDIRECT } from './native'

type AuthClient = Pick<SupabaseClient, 'auth'>

/**
 * Google bloquea el inicio de sesión dentro de la vista web: se pide la URL sin redirigir
 * y se abre en el navegador del sistema; vuelve a la app por `NATIVE_AUTH_REDIRECT`.
 */
export async function startGoogleNative(supabase: AuthClient): Promise<void> {
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: NATIVE_AUTH_REDIRECT, skipBrowserRedirect: true },
  })
  if (error) throw error
  if (!data.url) throw new Error('Supabase no devolvió la URL de Google')
  await Browser.open({ url: data.url })
}

/**
 * Enlace profundo `com.finanza.app://auth/callback?code=…` (correo o Google).
 * `'ignored'` si no es nuestro, `'ok'` si se creó la sesión, `'error'` si venció, se canceló o falló.
 */
export async function handleAuthDeepLink(url: string, supabase: AuthClient): Promise<'ok' | 'ignored' | 'error'> {
  if (!url.startsWith(NATIVE_AUTH_REDIRECT)) return 'ignored'
  const rest = url.slice(NATIVE_AUTH_REDIRECT.length)
  // Solo `/auth/callback` (con o sin barra final) seguido de `?` o `#`; `/auth/callbackX` no es nuestro.
  if (rest !== '' && !/^\/?([?#]|$)/.test(rest)) return 'ignored'
  const [beforeHash, hash = ''] = rest.split('#', 2)
  const query = new URLSearchParams(beforeHash.includes('?') ? beforeHash.slice(beforeHash.indexOf('?') + 1) : '')
  const fragment = new URLSearchParams(hash)
  const has = (k: string) => query.has(k) || fragment.has(k)
  if (has('error') || has('error_description')) return 'error'
  const code = query.get('code')
  if (!code) return 'error'
  try {
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    return error ? 'error' : 'ok'
  } catch {
    return 'error'
  }
}
