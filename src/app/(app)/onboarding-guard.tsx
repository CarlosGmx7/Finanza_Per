'use client'
import { useEffect, useState, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useFinanceData } from '@/data/use-finance'
import { isRepoConfigError } from '@/data/repo'
import { createClient } from '@/lib/supabase/client'

/** Lleva a /onboarding mientras el perfil no esté completo (funciona también en modo demo). Si la carga falla, permite reintentar. */
export function OnboardingGuard({ children }: { children: ReactNode }) {
  const t = useTranslations('home')
  const router = useRouter()
  const { data, isError, error, refetch, isFetching } = useFinanceData()
  const pending = !!data && !data.profile.onboarded
  const configError = isError && isRepoConfigError(error)
  const [checkingSession, setCheckingSession] = useState(false)

  useEffect(() => {
    if (pending) router.replace('/onboarding')
  }, [pending, router])

  // Un error de carga sin sesión (expirada o cerrada en otra pestaña) se resuelve iniciando sesión otra vez.
  useEffect(() => {
    if (!isError || configError) return
    const supabase = createClient()
    if (!supabase) return
    let cancelled = false
    setCheckingSession(true)
    supabase.auth
      .getSession()
      .then(({ data: s }) => {
        if (!cancelled && !s.session) router.replace('/login')
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setCheckingSession(false)
      })
    return () => {
      cancelled = true
    }
  }, [isError, configError, router])

  if (isError && !data && !checkingSession) {
    return (
      <div role="alert" className="flex flex-col items-start gap-3 p-6">
        <p className="text-sm">{configError ? t('configError') : t('loadError')}</p>
        {!configError && (
          <button type="button" disabled={isFetching} onClick={() => void refetch()} className="min-h-11 rounded-xl bg-accent px-4 text-sm font-semibold text-white disabled:opacity-40">
            {t('retry')}
          </button>
        )}
      </div>
    )
  }
  if (!data || pending) return <p className="p-6 text-muted">{t('loading')}</p>
  return <>{children}</>
}
