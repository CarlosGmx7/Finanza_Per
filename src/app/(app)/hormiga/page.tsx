'use client'
import { useRef, useState } from 'react'
import Link from 'next/link'
import { useLocale, useTranslations } from 'next-intl'
import { ArrowDown, ArrowUp, Plus } from 'lucide-react'
import { buildAntSummary } from '@/domain/ants'
import { getPeriod, localToday, shiftPeriod } from '@/domain/period'
import type { ISODate } from '@/domain/types'
import { useFinanceData, useFinanceMutation } from '@/data/use-finance'
import { Card } from '@/ui/components/Card'
import { MoneyText } from '@/ui/components/MoneyText'
import { MonthSelector } from '@/ui/components/MonthSelector'
import { useQuickAdd } from '../quick-add-context'
import { AntBars, antColors } from './ant-bars'

function shortDate(date: ISODate, lang: string): string {
  const [y, m, d] = date.split('-').map(Number)
  return new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, d))).replace('.', '')
}

export default function HormigaPage() {
  const t = useTranslations('ants')
  const lang = useLocale()
  const { data } = useFinanceData()
  const { open } = useQuickAdd()
  const [offset, setOffset] = useState(0)
  const busy = useRef(false)
  const seed = useFinanceMutation<void>((repo) => repo.seedAntTypes())
  if (!data) return null

  const doSeed = async () => {
    if (busy.current) return
    busy.current = true
    try {
      await seed.mutateAsync()
    } catch {
      // se muestra con seed.isError
    } finally {
      busy.current = false
    }
  }

  const msd = data.profile.monthStartDay
  const period = shiftPeriod(getPeriod(localToday(), msd), msd, offset)
  const prev = shiftPeriod(period, msd, -1)
  const summary = buildAntSummary(data.transactions, period, prev)
  const typeById = new Map(data.antTypes.map((a) => [a.id, a]))
  const catById = new Map(data.categories.map((c) => [c.id, c]))
  const pctText = (pct: number) => `${Math.round(Math.abs(pct))}%`
  const change = summary.changePct

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-4 p-4 md:p-8">
      <header className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold">{t('pageTitle')}</h1>
        <div className="flex items-center gap-1">
          <MonthSelector start={period.start} onShift={(d) => setOffset((o) => o + d)} />
        </div>
      </header>

      {data.antTypes.length === 0 ? (
        <Card className="flex flex-col gap-3">
          <h2 className="text-base font-semibold">{t('noTypesTitle')}</h2>
          <p className="text-sm text-muted">{t('noTypes')}</p>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" disabled={seed.isPending} onClick={doSeed} className="min-h-11 rounded-xl bg-accent px-4 text-sm font-semibold text-on-accent disabled:opacity-40">
              {seed.isPending ? t('seeding') : t('seed')}
            </button>
            <Link href="/ajustes/hormiga" className="flex min-h-11 items-center px-2 text-sm font-medium text-accent-text">{t('manage')}</Link>
          </div>
          {seed.isError && <p role="alert" className="text-sm text-danger">{t('error')}</p>}
        </Card>
      ) : (
        <>
          <Card className="flex flex-col gap-2">
            <p className="text-sm text-muted">{t('totalLabel')}</p>
            <MoneyText data-testid="ant-total" amount={summary.total} className="text-3xl font-semibold" />
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
              <span data-testid="ant-count" className="text-muted">{t('countLabel', { n: summary.count })}</span>
              <span data-testid="ant-change" className={`flex items-center gap-1 ${change === null ? 'text-muted' : change > 0 ? 'text-warn' : 'text-accent-text'}`}>
                {change === null ? (
                  t('noPrev')
                ) : change === 0 ? (
                  t('changeSame')
                ) : (
                  <>
                    {change > 0 ? <ArrowUp size={16} aria-hidden="true" /> : <ArrowDown size={16} aria-hidden="true" />}
                    {pctText(change)}
                    <span className="text-muted">{change > 0 ? t('changeUp') : t('changeDown')}</span>
                  </>
                )}
              </span>
            </div>
          </Card>

          <button type="button" onClick={() => open('gasto', { ant: true })} className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-accent px-4 text-sm font-semibold text-on-accent">
            <Plus size={18} aria-hidden="true" />
            {t('addExpense')}
          </button>
          <Link href="/ajustes/hormiga" className="-mt-2 flex min-h-11 items-center justify-center text-sm font-medium text-accent-text">{t('manage')}</Link>

          {summary.count === 0 ? (
            <Card><p className="text-sm text-muted">{t('emptyMonth')}</p></Card>
          ) : (
            <>
              <Card>
                <h2 className="mb-3 text-base font-semibold">{t('byTypeTitle')}</h2>
                <AntBars rows={summary.byType} types={data.antTypes} />
              </Card>
              <Card>
                <h2 className="mb-3 text-base font-semibold">{t('listTitle')}</h2>
                <ul className="flex flex-col divide-y divide-border">
                  {summary.items.map((tx) => {
                    if (tx.kind !== 'gasto') return null
                    const type = tx.antTypeId ? typeById.get(tx.antTypeId) : undefined
                    return (
                      <li key={tx.id} data-testid="ant-item" className="flex items-center gap-3 py-2.5">
                        <span className="cat-dot size-3 shrink-0 rounded-full" style={antColors(type)} aria-hidden="true" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium">{type?.name ?? t('unknownType')}</span>
                          <span className="block truncate text-xs text-muted">{shortDate(tx.date, lang)} · {catById.get(tx.categoryId)?.name ?? ''}</span>
                        </span>
                        <MoneyText amount={tx.amount} className="shrink-0 text-sm font-medium" />
                      </li>
                    )
                  })}
                </ul>
              </Card>
            </>
          )}
        </>
      )}
    </main>
  )
}
