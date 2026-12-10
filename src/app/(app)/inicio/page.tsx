'use client'
import { useTranslations } from 'next-intl'
import { formatMoney } from '@/domain/money'
import { useBudget, useFinanceData } from '@/data/use-finance'

// Marcador de posición: la Tarea 9 lo reemplaza por la pantalla de inicio completa.
export default function InicioPage() {
  const t = useTranslations('home')
  const { data } = useFinanceData()
  const budget = useBudget()
  if (!data || !budget) return null
  const { displayName, currency, locale } = data.profile
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-[440px] flex-col gap-4 p-6">
      <h1 className="text-2xl font-semibold">{t('greeting', { name: displayName })}</h1>
      <section className="rounded-2xl bg-card p-5 shadow-[var(--shadow-card)]">
        <p className="text-sm text-muted">{t('toAllocate')}</p>
        <p className="num text-3xl font-semibold">{formatMoney(budget.porAsignar, currency, locale)}</p>
      </section>
    </main>
  )
}
