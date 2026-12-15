'use client'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { ChevronRight } from 'lucide-react'
import { useFinanceData } from '@/data/use-finance'
import { AccountSection, CushionSection } from './account-sections'
import { AppearanceSection, DebtsSection, IncomeTypesSection, RegionalSection, SettingsSection } from './personalization-sections'
import { PageHeader } from '@/ui/components/PageHeader'

export default function AjustesPage() {
  const t = useTranslations('settings')
  const { data } = useFinanceData()
  if (!data) return <p className="p-6 text-muted">{t('loading')}</p>

  const link = (href: string, label: string) => (
    <Link href={href} className="flex min-h-11 items-center justify-between gap-3 text-sm font-medium">
      {label}
      <ChevronRight size={18} aria-hidden="true" className="text-muted" />
    </Link>
  )

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-5 pb-28 md:px-8">
      <PageHeader title={t('title')}>
      {/* Sin tarjeta que solape la franja: el primer título de sección queda debajo de ella. */}
      <div aria-hidden="true" className="-mb-4 h-[60px]" />
      <SettingsSection id="categories-title" title={t('categoriesTitle')}>{link('/ajustes/categorias', t('categoriesLink'))}</SettingsSection>
      <SettingsSection id="ants-title" title={t('antsTitle')}>{link('/ajustes/hormiga', t('antsLink'))}</SettingsSection>
      <SettingsSection id="fixed-title" title={t('fixedTitle')}>{link('/ajustes/pagos-fijos', t('fixedLink'))}</SettingsSection>
      <IncomeTypesSection />
      <DebtsSection />
      <CushionSection />
      <AppearanceSection />
      <RegionalSection />
      <AccountSection />
      </PageHeader>
    </main>
  )
}
