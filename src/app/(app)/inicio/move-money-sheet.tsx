'use client'
import { useRef, useState } from 'react'
import { useTranslations } from 'next-intl'
import { CURRENCIES, formatMoney } from '@/domain/money'
import { getPeriod, localToday } from '@/domain/period'
import type { Money } from '@/domain/types'
import { useBudget, useFinanceData, useFinanceMutation } from '@/data/use-finance'
import { AmountInput } from '@/ui/components/AmountInput'
import { Sheet } from '@/ui/components/Sheet'

const POOL = '__por_asignar__'

/** Mueve plata entre categorías, o desde/hacia Por asignar, del periodo actual. */
export function MoveMoneySheet({ fromCategoryId, onClose }: { fromCategoryId: string | null; onClose: () => void }) {
  const t = useTranslations('moveMoney')
  const { data } = useFinanceData()
  const budget = useBudget()
  const [from, setFrom] = useState(fromCategoryId ?? POOL)
  const [to, setTo] = useState('')
  const [amount, setAmount] = useState<Money>(0)
  const submitting = useRef(false)
  const save = useFinanceMutation((repo, a: Parameters<typeof repo.addAllocations>[0]) => repo.addAllocations(a))

  if (!data || !budget) return null
  const { currency, locale, monthStartDay } = data.profile
  const decimals = CURRENCIES[currency].decimals
  const money = (m: Money) => formatMoney(m, currency, locale)
  const categories = data.categories.filter((c) => !c.archived || budget.categories.some((l) => l.categoryId === c.id && l.assigned > 0)).sort((a, b) => a.sortOrder - b.sortOrder)
  const lineById = new Map(budget.categories.map((l) => [l.categoryId, l]))
  const max = Math.max(from === POOL ? budget.porAsignar : (lineById.get(from)?.remaining ?? 0), 0)
  const canMove = !!to && to !== from && amount > 0 && amount <= max && !save.isPending

  const options = (list: typeof categories) => [
    <option key={POOL} value={POOL}>{t('toAllocate')}</option>,
    ...list.map((c) => <option key={c.id} value={c.id}>{c.name}</option>),
  ]

  const submit = async () => {
    if (!canMove || submitting.current) return
    submitting.current = true
    const base = { date: localToday(), periodStart: getPeriod(localToday(), monthStartDay).start, bucket: 'categoria' as const }
    const rows = [
      ...(from === POOL ? [] : [{ ...base, bucketId: from, amount: -amount }]),
      ...(to === POOL ? [] : [{ ...base, bucketId: to, amount }]),
    ]
    try {
      await save.mutateAsync(rows)
      onClose()
    } catch {
      // el error se muestra con save.isError
    } finally {
      submitting.current = false
    }
  }

  const select = 'min-h-11 rounded-xl border border-border bg-bg px-3 text-sm text-text'
  return (
    <Sheet title={t('title')} onClose={onClose}>
      <div className="flex flex-col gap-3">
        <label className="flex flex-col gap-1 text-xs text-muted">
          {t('from')}
          <select aria-label={t('from')} value={from} onChange={(e) => setFrom(e.target.value)} className={select}>{options(categories)}</select>
        </label>
        <label className="flex flex-col gap-1 text-xs text-muted">
          {t('to')}
          <select aria-label={t('to')} value={to} onChange={(e) => setTo(e.target.value)} className={select}>
            <option value="" disabled />
            {options(categories.filter((c) => !c.archived))}
          </select>
        </label>
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs text-muted">{t('max', { amount: money(max) })}</span>
          <AmountInput value={amount} onChange={setAmount} label={t('amount')} decimals={decimals} />
        </div>
        {to === from && to !== '' && <p role="alert" className="text-sm text-danger">{t('sameBucket')}</p>}
        {save.isError && <p role="alert" className="text-sm text-danger">{t('error')}</p>}
        <button type="button" disabled={!canMove} onClick={submit} className="min-h-11 rounded-xl bg-accent py-3 text-base font-semibold text-on-accent disabled:opacity-40">
          {save.isPending ? t('saving') : t('confirm')}
        </button>
      </div>
    </Sheet>
  )
}
