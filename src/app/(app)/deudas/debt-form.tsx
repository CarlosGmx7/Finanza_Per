'use client'
import { useRef, useState } from 'react'
import { useTranslations } from 'next-intl'
import { toMonthlyRate } from '@/domain/debts'
import { CURRENCIES } from '@/domain/money'
import { localToday } from '@/domain/period'
import type { Debt } from '@/domain/types'
import { useFinanceData, useFinanceMutation } from '@/data/use-finance'
import { OTHER_CATEGORY_ICON } from '@/data/defaults'
import { AmountInput } from '@/ui/components/AmountInput'
import { Sheet } from '@/ui/components/Sheet'

type Kind = 'EA' | 'mensual'

const ratePctText = (monthlyRate: number) => String(Number((monthlyRate * 100).toFixed(4))).replace('.', ',')
const parsePct = (s: string) => Number(s.trim().replace(',', '.'))

/** Alta y edición de una deuda. Al editar, la tasa se muestra como mensual y el saldo se corrige con "Ajustar saldo". */
export function DebtForm({ initial, onClose }: { initial: Debt | null; onClose: () => void }) {
  const t = useTranslations('debts')
  const { data } = useFinanceData()
  const initialRateText = initial ? ratePctText(initial.monthlyRate) : ''
  const [name, setName] = useState(initial?.name ?? '')
  const [lender, setLender] = useState(initial?.lender ?? '')
  const [balance, setBalance] = useState(0)
  const [rate, setRate] = useState(initialRateText)
  const [kind, setKind] = useState<Kind>(initial ? 'mensual' : 'EA')
  const [installment, setInstallment] = useState(initial?.installment ?? 0)
  const [day, setDay] = useState(String(initial?.paymentDay ?? ''))
  const [link, setLink] = useState(true)
  const busy = useRef(false)
  // Pasos ya escritos: un reintento tras un fallo parcial no duplica la deuda.
  const savedDebt = useRef<Debt | null>(null)
  const fixedDone = useRef(false)
  const linkedSynced = useRef(false)
  const save = useFinanceMutation(async (repo, args: { debt: Omit<Debt, 'id'> & { id?: string }; prevName?: string; fixed: { categoryId: string } | null }) => {
    if (!savedDebt.current) savedDebt.current = await repo.upsertDebt(args.debt)
    if (!linkedSynced.current) {
      const linked = args.debt.id ? data?.fixedPayments.find((f) => f.debtId === args.debt.id) : undefined
      if (linked) {
        // Cuota y día siempre siguen a la deuda; el nombre solo si se renombró la deuda (respeta un nombre propio del fijo).
        const next = {
          ...linked,
          amount: args.debt.installment,
          dayOfMonth: args.debt.paymentDay,
          name: args.prevName !== undefined && args.prevName !== args.debt.name ? args.debt.name : linked.name,
        }
        if (next.amount !== linked.amount || next.dayOfMonth !== linked.dayOfMonth || next.name !== linked.name) await repo.upsertFixedPayment(next)
      }
      linkedSynced.current = true
    }
    if (args.fixed && !fixedDone.current) {
      const d = savedDebt.current
      await repo.upsertFixedPayment({ name: d.name, amount: d.installment, dayOfMonth: d.paymentDay, categoryId: args.fixed.categoryId, debtId: d.id, active: true })
      fixedDone.current = true
    }
  })
  if (!data) return null

  const decimals = CURRENCIES[data.profile.currency].decimals
  const active = data.categories.filter((c) => !c.archived)
  // Categoría del pago fijo ligado: la "Otros" sembrada por defecto (se reconoce por su ícono, aunque la renombren).
  const linkCategory = (active.find((c) => c.icon === OTHER_CATEGORY_ICON) ?? active.find((c) => c.name === 'Otros') ?? active[0])?.id
  const rateNum = parsePct(rate)
  const dayNum = Number(day)
  const canSave =
    name.trim() !== '' && (initial !== null || balance > 0) && rate.trim() !== '' && Number.isFinite(rateNum) && rateNum >= 0 &&
    installment > 0 && Number.isInteger(dayNum) && dayNum >= 1 && dayNum <= 31 && !save.isPending
  const field = 'min-h-11 rounded-xl border border-border bg-bg px-3 py-2 text-sm text-text'

  const submit = async () => {
    if (!canSave || busy.current) return
    busy.current = true
    const unchanged = initial !== null && rate === initialRateText && kind === 'mensual'
    const monthlyRate = unchanged ? initial.monthlyRate : toMonthlyRate(rateNum / 100, kind)
    const debt = initial
      ? { ...initial, name: name.trim(), lender: lender.trim() || null, monthlyRate, installment, paymentDay: dayNum }
      : { name: name.trim(), lender: lender.trim() || null, monthlyRate, installment, paymentDay: dayNum, startDate: localToday(), startingBalance: balance }
    try {
      await save.mutateAsync({ debt, prevName: initial?.name, fixed: !initial && link && linkCategory ? { categoryId: linkCategory } : null })
      onClose()
    } catch {
      // el error se muestra con save.isError
    } finally {
      busy.current = false
    }
  }

  return (
    <Sheet title={initial ? t('editTitle') : t('newTitle')} onClose={onClose}>
      <div className="flex flex-col gap-3">
        <label className="flex flex-col gap-1 text-xs text-muted">
          {t('name')}
          <input type="text" value={name} placeholder={t('namePlaceholder')} onChange={(e) => setName(e.target.value)} className={field} />
        </label>
        <label className="flex flex-col gap-1 text-xs text-muted">
          {t('lender')}
          <input type="text" value={lender} onChange={(e) => setLender(e.target.value)} className={field} />
        </label>
        {!initial && (
          <label className="flex items-center justify-between gap-3 text-sm">
            {t('currentBalance')}
            <AmountInput value={balance} onChange={setBalance} label={t('currentBalance')} decimals={decimals} />
          </label>
        )}
        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1 text-xs text-muted">
            {t('rate')}
            <input type="text" inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value.replace(/[^\d.,]/g, ''))} className={field} />
          </label>
          <label className="flex flex-col gap-1 text-xs text-muted">
            {t('rateKind')}
            <select value={kind} onChange={(e) => setKind(e.target.value as Kind)} className={field}>
              <option value="EA">{t('rateEA')}</option>
              <option value="mensual">{t('rateMonthly')}</option>
            </select>
          </label>
        </div>
        <label className="flex items-center justify-between gap-3 text-sm">
          {t('installment')}
          <AmountInput value={installment} onChange={setInstallment} label={t('installment')} decimals={decimals} />
        </label>
        <label className="flex flex-col gap-1 text-xs text-muted">
          {t('paymentDay')}
          <input type="number" inputMode="numeric" min={1} max={31} value={day} onChange={(e) => setDay(e.target.value)} className={field} />
        </label>
        {!initial && linkCategory && (
          <label className="flex min-h-11 items-start gap-2 text-sm">
            <input type="checkbox" checked={link} onChange={(e) => setLink(e.target.checked)} className="mt-1 size-4" />
            <span>
              {t('linkFixed')}
              <span className="block text-xs text-muted">{t('linkFixedHint')}</span>
            </span>
          </label>
        )}
        {save.isError && <p role="alert" className="text-sm text-danger">{t('error')}</p>}
        <button type="button" disabled={!canSave} onClick={submit} className="min-h-11 rounded-xl bg-accent text-base font-semibold text-on-accent disabled:opacity-40">
          {save.isPending ? t('saving') : t('save')}
        </button>
      </div>
    </Sheet>
  )
}
