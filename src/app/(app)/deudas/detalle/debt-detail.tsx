'use client'
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { ArrowLeft } from 'lucide-react'
import { debtBalance, remainingInstallments, simulateExtraPayment } from '@/domain/debts'
import { CURRENCIES } from '@/domain/money'
import { localToday } from '@/domain/period'
import type { Debt, Money } from '@/domain/types'
import { useBudget, useFinanceData, useFinanceMutation } from '@/data/use-finance'
import { writeAbono, type AbonoPlan, type AbonoStep } from '@/data/abono'
import { AmountInput } from '@/ui/components/AmountInput'
import { Card } from '@/ui/components/Card'
import { MoneyText } from '@/ui/components/MoneyText'
import { ProgressBar } from '@/ui/components/ProgressBar'
import { Sheet } from '@/ui/components/Sheet'
import { PageHeader } from '@/ui/components/PageHeader'
import { useMoney } from '@/ui/use-money'
import { DebtForm } from '../debt-form'

type Mode = 'plazo' | 'cuota'

function PayExtraSheet({ debt, balance, onClose }: { debt: Debt; balance: Money; onClose: () => void }) {
  const t = useTranslations('debts')
  const { data } = useFinanceData()
  const budget = useBudget()
  const money = useMoney()
  const [amount, setAmount] = useState(0)
  const [mode, setMode] = useState<Mode>('plazo')
  const busy = useRef(false)
  const doneRef = useRef<Record<AbonoStep, boolean>>({ abono: false, debt: false, close: false })
  const planRef = useRef<AbonoPlan | null>(null)
  const simSnap = useRef<ReturnType<typeof simulateExtraPayment>>(null)
  const [partial, setPartial] = useState(false)
  const save = useFinanceMutation((repo, args: { plan: AbonoPlan }) =>
    writeAbono(repo, {
      debt,
      linked: data?.fixedPayments.find((f) => f.debtId === debt.id),
      plan: args.plan,
      date: localToday(),
      isDone: (s) => doneRef.current[s],
      markDone: (s) => { doneRef.current = { ...doneRef.current, [s]: true }; setPartial(true) },
    }),
  )
  if (!data) return null
  const decimals = CURRENCIES[data.profile.currency].decimals
  const written = doneRef.current.abono
  const invalid = !written && amount > balance
  // Tras escribir el abono se muestra el plan congelado, no un cálculo sobre el saldo ya descontado.
  const sim = written ? simSnap.current : amount > 0 && !invalid ? simulateExtraPayment(balance, debt.monthlyRate, debt.installment, amount) : null
  if (!written) simSnap.current = sim
  const canConfirm = (written || (amount > 0 && !invalid)) && !save.isPending
  // Aviso, no bloqueo: el abono sale de Por asignar y puede dejarlo en negativo.
  const overAvailable = !written && !!budget && amount > 0 && amount > budget.porAsignar

  const confirm = async () => {
    if (!canConfirm || busy.current) return
    busy.current = true
    // El plan se congela cuando el abono ya se escribió; antes, lo que se ve es lo que se escribe.
    if (!doneRef.current.abono) planRef.current = { amount, installment: mode === 'cuota' && sim ? sim.cuota.newInstallment : null, mode, closes: amount >= balance }
    try {
      await save.mutateAsync({ plan: planRef.current! })
      onClose()
    } catch {
      // el error se muestra con save.isError
    } finally {
      busy.current = false
    }
  }

  const modeBtn = (m: Mode, label: string) => (
    <button type="button" aria-pressed={mode === m} onClick={() => setMode(m)} className={`min-h-11 flex-1 rounded-lg px-3 text-sm font-medium ${mode === m ? 'bg-card text-text shadow-[var(--shadow-card)]' : 'text-muted'}`}>
      {label}
    </button>
  )

  return (
    <Sheet title={t('payExtraTitle')} onClose={onClose}>
      <div className="flex flex-col gap-3">
        <label className="flex items-center justify-between gap-3 text-sm">
          {t('payAmount')}
          <AmountInput value={amount} onChange={setAmount} label={t('payAmount')} decimals={decimals} />
        </label>
        <div role="group" aria-label={t('modeLabel')} className="flex gap-1 rounded-xl bg-bg p-1">
          {modeBtn('plazo', t('modePlazo'))}
          {modeBtn('cuota', t('modeCuota'))}
        </div>
        {sim && (
          <p data-testid="pay-savings" className="text-sm text-accent-text">
            {mode === 'plazo'
              ? t('simPlazoResult', { n: sim.plazo.monthsSaved, amount: money(sim.plazo.interestSaved) })
              : t('simCuotaResult', { installment: money(sim.cuota.newInstallment), amount: money(sim.cuota.interestSaved) })}
          </p>
        )}
        <p className="text-xs text-muted">{t('payHint')}</p>
        {budget && !written && <p data-testid="pay-available" className="text-sm text-muted">{t('payAvailable', { amount: money(budget.porAsignar) })}</p>}
        {overAvailable && <p data-testid="pay-over" className="text-sm text-warn">{t('payOverAvailable')}</p>}
        {invalid && <p role="alert" className="text-sm text-danger">{t('payInvalid')}</p>}
        {save.isError && (
          <p role="alert" className="text-sm text-danger">
            {t('error')}
            {partial && ` ${t('payPartial')}`}
          </p>
        )}
        <button type="button" disabled={!canConfirm} onClick={confirm} className="min-h-11 rounded-xl bg-accent text-base font-semibold text-on-accent disabled:opacity-40">
          {save.isPending ? t('saving') : t('payConfirm')}
        </button>
      </div>
    </Sheet>
  )
}

function AdjustSheet({ debt, balance, onClose }: { debt: Debt; balance: Money; onClose: () => void }) {
  const t = useTranslations('debts')
  const { data } = useFinanceData()
  const [value, setValue] = useState(balance)
  const busy = useRef(false)
  const save = useFinanceMutation((repo, args: { balance: Money }) => repo.addDebtAdjustment({ debtId: debt.id, date: localToday(), balance: args.balance }))
  if (!data) return null
  const decimals = CURRENCIES[data.profile.currency].decimals

  const submit = async () => {
    if (busy.current || save.isPending) return
    busy.current = true
    try {
      await save.mutateAsync({ balance: value })
      onClose()
    } catch {
      // el error se muestra con save.isError
    } finally {
      busy.current = false
    }
  }

  return (
    <Sheet title={t('adjustTitle')} onClose={onClose}>
      <div className="flex flex-col gap-3">
        <p className="text-sm text-muted">{t('adjustHint')}</p>
        <label className="flex items-center justify-between gap-3 text-sm">
          {t('newBalance')}
          <AmountInput value={value} onChange={setValue} label={t('newBalance')} decimals={decimals} />
        </label>
        {save.isError && <p role="alert" className="text-sm text-danger">{t('error')}</p>}
        <button type="button" disabled={save.isPending} onClick={submit} className="min-h-11 rounded-xl bg-accent text-base font-semibold text-on-accent disabled:opacity-40">
          {save.isPending ? t('saving') : t('save')}
        </button>
      </div>
    </Sheet>
  )
}

export function DebtDetailPage() {
  const t = useTranslations('debts')
  const id = useSearchParams().get('id')
  const router = useRouter()
  const { data } = useFinanceData()
  const money = useMoney()
  const [sheet, setSheet] = useState<'edit' | 'pay' | 'adjust' | null>(null)
  const [simAmount, setSimAmount] = useState(0)
  const [confirming, setConfirming] = useState(false)
  const busy = useRef(false)
  const remove = useFinanceMutation((repo, debtId: string) => repo.removeDebt(debtId))
  const debt = data?.debts.find((d) => d.id === id)
  // Sin id o con una deuda que ya no existe (borrada, enlace viejo): de vuelta a la lista.
  const missing = !!data && !debt
  useEffect(() => {
    if (missing) router.replace('/deudas/')
  }, [missing, router])
  if (!data) return null

  const back = (
    <Link href="/deudas/" className="flex min-h-11 items-center gap-1 rounded-lg px-2 text-sm text-white">
      <ArrowLeft size={16} aria-hidden="true" />
      {t('back')}
    </Link>
  )
  if (!debt) return <main className="mx-auto flex w-full max-w-2xl flex-col gap-4 pb-4 md:px-8"><PageHeader title={t('title')} back={back}><Card><p className="text-sm text-muted">{t('notFound')}</p></Card></PageHeader></main>

  const decimals = CURRENCIES[data.profile.currency].decimals
  const balance = debtBalance(debt, data.transactions, data.debtAdjustments, data.fixedPayments)
  const progress = debt.startingBalance > 0 ? 1 - balance / debt.startingBalance : 1
  const remaining = remainingInstallments(balance, debt.monthlyRate, debt.installment)
  const sim = simAmount > 0 ? simulateExtraPayment(balance, debt.monthlyRate, debt.installment, simAmount) : null
  const ratePct = Number((debt.monthlyRate * 100).toFixed(4)).toLocaleString(data.profile.locale)
  const inUseError = remove.isError && /deuda_en_uso|foreign key|23503|violates/i.test(`${remove.error?.message ?? ''} ${(remove.error as { code?: string } | null)?.code ?? ''}`)

  const doRemove = async () => {
    if (busy.current || remove.isPending) return
    busy.current = true
    try {
      await remove.mutateAsync(debt.id)
      router.push('/deudas/')
    } catch {
      // el error se muestra con remove.isError
    } finally {
      busy.current = false
    }
  }

  const btn = 'min-h-11 flex-1 rounded-xl border border-border px-4 text-sm font-medium'

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-4 pb-4 md:px-8">
      <PageHeader title={debt.name} back={back}>
      <Card raised className="flex flex-col gap-3">
        <div className="flex items-start justify-between gap-3">
          <span className="min-w-0">
            {debt.lender && <p className="text-sm text-muted">{t('detailLender', { lender: debt.lender })}</p>}
          </span>
          <MoneyText amount={balance} data-testid="debt-balance" className="text-2xl font-semibold" />
        </div>
        <ProgressBar value={Math.min(1, Math.max(0, progress))} label={t('progress', { name: debt.name })} />
        {remaining === null ? (
          <p role="alert" className="text-sm text-danger">{t('noCover')}</p>
        ) : (
          <p className="text-sm text-muted">{remaining === 0 ? t('paidOff') : t('remaining', { n: remaining })}</p>
        )}
        <ul className="flex flex-col gap-1 text-sm text-muted">
          <li>{t('detailInstallment', { amount: money(debt.installment) })}</li>
          <li>{t('detailRate', { rate: ratePct })}</li>
          <li>{t('detailPayDay', { day: debt.paymentDay })}</li>
        </ul>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setSheet('pay')} className="min-h-11 flex-1 rounded-xl bg-accent px-4 text-sm font-semibold text-on-accent">{t('payExtra')}</button>
          <button type="button" onClick={() => setSheet('adjust')} className={btn}>{t('adjust')}</button>
          <button type="button" onClick={() => setSheet('edit')} className={btn}>{t('edit')}</button>
        </div>
      </Card>

      <Card className="flex flex-col gap-3">
        <h2 className="text-base font-semibold">{t('simTitle')}</h2>
        <label className="flex items-center justify-between gap-3 text-sm">
          {t('simLabel')}
          <AmountInput value={simAmount} onChange={setSimAmount} label={t('simLabel')} decimals={decimals} />
        </label>
        {sim && (
          <div className="flex flex-col gap-2">
            <p data-testid="sim-plazo" className="text-sm">
              <span className="font-medium">{t('simPlazo')}: </span>
              {t('simPlazoResult', { n: sim.plazo.monthsSaved, amount: money(sim.plazo.interestSaved) })}
            </p>
            <p data-testid="sim-cuota" className="text-sm">
              <span className="font-medium">{t('simCuota')}: </span>
              {t('simCuotaResult', { installment: money(sim.cuota.newInstallment), amount: money(sim.cuota.interestSaved) })}
            </p>
            <p className="text-xs text-muted">{t('simNote')}</p>
          </div>
        )}
      </Card>

      <section className="flex flex-col gap-2">
        {inUseError ? (
          <p role="alert" className="text-sm text-danger">{t('inUse')}</p>
        ) : remove.isError ? (
          <p role="alert" className="text-sm text-danger">{t('error')}</p>
        ) : null}
        {confirming ? (
          <div className="flex flex-col gap-2">
            <p className="text-sm font-medium">{t('deleteAsk')}</p>
            <div className="flex gap-2">
              <button type="button" onClick={() => setConfirming(false)} className={btn}>{t('cancel')}</button>
              <button type="button" disabled={remove.isPending} onClick={doRemove} className="min-h-11 flex-1 rounded-xl bg-danger text-sm font-semibold text-on-danger disabled:opacity-40">{t('deleteConfirm')}</button>
            </div>
          </div>
        ) : (
          <button type="button" onClick={() => setConfirming(true)} className="min-h-11 self-start rounded-xl px-4 text-sm font-medium text-danger">{t('delete')}</button>
        )}
      </section>

      {sheet === 'edit' && <DebtForm initial={debt} onClose={() => setSheet(null)} />}
      {sheet === 'pay' && <PayExtraSheet debt={debt} balance={balance} onClose={() => setSheet(null)} />}
      {sheet === 'adjust' && <AdjustSheet debt={debt} balance={balance} onClose={() => setSheet(null)} />}
      </PageHeader>
    </main>
  )
}
