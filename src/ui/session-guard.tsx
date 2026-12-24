'use client'
import { useEffect, useState, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/client'
import { isOffline } from '@/lib/native'
import { getOfflineRepo } from '@/data/repo'
import { isNetworkError } from '@/data/offline'

type Handlers = { replace: (href: string) => void; ready: () => void; offline?: () => void; hasOfflineCopy?: () => boolean }

/**
 * Revisa la sesión en el navegador: sin sesión manda a /login/; con sesión llama `ready`.
 * Además, si la sesión se cierra (en otra pestaña o al vencer), manda a /login/. Devuelve la limpieza.
 */
export function watchSession(supabase: SupabaseClient, { replace, ready, offline, hasOfflineCopy }: Handlers): () => void {
  let active = true
  // Sin internet no se puede renovar ni revisar la sesión: mandar a /login/ sería un callejón sin salida.
  // Si este dispositivo ya tiene tus datos guardados (modo sin conexión), se entra con ellos.
  // El aviso del dispositivo no basta (hay redes sin salida a internet): también cuenta que la petición no haya llegado.
  const noSession = (error?: unknown) => {
    const sinRed = isOffline() || (!!error && isNetworkError(error))
    if (sinRed && hasOfflineCopy?.()) ready()
    else if (offline && sinRed) offline()
    else replace('/login/')
  }
  const {
    data: { subscription },
  } = supabase.auth.onAuthStateChange((event) => {
    if (active && event === 'SIGNED_OUT') {
      // La copia y la cola eran de esa sesión: no deben subirse con otra cuenta.
      getOfflineRepo()?.clear()
      replace('/login/')
    }
  })
  // Sin internet y con copia guardada se entra de una: renovar la sesión tarda unos 25 s en darse por vencido.
  if (isOffline() && hasOfflineCopy?.()) ready()
  supabase.auth
    .getSession()
    .then(({ data, error }) => {
      if (!active) return
      if (data.session) ready()
      else noSession(error)
    })
    .catch((error: unknown) => {
      // Sin poder leer la sesión se manda a iniciar sesión (o se avisa "Sin conexión") en vez de dejar la pantalla en blanco.
      if (active) noSession(error)
    })
  return () => {
    active = false
    subscription.unsubscribe()
  }
}

/**
 * Guard de páginas en el navegador (reemplaza al middleware: la app se exporta estática).
 * En modo demo o sin Supabase deja pasar; el error de configuración lo muestra `OnboardingGuard`.
 */
export function SessionGuard({ children }: { children: ReactNode }) {
  const t = useTranslations('home')
  const router = useRouter()
  const [supabase] = useState(() => createClient())
  const [ok, setOk] = useState(!supabase)
  const [offline, setOffline] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!supabase) return
    return watchSession(supabase, {
      replace: (href) => router.replace(href),
      ready: () => setOk(true),
      offline: () => setOffline(true),
      hasOfflineCopy: () => !!getOfflineRepo()?.hasCache(),
    })
  }, [supabase, router, attempt])

  if (!ok && offline) {
    return (
      <div role="alert" className="flex flex-col items-start gap-3 p-6">
        <p className="text-sm">{t('offline')}</p>
        <button
          type="button"
          onClick={() => {
            setOffline(false)
            setAttempt((n) => n + 1)
          }}
          className="min-h-11 rounded-xl bg-accent px-4 text-sm font-semibold text-on-accent"
        >
          {t('retry')}
        </button>
      </div>
    )
  }
  if (!ok) return <p className="p-6 text-muted">{t('loading')}</p>
  return <>{children}</>
}
