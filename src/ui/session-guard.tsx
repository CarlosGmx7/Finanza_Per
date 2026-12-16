'use client'
import { useEffect, useState, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/client'

type Handlers = { replace: (href: string) => void; ready: () => void }

/**
 * Revisa la sesión en el navegador: sin sesión manda a /login/; con sesión llama `ready`.
 * Además, si la sesión se cierra (en otra pestaña o al vencer), manda a /login/. Devuelve la limpieza.
 */
export function watchSession(supabase: SupabaseClient, { replace, ready }: Handlers): () => void {
  let active = true
  const {
    data: { subscription },
  } = supabase.auth.onAuthStateChange((event) => {
    if (active && event === 'SIGNED_OUT') replace('/login/')
  })
  supabase.auth
    .getSession()
    .then(({ data }) => {
      if (!active) return
      if (data.session) ready()
      else replace('/login/')
    })
    .catch(() => {
      // Sin poder leer la sesión se manda a iniciar sesión en vez de dejar la pantalla en blanco.
      if (active) replace('/login/')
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

  useEffect(() => {
    if (!supabase) return
    return watchSession(supabase, { replace: (href) => router.replace(href), ready: () => setOk(true) })
  }, [supabase, router])

  if (!ok) return <p className="p-6 text-muted">{t('loading')}</p>
  return <>{children}</>
}
