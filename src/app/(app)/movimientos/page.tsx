'use client'
import { useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { getPeriod, inPeriod, localToday, shiftPeriod } from '@/domain/period'
import type { ISODate, Transaction } from '@/domain/types'
import { useFinanceData } from '@/data/use-finance'
import { CATEGORY_COLORS } from '@/ui/icons/palette'
import { Card } from '@/ui/components/Card'
import { CategoryChip } from '@/ui/components/CategoryChip'
import { FALLBACK_ICON, ICON_REGISTRY } from '@/ui/icons/registry'
import { MoneyText } from '@/ui/components/MoneyText'
import { MonthSelector } from '@/ui/components/MonthSelector'
import { EditSheet } from './edit-sheet'

type TypeFilter = 'todos' | 'gasto' | 'ingreso' | 'pago_fijo' | 'abono'
const TYPES: { id: TypeFilter; key: 'typeAll' | 'typeExpense' | 'typeIncome' | 'typeFixed' | 'typeRepayment' }[] = [
  { id: 'todos', key: 'typeAll' },
  { id: 'gasto', key: 'typeExpense' },
  { id: 'ingreso', key: 'typeIncome' },
  { id: 'pago_fijo', key: 'typeFixed' },
  { id: 'abono', key: 'typeRepayment' },
]

function addDays(date: ISODate, delta: number): ISODate {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + delta)).toISOString().slice(0, 10)
}

function longDate(date: ISODate, lang: string): string {
  const [y, m, d] = date.split('-').map(Number)
  return new Intl.DateTimeFormat(lang, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, d)))
}

const NEUTRAL = CATEGORY_COLORS.find((c) => c.id === 'pizarra')!
const GREEN = CATEGORY_COLORS[0]

export default function MovimientosPage() {
  const t = useTranslations('movements')
  const ta = useTranslations('ants')
  const lang = useLocale()
  const { data } = useFinanceData()
  const [offset, setOffset] = useState(0)
  const [type, setType] = useState<TypeFilter>('todos')
  const [categoryId, setCategoryId] = useState('')
  const [editing, setEditing] = useState<Transaction | null>(null)
  if (!data) return null

  const msd = data.profile.monthStartDay
  const today = localToday()
  const period = shiftPeriod(getPeriod(today, msd), msd, offset)
  const catById = new Map(data.categories.map((c) => [c.id, c]))
  const incomeById = new Map(data.incomeTypes.map((i) => [i.id, i]))
  const antById = new Map(data.antTypes.map((a) => [a.id, a]))
  const fixedById = new Map(data.fixedPayments.map((f) => [f.id, f]))
  const debtById = new Map(data.debts.map((d) => [d.id, d]))

  /** Categoría efectiva de un movimiento (gasto o pago fijo), si tiene. */
  const categoryOf = (tx: Transaction): string | null =>
    tx.kind === 'gasto' ? tx.categoryId : tx.kind === 'pago_fijo' ? (fixedById.get(tx.fixedPaymentId)?.categoryId ?? null) : null

  const visible = data.transactions
    .filter((tx) => inPeriod(tx.date, period))
    .filter((tx) => (type === 'todos' ? true : type === 'ingreso' ? tx.kind === 'ingreso' || tx.kind === 'saldo_inicial' : tx.kind === type))
    .filter((tx) => !categoryId || categoryOf(tx) === categoryId)
    .sort((a, b) => (a.date === b.date ? 0 : a.date < b.date ? 1 : -1))

  const groups: { date: ISODate; items: Transaction[] }[] = []
  for (const tx of visible) {
    const last = groups[groups.length - 1]
    if (last && last.date === tx.date) last.items.push(tx)
    else groups.push({ date: tx.date, items: [tx] })
  }
  const dayTitle = (d: ISODate) => (d === today ? t('today') : d === addDays(today, -1) ? t('yesterday') : longDate(d, lang))

  const describe = (tx: Transaction): { name: string; icon: string; color: string; dark: string } => {
    const fromCat = (id: string | undefined, name: string) => {
      const c = id ? catById.get(id) : undefined
      return { name, icon: c?.icon ?? 'Receipt', color: c?.color ?? NEUTRAL.light, dark: CATEGORY_COLORS.find((x) => x.light === c?.color)?.dark ?? c?.color ?? NEUTRAL.dark }
    }
    switch (tx.kind) {
      case 'gasto':
        return fromCat(tx.categoryId, catById.get(tx.categoryId)?.name ?? '')
      case 'pago_fijo': {
        const f = fixedById.get(tx.fixedPaymentId)
        return fromCat(f?.categoryId, f?.name ?? '')
      }
      case 'ingreso':
        return { name: incomeById.get(tx.incomeTypeId)?.name ?? '', icon: 'CircleDollarSign', color: GREEN.light, dark: GREEN.dark }
      case 'abono':
        return { name: t('repayment', { name: debtById.get(tx.debtId)?.name ?? '' }), icon: 'HandCoins', color: NEUTRAL.light, dark: NEUTRAL.dark }
      case 'saldo_inicial':
        return { name: t('initialBalance'), icon: 'Wallet', color: GREEN.light, dark: GREEN.dark }
    }
  }

  const select = 'min-h-11 rounded-xl border border-border bg-card px-3 py-2 text-sm text-text'

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-4 p-4 md:p-8">
      <header className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold">{t('title')}</h1>
        <div className="flex items-center gap-1">
          <MonthSelector start={period.start} onShift={(d) => setOffset((o) => o + d)} />
        </div>
      </header>

      <div className="flex flex-wrap gap-2">
        <label className="sr-only" htmlFor="mv-type">{t('filterType')}</label>
        <select id="mv-type" value={type} onChange={(e) => setType(e.target.value as TypeFilter)} className={select}>
          {TYPES.map((x) => <option key={x.id} value={x.id}>{t(x.key)}</option>)}
        </select>
        <label className="sr-only" htmlFor="mv-cat">{t('filterCategory')}</label>
        <select id="mv-cat" value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className={select}>
          <option value="">{t('categoryAll')}</option>
          {data.categories.filter((c) => !c.archived).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </div>

      {groups.length === 0 ? (
        <Card><p className="text-sm text-muted">{t('empty')}</p></Card>
      ) : (
        groups.map((g) => (
          <section key={g.date} aria-label={dayTitle(g.date)}>
            <h2 className="mb-2 px-1 text-sm font-semibold capitalize text-muted">{dayTitle(g.date)}</h2>
            <Card className="flex flex-col divide-y divide-border p-0">
              {g.items.map((tx) => {
                const d = describe(tx)
                const positive = tx.kind === 'ingreso' || tx.kind === 'saldo_inicial'
                return (
                  <button key={tx.id} type="button" data-testid={`tx-${tx.kind}`} onClick={() => setEditing(tx)} className="flex min-h-14 items-center gap-3 px-4 py-2 text-left">
                    <CategoryChip icon={d.icon} color={d.color} darkColor={d.dark} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{d.name}</span>
                      {tx.note && <span className="block truncate text-xs text-muted">{tx.note}</span>}
                    </span>
                    {tx.kind === 'gasto' && tx.antTypeId && (() => {
                      const a = antById.get(tx.antTypeId)
                      const Icon = ICON_REGISTRY[a?.icon ?? ''] ?? FALLBACK_ICON
                      return (
                        <span role="img" aria-label={a ? ta('indicator', { name: a.name }) : ta('indicatorUnknown')} className="shrink-0 text-muted">
                          <Icon size={16} aria-hidden="true" />
                        </span>
                      )
                    })()}
                    <span className={`shrink-0 text-sm font-medium ${positive ? 'text-accent' : ''}`}>
                      {positive && '+'}
                      <MoneyText amount={tx.amount} />
                    </span>
                  </button>
                )
              })}
            </Card>
          </section>
        ))
      )}
      {editing && <EditSheet key={editing.id} tx={editing} onClose={() => setEditing(null)} />}
    </main>
  )
}
