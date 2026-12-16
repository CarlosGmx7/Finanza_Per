'use client'
import { useRef, useState } from 'react'
import { useTranslations } from 'next-intl'
import { CURRENCIES, formatMoney } from '@/domain/money'
import { getPeriod, localToday } from '@/domain/period'
import type { Money } from '@/domain/types'
import { useBudget, useFinanceData, useFinanceMutation } from '@/data/use-finance'
import { AmountInput } from '@/ui/components/AmountInput'
import { MoneyText } from '@/ui/components/MoneyText'
import { Sheet } from '@/ui/components/Sheet'

/**
 * Edita el tope mensual de una categoría en el mes actual. Se guarda como un ajuste (la diferencia con el tope
 * actual): subirlo toma plata de lo libre y bajarlo la devuelve. Puede quedar por debajo de lo gastado.
 */
export function CapSheet({ categoryId, onClose }: { categoryId: string; onClose: () => void }) {
  const t = useTranslations('cap')
  const { data } = useFinanceData()
  const budget = useBudget()
  const line = budget?.categories.find((l) => l.categoryId === categoryId)
  const [value, setValue] = useState<Money>(line?.assigned ?? 0)
  const submitting = useRef(false)
  const save = useFinanceMutation((repo, a: Parameters<typeof repo.addAllocations>[0]) => repo.addAllocations(a))

  const category = data?.categories.find((c) => c.id === categoryId)
  if (!data || !budget || !line || !category) return null
  const { currency, locale, monthStartDay } = data.profile
  const decimals = CURRENCIES[currency].decimals
  const money = (m: Money) => formatMoney(m, currency, locale)
  const overNow = Math.max(line.spent - line.assigned, 0)
  // Lo más alto que se puede poner sin dejar lo libre en negativo (si ya te pasaste, subirlo hasta lo gastado no cuesta).
  const max = line.assigned + Math.max(budget.porAsignar, 0) + overNow
  const diff = value - line.assigned
  // Lo libre después: se descuenta la subida, y el exceso sobre el tope cambia con el tope nuevo.
  const freeAfter = budget.porAsignar - diff + overNow - Math.max(line.spent - value, 0)
  const tooMuch = diff > 0 && value > max
  const canSave = diff !== 0 && value >= 0 && !tooMuch && !save.isPending

  const submit = async () => {
    if (!canSave || submitting.current) return
    submitting.current = true
    const today = localToday()
    try {
      await save.mutateAsync([{ date: today, periodStart: getPeriod(today, monthStartDay).start, bucket: 'categoria', bucketId: categoryId, amount: diff }])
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
          <span className="text-xs text-muted">{t('max', { amount: money(max) })}</span>
          <AmountInput value={value} onChange={setValue} label={t('amount')} decimals={decimals} />
        </div>
        <p data-testid="cap-free-after" className="text-sm">
          {t.rich('freeAfter', { amount: () => <MoneyText amount={freeAfter} negativeRed className="font-semibold" /> })}
        </p>
        {tooMuch && <p role="alert" className="text-sm text-danger">{t('tooMuch')}</p>}
        {save.isError && <p role="alert" className="text-sm text-danger">{t('error')}</p>}
        <button type="button" disabled={!canSave} onClick={submit} className="min-h-11 rounded-xl bg-accent py-3 text-base font-semibold text-on-accent disabled:opacity-40">
          {save.isPending ? t('saving') : t('confirm')}
        </button>
      </div>
    </Sheet>
  )
}
