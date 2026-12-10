'use client'
import { useEffect, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useFinanceData } from '@/data/use-finance'

/** Lleva a /onboarding mientras el perfil no esté completo (funciona también en modo demo). */
export function OnboardingGuard({ children }: { children: ReactNode }) {
  const t = useTranslations('home')
  const router = useRouter()
  const { data } = useFinanceData()
  const pending = !!data && !data.profile.onboarded

  useEffect(() => {
    if (pending) router.replace('/onboarding')
  }, [pending, router])

  if (!data || pending) return <p className="p-6 text-muted">{t('loading')}</p>
  return <>{children}</>
}
