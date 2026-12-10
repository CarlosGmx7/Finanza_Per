'use client'
import { useState } from 'react'
import Link from 'next/link'
import { useLocale, useTranslations } from 'next-intl'
import { ChevronLeft, ChevronRight, Settings } from 'lucide-react'
import { getPeriod, localToday, shiftPeriod } from '@/domain/period'
import type { ISODate } from '@/domain/types'
import { useBudget, useFinanceData } from '@/data/use-finance'
import { CATEGORY_COLORS } from '@/ui/icons/palette'
import { Card } from '@/ui/components/Card'
import { ProgressBar } from '@/ui/components/ProgressBar'
import { MoneyText } from '@/ui/components/MoneyText'
import { CategoryChip } from '@/ui/components/CategoryChip'
import { useDistribute } from '../distribute-context'
import { MoveMoneySheet } from './move-money-sheet'

function monthLabel(start: ISODate, lang: string): string {
  const [y, m] = start.split('-').map(Number)
  const month = new Intl.DateTimeFormat(lang, { month: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, 1))).replace('.', '')
  return `${month.charAt(0).toUpperCase()}${month.slice(1)} ${y}`
}

function dayLabel(date: ISODate, lang: string): string {
  const [y, m, d] = date.split('-').map(Number)
  return new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, d))).replace('.', '')
}

export default function InicioPage() {
  const t = useTranslations('home')
  const lang = useLocale()
  const distribute = useDistribute()
  const { data } = useFinanceData()
  const [offset, setOffset] = useState(0)
  const [moving, setMoving] = useState<string | null>(null)
  const monthStartDay = data?.profile.monthStartDay ?? 1
  const viewDate = offset === 0 ? undefined : shiftPeriod(getPeriod(localToday(), monthStartDay), monthStartDay, offset).start
  const budget = useBudget(viewDate)
  if (!data || !budget) return null

  const { displayName } = data.profile
  const catById = new Map(data.categories.map((c) => [c.id, c]))
  const fixedById = new Map(data.fixedPayments.map((f) => [f.id, f]))
  const upcoming = budget.fixed.filter((f) => f.status !== 'pagado')
  const isEmpty = !budget.categories.some((l) => l.assigned > 0 || l.spent > 0)
  const canDistribute = budget.porAsignar > 0
  const freePct = Math.round(budget.libreRatio * 100)

  const distributeButton = (
    <button type="button" onClick={() => distribute.open()} className="rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-white">
      {t('distribute')}
    </button>
  )

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-4 p-4 md:p-8">
      <header className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold">{t('greeting', { name: displayName })}</h1>
        <div className="flex items-center gap-1">
          <button type="button" aria-label={t('prevMonth')} onClick={() => setOffset((o) => o - 1)} className="rounded-full p-2 text-muted">
            <ChevronLeft size={20} aria-hidden="true" />
          </button>
          <span data-testid="month-label" className="min-w-20 text-center text-sm font-medium">
            {monthLabel(budget.period.start, lang)}
          </span>
          <button type="button" aria-label={t('nextMonth')} onClick={() => setOffset((o) => o + 1)} className="rounded-full p-2 text-muted">
            <ChevronRight size={20} aria-hidden="true" />
          </button>
          <Link href="/ajustes" aria-label={t('settings')} className="ml-1 rounded-full p-2 text-muted md:hidden">
            <Settings size={20} aria-hidden="true" />
          </Link>
        </div>
      </header>

      <Card>
        <p className="text-sm text-muted">{t('available')}</p>
        <p className="text-4xl font-semibold">
          <MoneyText amount={budget.disponible} negativeRed data-testid="disponible" />
        </p>
        <div className="mt-3">
          <ProgressBar value={budget.libreRatio} status={budget.disponible < 0 ? 'excedido' : 'ok'} label={t('available')} />
          <p className="num mt-1 text-sm text-muted">{t('freePct', { pct: freePct })}</p>
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
          <p className="text-sm">
            <span className="text-muted">{t('toAllocate')}</span>{' '}
            <MoneyText amount={budget.porAsignar} negativeRed className="font-semibold" data-testid="por-asignar" />
          </p>
          {canDistribute && !isEmpty && distributeButton}
        </div>
      </Card>

      {isEmpty ? (
        <Card className="flex flex-col items-center gap-3 py-10 text-center">
          <p className="text-lg font-semibold">{t('emptyTitle')}</p>
          <p className="max-w-sm text-sm text-muted">{canDistribute ? t('emptyBody') : t('emptyBodyNoFunds')}</p>
          {canDistribute && distributeButton}
        </Card>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-[3fr_2fr]">
        {!isEmpty && (
          <section aria-labelledby="cats-title">
            <h2 id="cats-title" className="mb-2 px-1 text-sm font-semibold text-muted">{t('categories')}</h2>
            <Card className="flex flex-col gap-4">
              {budget.categories.map((l) => {
                const c = catById.get(l.categoryId)
                if (!c) return null
                const dark = CATEGORY_COLORS.find((x) => x.light === c.color)?.dark ?? c.color
                const ratio = l.assigned > 0 ? l.spent / l.assigned : l.spent > 0 ? 1 : 0
                return (
                  <div key={l.categoryId} data-testid={`cat-${c.name}`} className="flex items-center gap-3">
                    <CategoryChip icon={c.icon} color={c.color} darkColor={dark} />
                    <div className="min-w-0 flex-1">
                      <div className="mb-1 flex items-baseline justify-between gap-2 text-sm">
                        <span className="truncate font-medium">{c.name}</span>
                        <span className="num shrink-0 text-muted">
                          {t.rich('spentOf', {
                            spent: () => <MoneyText amount={l.spent} />,
                            assigned: () => <MoneyText amount={l.assigned} />,
                          })}
                        </span>
                      </div>
                      <ProgressBar value={ratio} status={l.status} label={c.name} />
                    </div>
                    {offset === 0 && (
                      <button type="button" aria-label={t('moveFrom', { name: c.name })} onClick={() => setMoving(c.id)} className="flex min-h-11 shrink-0 items-center rounded-lg px-2 text-sm font-medium text-accent">
                        {t('move')}
                      </button>
                    )}
                  </div>
                )
              })}
            </Card>
          </section>
        )}

        <section aria-labelledby="fixed-title" className={isEmpty ? 'lg:col-span-2' : ''}>
          <h2 id="fixed-title" className="mb-2 px-1 text-sm font-semibold text-muted">{t('upcoming')}</h2>
          <Card className="flex flex-col gap-3">
            {upcoming.length === 0 ? (
              <p className="text-sm text-muted">{t('upcomingEmpty')}</p>
            ) : (
              upcoming.map((f) => (
                <div key={f.fixedPaymentId} data-testid={`fixed-${fixedById.get(f.fixedPaymentId)?.name}`} className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{fixedById.get(f.fixedPaymentId)?.name}</p>
                    <p className="text-xs text-muted">{t('dueOn', { date: dayLabel(f.dueDate, lang) })}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {f.isDue && <span className="rounded-full bg-warn/15 px-2 py-0.5 text-xs font-medium text-warn">{t('dueBadge')}</span>}
                    <MoneyText amount={f.amount} className="text-sm font-medium" />
                  </div>
                </div>
              ))
            )}
          </Card>
        </section>
      </div>
      {moving && <MoveMoneySheet fromCategoryId={moving} onClose={() => setMoving(null)} />}
    </main>
  )
}
