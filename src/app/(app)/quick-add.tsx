'use client'
import { useRef, useState, type ReactNode } from 'react'
import { useTranslations } from 'next-intl'
import { CURRENCIES, formatMoney, keypadPress, keypadToMoney, type KeypadKey } from '@/domain/money'
import { localToday } from '@/domain/period'
import { useFinanceData, useFinanceMutation } from '@/data/use-finance'
import { CATEGORY_COLORS } from '@/ui/icons/palette'
import { CategoryChip } from '@/ui/components/CategoryChip'
import { AntField } from '@/ui/components/AntField'
import { Keypad } from '@/ui/components/Keypad'
import { Sheet } from '@/ui/components/Sheet'
import { useDistribute } from './distribute-context'
import type { QuickAddKind } from './quick-add-context'
import { FixedForm } from './fixed-form'

export function QuickAddSheet({ initialKind, initialAnt = false, onClose }: { initialKind: QuickAddKind; initialAnt?: boolean; onClose: () => void }) {
  const t = useTranslations('quickAdd')
  const { data } = useFinanceData()
  const distribute = useDistribute()
  const [kind, setKind] = useState<QuickAddKind>(initialKind)
  const [digits, setDigits] = useState('')
  const [categoryId, setCategoryId] = useState<string | null>(null)
  const [ant, setAnt] = useState(initialAnt)
  const [antTypeId, setAntTypeId] = useState<string | null>(null)
  const [incomeTypeId, setIncomeTypeId] = useState<string | null>(null)
  const [date, setDate] = useState(localToday())
  const [note, setNote] = useState('')
  // Desde el + también se crea un pago fijo o una suscripción (abre su formulario en lugar de este panel).
  const [newFixed, setNewFixed] = useState<'fijo' | 'sub' | null>(null)
  const submitting = useRef(false)
  const save = useFinanceMutation((repo, tx: Parameters<typeof repo.addTransaction>[0]) => repo.addTransaction(tx))

  if (!data) return null
  // Al cerrarlo sin guardar se vuelve a este menú (con lo que ya estaba escrito); al guardar se cierra todo.
  if (newFixed) return <FixedForm initial={null} subscription={newFixed === 'sub'} onClose={onClose} onBack={() => setNewFixed(null)} />
  const { currency, locale } = data.profile
  const decimals = CURRENCIES[currency].decimals
  const amount = keypadToMoney(digits, decimals)
  const categories = data.categories.filter((c) => !c.archived).sort((a, b) => a.sortOrder - b.sortOrder)
  const chosen = kind === 'gasto' ? categoryId : incomeTypeId
  const today = localToday()
  // Un ingreso con fecha futura no se puede repartir todavía: se registra el día que llega.
  const futureIncome = kind === 'ingreso' && date > today
  const antOn = kind === 'gasto' && ant
  const canSave = amount > 0 && !!chosen && (!antOn || !!antTypeId) && !!date && !futureIncome && !save.isPending

  const submit = async () => {
    if (!canSave || submitting.current) return
    submitting.current = true
    const noteValue = note.trim() || null
    try {
      if (kind === 'gasto') {
        await save.mutateAsync({ kind: 'gasto', date, amount, categoryId: categoryId!, antTypeId: antOn ? antTypeId : null, note: noteValue })
        onClose()
      } else {
        await save.mutateAsync({ kind: 'ingreso', date, amount, incomeTypeId: incomeTypeId!, note: noteValue })
        const type = data.incomeTypes.find((i) => i.id === incomeTypeId)
        onClose()
        distribute.open({ amount, isExtra: type?.isExtra ?? false })
      }
    } catch {
      // el error se muestra con save.isError
    } finally {
      submitting.current = false
    }
  }

  const toggle = (k: QuickAddKind, label: string) => (
    <button
      type="button"
      aria-pressed={kind === k}
      onClick={() => {
        if (k === kind) return
        setKind(k)
        setAnt(false)
        setAntTypeId(null)
      }}
      className={`flex-1 rounded-lg py-2 text-sm font-medium ${kind === k ? 'bg-card text-text shadow-[var(--shadow-card)]' : 'text-muted'}`}
    >
      {label}
    </button>
  )
  const chip = (id: string, selected: boolean, onPick: () => void, label: string, icon?: ReactNode) => (
    <button
      key={id}
      type="button"
      aria-pressed={selected}
      onClick={onPick}
      className={`flex items-center gap-2 min-h-11 rounded-full border px-3 py-1.5 text-sm ${selected ? 'border-accent bg-accent/10 font-semibold' : 'border-border'}`}
    >
      {icon}
      {label}
    </button>
  )

  return (
    <Sheet title={t('title')} onClose={onClose}>
      <div className="flex flex-col gap-3">
        <div role="group" aria-label={t('kind')} className="flex gap-1 rounded-xl bg-bg p-1">
          {toggle('gasto', t('expense'))}
          {toggle('ingreso', t('income'))}
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => setNewFixed('fijo')} className="min-h-11 flex-1 rounded-xl border border-border px-3 text-sm font-medium">
            {t('newFixed')}
          </button>
          <button type="button" onClick={() => setNewFixed('sub')} className="min-h-11 flex-1 rounded-xl border border-border px-3 text-sm font-medium">
            {t('newSubscription')}
          </button>
        </div>

        <p data-testid="quick-amount" aria-label={t('amount')} className="num py-1 text-center text-4xl font-semibold">
          {formatMoney(amount, currency, locale)}
        </p>

        <Keypad decimals={decimals} onKey={(k: KeypadKey) => setDigits((s) => keypadPress(s, k, decimals))} />

        <div role="group" aria-label={kind === 'gasto' ? t('categories') : t('incomeTypes')} className="flex flex-wrap gap-2">
          {kind === 'gasto'
            ? categories.map((c) => {
                const dark = CATEGORY_COLORS.find((x) => x.light === c.color)?.dark ?? c.color
                return chip(c.id, categoryId === c.id, () => setCategoryId(c.id), c.name, <CategoryChip icon={c.icon} color={c.color} darkColor={dark} />)
              })
            : data.incomeTypes.map((i) => chip(i.id, incomeTypeId === i.id, () => setIncomeTypeId(i.id), i.name))}
        </div>

        {kind === 'gasto' && (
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

        <div className="flex gap-2">
          <label className="flex flex-1 flex-col gap-1 text-xs text-muted">
            {t('date')}
            <input type="date" value={date} max={kind === 'ingreso' ? today : undefined} onChange={(e) => setDate(e.target.value)} className="rounded-xl border border-border bg-bg px-3 py-2 text-sm text-text" />
          </label>
          <label className="flex flex-[2] flex-col gap-1 text-xs text-muted">
            {t('note')}
            <input type="text" value={note} onChange={(e) => setNote(e.target.value)} className="rounded-xl border border-border bg-bg px-3 py-2 text-sm text-text" />
          </label>
        </div>

        {futureIncome && <p role="alert" className="text-sm text-danger">{t('futureIncome')}</p>}
        {save.isError && <p role="alert" className="text-sm text-danger">{t('error')}</p>}
        <button type="button" disabled={!canSave} onClick={submit} className="rounded-xl bg-accent py-3 text-base font-semibold text-on-accent disabled:opacity-40">
          {save.isPending ? t('saving') : t('save')}
        </button>
      </div>
    </Sheet>
  )
}
