'use client'
import { useRef, useState } from 'react'
import { useTranslations } from 'next-intl'
import { CURRENCIES } from '@/domain/money'
import { rebalanceFixedPayment } from '@/domain/debts'
import { localToday } from '@/domain/period'
import type { Transaction } from '@/domain/types'
import { useFinanceData, useFinanceMutation } from '@/data/use-finance'
import { AmountInput } from '@/ui/components/AmountInput'
import { AntField } from '@/ui/components/AntField'
import { Sheet } from '@/ui/components/Sheet'

export function EditSheet({ tx, onClose }: { tx: Transaction; onClose: () => void }) {
  const t = useTranslations('movements')
  const { data } = useFinanceData()
  const [amount, setAmount] = useState(tx.amount)
  const [date, setDate] = useState(tx.date)
  const [note, setNote] = useState(tx.note ?? '')
  const [categoryId, setCategoryId] = useState(tx.kind === 'gasto' ? tx.categoryId : '')
  const [antTypeId, setAntTypeId] = useState<string | null>(tx.kind === 'gasto' ? (tx.antTypeId ?? null) : null)
  const [ant, setAnt] = useState(tx.kind === 'gasto' && !!tx.antTypeId)
  const [incomeTypeId, setIncomeTypeId] = useState(tx.kind === 'ingreso' ? tx.incomeTypeId : '')
  const [confirming, setConfirming] = useState(false)
  const busy = useRef(false)
  const update = useFinanceMutation((repo, next: Transaction) => repo.updateTransaction(next))
  const remove = useFinanceMutation((repo, id: string) => repo.removeTransaction(id))
  if (!data) return null

  const decimals = CURRENCIES[data.profile.currency].decimals
  const pending = update.isPending || remove.isPending
  const today = localToday()
  // Un ingreso no puede pasar a una fecha futura (no contaría en Por asignar hasta ese día).
  const futureIncome = tx.kind === 'ingreso' && date > today && date !== tx.date
  const canSave = amount > 0 && !!date && !pending && !futureIncome && (tx.kind !== 'gasto' || (!!categoryId && (!ant || !!antTypeId))) && (tx.kind !== 'ingreso' || !!incomeTypeId)
  const hasNote = tx.kind !== 'saldo_inicial'

  const run = async (action: () => Promise<unknown>) => {
    if (busy.current) return
    busy.current = true
    try {
      await action()
      onClose()
    } catch {
      // el error se muestra con isError
    } finally {
      busy.current = false
    }
  }

  const save = () => {
    if (!canSave) return
    const noteValue = note.trim() || null
    const base = { ...tx, amount, date, note: hasNote ? noteValue : tx.note }
    const next: Transaction = tx.kind === 'gasto' ? { ...base, kind: 'gasto', categoryId, antTypeId: ant ? antTypeId : null } as Transaction : tx.kind === 'ingreso' ? { ...base, kind: 'ingreso', incomeTypeId } as Transaction : tx.kind === 'pago_fijo' ? rebalanceFixedPayment({ ...tx, date, note: noteValue }, amount, !!data.fixedPayments.find((f) => f.id === tx.fixedPaymentId)?.debtId) : (base as Transaction)
    return run(() => update.mutateAsync(next))
  }

  const field = 'rounded-xl border border-border bg-bg px-3 py-2 text-sm text-text min-h-11'

  return (
    <Sheet title={t('editTitle')} onClose={onClose}>
      <div className="flex flex-col gap-3">
        <label className="flex items-center justify-between gap-3 text-sm">
          {t('amount')}
          <AmountInput value={amount} onChange={setAmount} label={t('amount')} decimals={decimals} />
        </label>
        {tx.kind === 'gasto' && (
          <label className="flex flex-col gap-1 text-xs text-muted">
            {t('category')}
            <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className={field}>
              {data.categories.filter((c) => !c.archived || c.id === categoryId).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
        )}
        {tx.kind === 'gasto' && (
          <AntField
            types={data.antTypes}
            on={ant}
            value={antTypeId}
            onToggle={(on) => {
              setAnt(on)
              if (!on) setAntTypeId(null)
            }}
            onChange={setAntTypeId}
          />
        )}
        {tx.kind === 'ingreso' && (
          <label className="flex flex-col gap-1 text-xs text-muted">
            {t('incomeType')}
            <select value={incomeTypeId} onChange={(e) => setIncomeTypeId(e.target.value)} className={field}>
              {data.incomeTypes.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
            </select>
          </label>
        )}
        <label className="flex flex-col gap-1 text-xs text-muted">
          {t('date')}
          <input type="date" value={date} max={tx.kind === 'ingreso' ? today : undefined} onChange={(e) => setDate(e.target.value)} className={field} />
        </label>
        {hasNote && (
          <label className="flex flex-col gap-1 text-xs text-muted">
            {t('note')}
            <input type="text" value={note} onChange={(e) => setNote(e.target.value)} className={field} />
          </label>
        )}

        {futureIncome && <p role="alert" className="text-sm text-danger">{t('futureIncome')}</p>}
        {(update.isError || remove.isError) && <p role="alert" className="text-sm text-danger">{t('error')}</p>}

        {confirming ? (
          <div className="flex flex-col gap-2">
            <p className="text-sm font-medium">{t('deleteAsk')}</p>
            <div className="flex gap-2">
              <button type="button" onClick={() => { remove.reset(); update.reset(); setConfirming(false) }} className="min-h-11 flex-1 rounded-xl border border-border text-sm font-medium">{t('cancel')}</button>
              <button type="button" disabled={pending} onClick={() => run(() => remove.mutateAsync(tx.id))} className="min-h-11 flex-1 rounded-xl bg-danger text-sm font-semibold text-on-danger disabled:opacity-40">
                {remove.isPending ? t('deleting') : t('deleteConfirm')}
              </button>
            </div>
          </div>
        ) : (
          <div className="flex gap-2">
            <button type="button" disabled={pending} onClick={() => setConfirming(true)} className="min-h-11 rounded-xl border border-border px-4 text-sm font-medium text-danger disabled:opacity-40">{t('delete')}</button>
            <button type="button" disabled={!canSave} onClick={save} className="min-h-11 flex-1 rounded-xl bg-accent text-base font-semibold text-on-accent disabled:opacity-40">
              {update.isPending ? t('saving') : t('save')}
            </button>
          </div>
        )}
      </div>
    </Sheet>
  )
}
