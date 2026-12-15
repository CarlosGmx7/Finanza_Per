'use client'
import { useMemo, useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { localToday } from '@/domain/period'
import { buildSummary } from '@/domain/summary'
import { useFinanceData } from '@/data/use-finance'
import { CATEGORY_COLORS } from '@/ui/icons/palette'
import { Card } from '@/ui/components/Card'
import { MoneyText } from '@/ui/components/MoneyText'
import { monthLabel } from '@/ui/components/MonthSelector'
import { PageHeader } from '@/ui/components/PageHeader'
import { MonthBars } from './month-bars'

const MONTHS = 6
const NEUTRAL = CATEGORY_COLORS.find((c) => c.id === 'pizarra') ?? { id: 'pizarra', light: '#475569', dark: '#94A3B8' }

export default function ResumenPage() {
  const t = useTranslations('summary')
  const lang = useLocale()
  const { data } = useFinanceData()
  const [picked, setPicked] = useState<number | null>(null)
  const today = localToday()
  const months = useMemo(
    () => (data ? buildSummary(data.transactions, data.fixedPayments, data.profile.monthStartDay, today, MONTHS) : []),
    [data, today],
  )
  if (!data) return null

  const selected = picked ?? months.length - 1
  const month = months[selected]
  const catById = new Map(data.categories.map((c) => [c.id, c]))
  const total = month.byCategory.reduce((s, c) => s + c.spent, 0)

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-4 pb-4 md:px-8">
      <PageHeader title={t('title')}>

      <Card>
        <h2 className="mb-3 text-sm font-medium text-muted">{t('chartTitle')}</h2>
        <MonthBars
          months={months}
          currency={data.profile.currency}
          locale={data.profile.locale}
          selected={selected}
          onSelect={setPicked}
          currentYear={Number(today.slice(0, 4))}
        />
      </Card>

      <Card>
        <div className="mb-3 flex items-baseline justify-between gap-2">
          <h2 className="text-base font-semibold">{t('topTitle')}</h2>
          <span className="text-sm text-muted">{monthLabel(month.period.start, lang)}</span>
        </div>
        {month.byCategory.length === 0 ? (
          <p className="text-sm text-muted">{t('topEmpty')}</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {month.byCategory.map((row) => {
              const c = catById.get(row.categoryId)
              const light = c?.color ?? NEUTRAL.light
              const dark = CATEGORY_COLORS.find((x) => x.light === c?.color)?.dark ?? c?.color ?? NEUTRAL.dark
              const pct = Math.round((row.spent / total) * 100)
              return (
                <li key={row.categoryId} data-testid="top-category" className="flex items-center gap-3">
                  <span className="cat-dot size-3 shrink-0 rounded-full" style={{ ['--cat-l' as string]: light, ['--cat-d' as string]: dark }} aria-hidden="true" />
                  <span className="min-w-0 flex-1 truncate text-sm">{c?.name ?? t('uncategorized')}</span>
                  <MoneyText amount={row.spent} className="text-sm font-medium" />
                  <span className="num w-12 text-right text-sm text-muted">{pct < 1 && row.spent > 0 ? t('lessThanOne') : `${pct}%`}</span>
                </li>
              )
            })}
          </ul>
        )}
      </Card>
      </PageHeader>
    </main>
  )
}
