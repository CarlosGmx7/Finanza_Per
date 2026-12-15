'use client'
import { useRef, useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { CURRENCIES } from '@/domain/money'
import { debtBalance, splitFixedPayment } from '@/domain/debts'
import { localToday } from '@/domain/period'
import type { FixedPayment, ISODate } from '@/domain/types'
import { useFinanceData, useFinanceMutation } from '@/data/use-finance'
import { AmountInput } from '@/ui/components/AmountInput'
import { Sheet } from '@/ui/components/Sheet'
import { monthLabel } from '@/ui/components/MonthSelector'

/** Confirma el pago de un fijo del periodo visto (`periodStart`); el monto parte del valor del fijo y es editable. */
export function PayFixedSheet({ fixed, periodStart, onClose }: { fixed: FixedPayment; periodStart: ISODate; onClose: () => void }) {
  const t = useTranslations('payFixed')
  const lang = useLocale()
  const { data } = useFinanceData()
  const [amount, setAmount] = useState(fixed.amount)
  const busy = useRef(false)
  const pay = useFinanceMutation((repo, tx: Parameters<typeof repo.addTransaction>[0]) => repo.addTransaction(tx))
  if (!data) return null

  const decimals = CURRENCIES[data.profile.currency].decimals
  const canSave = amount > 0 && !pay.isPending

  const confirm = async () => {
    if (!canSave || busy.current) return
    busy.current = true
    try {
      const debt = fixed.debtId ? data.debts.find((d) => d.id === fixed.debtId) : undefined
      const split = debt
        ? splitFixedPayment(debtBalance(debt, data.transactions, data.debtAdjustments, data.fixedPayments), debt.monthlyRate, amount)
        : { interest: 0, principal: 0 }
      await pay.mutateAsync({ kind: 'pago_fijo', date: localToday(), amount, fixedPaymentId: fixed.id, periodStart, note: null, ...split })
      onClose()
    } catch {
      // el error se muestra con isError
    } finally {
      busy.current = false
    }
  }

  return (
    <Sheet title={t('title', { name: fixed.name })} onClose={onClose}>
      <div className="flex flex-col gap-3">
        <p data-testid="pay-fixed-period" className="text-sm text-muted">{t('period', { month: monthLabel(periodStart, lang) })}</p>
        <label className="flex items-center justify-between gap-3 text-sm">
          {t('amount')}
          <AmountInput value={amount} onChange={setAmount} label={t('amount')} decimals={decimals} />
        </label>
        {pay.isError && <p role="alert" className="text-sm text-danger">{t('error')}</p>}
        <button type="button" disabled={!canSave} onClick={confirm} className="min-h-11 rounded-xl bg-accent text-base font-semibold text-on-accent disabled:opacity-40">
          {pay.isPending ? t('saving') : t('confirm')}
        </button>
      </div>
    </Sheet>
  )
}
