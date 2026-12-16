'use client'
import { useRef, useState } from 'react'
import { useTranslations } from 'next-intl'
import { ChevronDown, Plus } from 'lucide-react'
import { CURRENCIES } from '@/domain/money'
import type { FixedPayment } from '@/domain/types'
import { useFinanceData, useFinanceMutation } from '@/data/use-finance'
import type { New } from '@/data/repo'
import { CATEGORY_COLORS } from '@/ui/icons/palette'
import { AmountInput } from '@/ui/components/AmountInput'
import { CategoryChip } from '@/ui/components/CategoryChip'
import { Card } from '@/ui/components/Card'
import { MoneyText } from '@/ui/components/MoneyText'
import { Sheet } from '@/ui/components/Sheet'
import { PageHeader } from '@/ui/components/PageHeader'

type Draft = New<FixedPayment> & { id?: string }

function FixedForm({ initial, onClose }: { initial: FixedPayment | null; onClose: () => void }) {
  const t = useTranslations('fixedPayments')
  const { data } = useFinanceData()
  const [name, setName] = useState(initial?.name ?? '')
  const [amount, setAmount] = useState(initial?.amount ?? 0)
  const [day, setDay] = useState(String(initial?.dayOfMonth ?? ''))
  const [categoryId, setCategoryId] = useState(initial?.categoryId ?? '')
  const [debtId, setDebtId] = useState(initial?.debtId ?? '')
  const [subscription, setSubscription] = useState(!!initial?.subscription)
  const [confirming, setConfirming] = useState(false)
  const busy = useRef(false)
  const save = useFinanceMutation((repo, f: Draft) => repo.upsertFixedPayment(f))
  const remove = useFinanceMutation((repo, id: string) => repo.removeFixedPayment(id))
  if (!data) return null

  const decimals = CURRENCIES[data.profile.currency].decimals
  const dayNum = Number(day)
  const pending = save.isPending || remove.isPending
  const canSave = name.trim() !== '' && amount > 0 && Number.isInteger(dayNum) && dayNum >= 1 && dayNum <= 31 && !!categoryId && !pending
  const field = 'rounded-xl border border-border bg-bg px-3 py-2 text-sm text-text min-h-11'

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

  const submit = () => {
    if (!canSave) return
    return run(() => save.mutateAsync({ ...(initial ? { id: initial.id } : {}), name: name.trim(), amount, dayOfMonth: dayNum, categoryId, debtId: debtId || null, active: initial?.active ?? true, subscription }))
  }

  return (
    <Sheet title={initial ? t('editTitle') : t('newTitle')} onClose={onClose}>
      <div className="flex flex-col gap-3">
        <label className="flex flex-col gap-1 text-xs text-muted">
          {t('name')}
          <input type="text" value={name} placeholder={t('namePlaceholder')} onChange={(e) => setName(e.target.value)} className={field} />
        </label>
        <label className="flex items-center justify-between gap-3 text-sm">
          {t('amount')}
          <AmountInput value={amount} onChange={setAmount} label={t('amount')} decimals={decimals} />
        </label>
        <label className="flex flex-col gap-1 text-xs text-muted">
          {t('day')}
          <input type="number" inputMode="numeric" min={1} max={31} value={day} onChange={(e) => setDay(e.target.value)} className={field} />
          <span>{t('dayHint')}</span>
        </label>
        <div role="group" aria-label={t('category')} className="flex flex-col gap-1 text-xs text-muted">
          {t('category')}
          <div className="flex flex-wrap gap-2">
            {data.categories.filter((c) => !c.archived || c.id === categoryId).map((c) => {
              const dark = CATEGORY_COLORS.find((x) => x.light === c.color)?.dark ?? c.color
              return (
                <button key={c.id} type="button" aria-pressed={categoryId === c.id} onClick={() => setCategoryId(c.id)} className={`flex min-h-11 items-center gap-2 rounded-full border px-2 pr-3 text-sm text-text ${categoryId === c.id ? 'border-accent bg-accent/10' : 'border-border'}`}>
                  <CategoryChip icon={c.icon} color={c.color} darkColor={dark} />
                  {c.name}
                </button>
              )
            })}
          </div>
        </div>
        <label className="flex flex-col gap-1 text-xs text-muted">
          {t('debt')}
          <select value={debtId} onChange={(e) => setDebtId(e.target.value)} className={field}>
            <option value="">{t('noDebt')}</option>
            {data.debts.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </label>

        <button type="button" role="switch" aria-checked={subscription} onClick={() => setSubscription(!subscription)} className="flex min-h-11 w-full items-center justify-between gap-3 text-left">
          <span className="flex flex-col">
            <span className="text-sm font-medium">{t('subscription')}</span>
            <span className="text-xs text-muted">{t('subscriptionHelp')}</span>
          </span>
          <span aria-hidden="true" className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${subscription ? 'bg-accent' : 'bg-border'}`}>
            <span className={`absolute top-0.5 size-6 rounded-full bg-white shadow transition-all ${subscription ? 'left-[22px]' : 'left-0.5'}`} />
          </span>
        </button>

        {(save.isError || remove.isError) && <p role="alert" className="text-sm text-danger">{t('error')}</p>}

        {confirming ? (
          <div className="flex flex-col gap-2">
            <p className="text-sm font-medium">{t('deactivateAsk')}</p>
            <div className="flex gap-2">
              <button type="button" onClick={() => setConfirming(false)} className="min-h-11 flex-1 rounded-xl border border-border text-sm font-medium">{t('cancel')}</button>
              <button type="button" disabled={pending} onClick={() => run(() => remove.mutateAsync(initial!.id))} className="min-h-11 flex-1 rounded-xl bg-danger text-sm font-semibold text-on-danger disabled:opacity-40">{t('deactivateConfirm')}</button>
            </div>
          </div>
        ) : (
          <div className="flex gap-2">
            {initial?.active && (
              <button type="button" disabled={pending} onClick={() => setConfirming(true)} className="min-h-11 rounded-xl border border-border px-4 text-sm font-medium text-danger disabled:opacity-40">{t('deactivate')}</button>
            )}
            <button type="button" disabled={!canSave} onClick={submit} className="min-h-11 flex-1 rounded-xl bg-accent text-base font-semibold text-on-accent disabled:opacity-40">
              {save.isPending ? t('saving') : t('save')}
            </button>
          </div>
        )}
      </div>
    </Sheet>
  )
}

export default function PagosFijosPage() {
  const t = useTranslations('fixedPayments')
  const { data } = useFinanceData()
  const [editing, setEditing] = useState<FixedPayment | 'new' | null>(null)
  const [showInactive, setShowInactive] = useState(false)
  const reactivate = useFinanceMutation((repo, f: FixedPayment) => repo.upsertFixedPayment({ ...f, active: true }))
  if (!data) return null

  const active = data.fixedPayments.filter((f) => f.active)
  const inactive = data.fixedPayments.filter((f) => !f.active)
  const row = (f: FixedPayment, button: React.ReactNode) => (
    <li key={f.id} data-testid={`fixedpay-${f.name}`} className="flex items-center justify-between gap-3">
      {button}
    </li>
  )

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-4 pb-4 md:px-8">
      <PageHeader
        title={t('title')}
        actions={
      <button type="button" onClick={() => setEditing('new')} className="flex min-h-11 items-center gap-1 rounded-xl bg-accent px-4 text-sm font-semibold text-on-accent">
        <Plus size={16} aria-hidden="true" />
        {t('add')}
      </button>
        }
      >

      <Card>
        {active.length === 0 ? (
          <p className="text-sm text-muted">{t('empty')}</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {active.map((f) => row(f, (
              <button type="button" onClick={() => setEditing(f)} className="flex min-h-11 w-full items-center justify-between gap-3 text-left">
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium">{f.name}</span>
                  <span className="block text-xs text-muted">{t('everyMonth', { day: f.dayOfMonth })}</span>
                </span>
                <MoneyText amount={f.amount} className="text-sm font-medium" />
              </button>
            )))}
          </ul>
        )}
      </Card>

      {inactive.length > 0 && (
        <section>
          <button type="button" aria-expanded={showInactive} onClick={() => setShowInactive((v) => !v)} className="flex min-h-11 items-center gap-1 px-1 text-sm font-semibold text-muted">
            <ChevronDown size={16} aria-hidden="true" className={showInactive ? '' : '-rotate-90'} />
            {t('inactive')} ({inactive.length})
          </button>
          {showInactive && (
            <Card>
              <ul className="flex flex-col gap-3">
                {inactive.map((f) => row(f, (
                  <>
                    <span className="min-w-0 truncate text-sm text-muted">{f.name}</span>
                    <button type="button" disabled={reactivate.isPending} onClick={() => reactivate.mutate(f)} className="min-h-11 rounded-lg px-3 text-sm font-medium text-accent-text disabled:opacity-40">{t('reactivate')}</button>
                  </>
                )))}
              </ul>
            </Card>
          )}
        </section>
      )}

      {editing && <FixedForm initial={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
      </PageHeader>
    </main>
  )
}
