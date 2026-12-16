'use client'
import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/client'
import { isClosedSignupError } from '@/lib/supabase/errors'

type Outcome = { to: '/inicio/' } | { to: '/login/'; message: string | null; exchange?: boolean }

/**
 * Cambia el `code` del enlace mágico o de Google por la sesión, en el navegador.
 * El cliente de Supabase ya intenta el cambio solo al iniciar (`detectSessionInUrl`); por eso primero se espera
 * a que termine y, si no dejó sesión, se intenta con `exchangeCodeForSession(code)`.
 */
async function finishSignIn(supabase: SupabaseClient, search: string): Promise<Outcome> {
  const params = new URLSearchParams(search)
  const providerError = params.get('error_description') ?? params.get('error')
  if (providerError) return { to: '/login/', message: providerError }
  const code = params.get('code')
  if (!code) return { to: '/login/', message: null }
  const { error: initError } = await supabase.auth.initialize()
  const { data } = await supabase.auth.getSession()
  if (data.session) return { to: '/inicio/' }
  if (initError) return { to: '/login/', message: initError.message, exchange: true }
  const { error } = await supabase.auth.exchangeCodeForSession(code)
  return error ? { to: '/login/', message: error.message, exchange: true } : { to: '/inicio/' }
}

// Un solo intento por URL (en desarrollo React monta dos veces y el código solo sirve una vez).
let pending: { search: string; result: Promise<Outcome> } | null = null

/** Destino del enlace mágico y de Google (`/auth/callback/`): entra a Inicio o vuelve a /login/ con el error. */
export default function AuthCallbackPage() {
  const t = useTranslations('home')
  const router = useRouter()

  useEffect(() => {
    const supabase = createClient()
    if (!supabase) {
      router.replace('/inicio/')
      return
    }
    const search = window.location.search
    if (pending?.search !== search) pending = { search, result: finishSignIn(supabase, search) }
    let cancelled = false
    pending.result
      .catch((e: unknown): Outcome => ({ to: '/login/', message: e instanceof Error ? e.message : null }))
      .then((outcome) => {
        if (cancelled) return
        if (outcome.to === '/inicio/') router.replace('/inicio/')
        else {
          // `link` solo si falló el intercambio del código; errores del proveedor (p. ej. Google cancelado) son `generic`.
          const reason = isClosedSignupError(outcome.message) ? 'closed' : outcome.exchange ? 'link' : 'generic'
          router.replace(`/login/?error=${reason}`)
        }
      })
    return () => {
      cancelled = true
    }
  }, [router])

  return <p className="p-6 text-muted">{t('loading')}</p>
}
