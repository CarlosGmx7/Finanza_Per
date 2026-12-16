'use client'
import { useRef, useState } from 'react'
import { useTranslations } from 'next-intl'
import { CURRENCIES } from '@/domain/money'
import { getPeriod, localToday } from '@/domain/period'
import type { Category, Money } from '@/domain/types'
import { useBudget, useFinanceData, useFinanceMutation } from '@/data/use-finance'
import { AmountInput } from '@/ui/components/AmountInput'
import { MoneyText } from '@/ui/components/MoneyText'
import { Sheet } from '@/ui/components/Sheet'

/**
 * Edita el tope mensual de una categoría en el mes actual. Se guarda como un ajuste (la diferencia con el tope
 * actual). El tope es solo un límite: no cambia lo disponible para gastar.
 */
export function CapSheet({ categoryId, onClose }: { categoryId: string; onClose: () => void }) {
  const t = useTranslations('cap')
  const { data } = useFinanceData()
  const budget = useBudget()
  const line = budget?.categories.find((l) => l.categoryId === categoryId)
  const category = data?.categories.find((c) => c.id === categoryId)
  const [value, setValue] = useState<Money>(line?.assigned ?? 0)
  const [fixed, setFixed] = useState(!!category?.fixed)
  const submitting = useRef(false)
  const save = useFinanceMutation(async (repo, a: { allocations: Parameters<typeof repo.addAllocations>[0]; category: Category | null }) => {
    if (a.category) await repo.upsertCategory(a.category)
    if (a.allocations.length > 0) await repo.addAllocations(a.allocations)
  })

  if (!data || !budget || !line || !category) return null
  const { currency, monthStartDay } = data.profile
  const decimals = CURRENCIES[currency].decimals
  const diff = value - line.assigned
  const fixedChanged = fixed !== !!category.fixed
  const canSave = (diff !== 0 || fixedChanged) && value >= 0 && !save.isPending

  const submit = async () => {
    if (!canSave || submitting.current) return
    submitting.current = true
    const today = localToday()
    try {
      await save.mutateAsync({
        category: fixedChanged ? { ...category, fixed } : null,
        allocations: diff !== 0 ? [{ date: today, periodStart: getPeriod(today, monthStartDay).start, bucket: 'categoria', bucketId: categoryId, amount: diff }] : [],
      })
      onClose()
    } catch {
      // el error se muestra con save.isError
    } finally {
      submitting.current = false
    }
  }

  return (
    <Sheet title={t('title', { name: category.name })} onClose={onClose}>
      <div className="flex flex-col gap-3">
        <p className="text-sm text-muted">{t('help')}</p>
        <p className="text-sm">
          {t.rich('spent', { amount: () => <MoneyText amount={line.spent} className="font-semibold" /> })}
        </p>
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm">{t('amount')}</span>
          <AmountInput value={value} onChange={setValue} label={t('amount')} decimals={decimals} />
        </div>
        <p data-testid="cap-left" className="text-sm text-muted">
          {value >= line.spent
            ? t.rich('leftAfter', { amount: () => <MoneyText amount={value - line.spent} className="font-semibold text-text" /> })
            : t.rich('overAfter', { amount: () => <MoneyText amount={line.spent - value} className="font-semibold text-danger" /> })}
        </p>
        <button type="button" role="switch" aria-checked={fixed} onClick={() => setFixed(!fixed)} className="flex min-h-11 w-full items-center justify-between gap-3 text-left">
          <span className="flex flex-col">
            <span className="text-sm font-medium">{t('fixed')}</span>
            <span className="text-xs text-muted">{t('fixedHelp')}</span>
          </span>
          <span aria-hidden="true" className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${fixed ? 'bg-accent' : 'bg-border'}`}>
            <span className={`absolute top-0.5 size-6 rounded-full bg-white shadow transition-all ${fixed ? 'left-[22px]' : 'left-0.5'}`} />
          </span>
        </button>
        {fixed && value === 0 && <p className="text-xs text-warn">{t('fixedNoAmount')}</p>}
        {save.isError && <p role="alert" className="text-sm text-danger">{t('error')}</p>}
        <button type="button" disabled={!canSave} onClick={submit} className="min-h-11 rounded-xl bg-accent py-3 text-base font-semibold text-on-accent disabled:opacity-40">
          {save.isPending ? t('saving') : t('confirm')}
        </button>
      </div>
    </Sheet>
  )
}
