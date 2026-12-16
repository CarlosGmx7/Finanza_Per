'use client'
import { useEffect, useState, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useFinanceData } from '@/data/use-finance'
import { isRepoConfigError } from '@/data/repo'
import { createClient, hasSupabaseConfig } from '@/lib/supabase/client'
import { isOffline, loadErrorKey } from '@/lib/native'

/** Lleva a /onboarding mientras el perfil no esté completo (funciona también en modo demo). Si la carga falla, permite reintentar. */
export function OnboardingGuard({ children }: { children: ReactNode }) {
  const t = useTranslations('home')
  const router = useRouter()
  const { data, isError, error, refetch, isFetching } = useFinanceData()
  const pending = !!data && !data.profile.onboarded
  const configError = isError && isRepoConfigError(error)
  // Error de carga ya revisado (con sesión, o sin poder revisarla): ahí sí se muestra la pantalla de error.
  // Se calcula al pintar para no mostrarla ni un instante antes de redirigir a /login.
  const [checkedError, setCheckedError] = useState<unknown>(null)
  const needsSessionCheck = isError && !configError && hasSupabaseConfig()
  const checkingSession = needsSessionCheck && checkedError !== error

  useEffect(() => {
    if (pending) router.replace('/onboarding/')
  }, [pending, router])

  // Un error de carga sin sesión (expirada o cerrada en otra pestaña) se resuelve iniciando sesión otra vez.
  useEffect(() => {
    if (!needsSessionCheck) return
    const supabase = createClient()
    if (!supabase) return
    let cancelled = false
    supabase.auth
      .getSession()
      .then(({ data: s }) => {
        if (cancelled) return
        // Sin internet no se manda a /login/ (callejón sin salida): se avisa "Sin conexión" con Reintentar.
        if (s.session || isOffline()) setCheckedError(error)
        else router.replace('/login/')
      })
      .catch(() => {
        if (!cancelled) setCheckedError(error)
      })
    return () => {
      cancelled = true
    }
  }, [needsSessionCheck, error, router])

  if (isError && !data && !checkingSession) {
    return (
      <div role="alert" className="flex flex-col items-start gap-3 p-6">
        <p className="text-sm">{t(loadErrorKey({ configError, offline: isOffline() }))}</p>
        {!configError && (
          <button type="button" disabled={isFetching} onClick={() => void refetch()} className="min-h-11 rounded-xl bg-accent px-4 text-sm font-semibold text-on-accent disabled:opacity-40">
            {t('retry')}
          </button>
        )}
      </div>
    )
  }
  if (!data || pending) return <p className="p-6 text-muted">{t('loading')}</p>
  return <>{children}</>
}
