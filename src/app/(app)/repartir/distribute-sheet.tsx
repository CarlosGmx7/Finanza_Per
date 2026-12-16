'use client'
import { useMemo, useRef, useState } from 'react'
import { useTranslations } from 'next-intl'
import { buildDistributionDraft } from '@/domain/distribute'
import { debtBalance, simulateExtraPayment } from '@/domain/debts'
import { CURRENCIES, formatMoney } from '@/domain/money'
import { getPeriod, localToday, shiftPeriod } from '@/domain/period'
import type { Money } from '@/domain/types'
import { useBudget, useFinanceData, useFinanceMutation } from '@/data/use-finance'
import type { FinanceData, FinanceRepo } from '@/data/repo'
import { writeAbono, type AbonoPlan } from '@/data/abono'
import { AmountInput } from '@/ui/components/AmountInput'
import { Sheet } from '@/ui/components/Sheet'
import type { DistributeIncome } from '../distribute-context'

type Mode = 'plazo' | 'cuota'
const sum = (xs: Money[]) => xs.reduce((s, x) => s + x, 0)

export function DistributeSheet({ income, onClose }: { income?: DistributeIncome; onClose: () => void }) {
  const t = useTranslations('distributeSheet')
  const { data } = useFinanceData()
  const budget = useBudget()
  return (
    <Sheet title={t('title')} onClose={onClose}>
      {data && budget ? <DistributeForm data={data} snapshot={budget} income={income} onClose={onClose} /> : null}
    </Sheet>
  )
}

function DistributeForm({ data, snapshot, income, onClose }: { data: FinanceData; snapshot: NonNullable<ReturnType<typeof useBudget>>; income?: DistributeIncome; onClose: () => void }) {
  const t = useTranslations('distributeSheet')
  const { currency, locale, monthStartDay } = data.profile
  const decimals = CURRENCIES[currency].decimals
  const money = (m: Money) => formatMoney(m, currency, locale)
  const today = localToday()
  const period = getPeriod(today, monthStartDay)
  const prevPeriod = shiftPeriod(period, monthStartDay, -1)

  const debtInfo = useMemo(
    () => data.debts.map((debt) => ({ debt, balance: debtBalance(debt, data.transactions, data.debtAdjustments, data.fixedPayments) })),
    [data],
  )
  const categories = useMemo(() => data.categories.filter((c) => !c.archived).sort((a, b) => a.sortOrder - b.sortOrder), [data.categories])
  const prevAssigned = useMemo(() => {
    const m = new Map<string, Money>()
    for (const a of data.allocations) {
      if (a.bucket === 'categoria' && a.bucketId && a.periodStart === prevPeriod.start) m.set(a.bucketId, (m.get(a.bucketId) ?? 0) + a.amount)
    }
    return m
  }, [data.allocations, prevPeriod.start])

  // Borrador inicial: se calcula una sola vez; después el usuario manda.
  const [draft] = useState(() => {
    const sumIncome = (start: string, end: string) =>
      data.transactions.reduce((s, tx) => (tx.kind === 'ingreso' && tx.date >= start && tx.date < end ? s + tx.amount : s), 0)
    return buildDistributionDraft({
      snapshot,
      income: income ?? { amount: 0, isExtra: false },
      debts: debtInfo,
      profile: data.profile,
      incomeThisPeriod: sumIncome(period.start, period.end),
      incomePrevPeriod: sumIncome(prevPeriod.start, prevPeriod.end),
    })
  })

  const [fixed, setFixed] = useState<Record<string, Money>>(() => Object.fromEntries(draft.fixed.map((f) => [f.fixedPaymentId, f.amount])))
  const [debtAmount, setDebtAmount] = useState(draft.debt?.amount ?? 0)
  const [debtOmitted, setDebtOmitted] = useState(false)
  const [mode, setMode] = useState<Mode>('plazo')
  const [cushion, setCushion] = useState(draft.cushion)
  const [cushionOmitted, setCushionOmitted] = useState(false)
  const [cats, setCats] = useState<Record<string, Money>>({})
  const submitting = useRef(false)
  // Pasos ya escritos: un reintento tras un fallo parcial solo hace lo que falta.
  const doneRef = useRef({ abono: false, debt: false, close: false, allocations: false })
  const planRef = useRef<AbonoPlan | null>(null)
  // `closes` del último plan enviado; cuenta solo cuando el abono ya quedó escrito (planRef no se lee al pintar).
  const [writtenCloses, setWrittenCloses] = useState(false)
  const [done, setDone] = useState(doneRef.current)
  const markDone = (step: 'abono' | 'debt' | 'close' | 'allocations') => {
    doneRef.current = { ...doneRef.current, [step]: true }
    setDone(doneRef.current)
  }
  const save = useFinanceMutation((repo, args: { run: (repo: FinanceRepo) => Promise<void> }) => args.run(repo))

  const fixedById = new Map(data.fixedPayments.map((f) => [f.id, f]))
  const pendingById = new Map(snapshot.fixed.map((l) => [l.fixedPaymentId, Math.max(l.amount - l.reserved, 0)]))
  const debtDraft = draft.debt && !debtOmitted ? draft.debt : null
  const debtEntry = debtDraft ? debtInfo.find((d) => d.debt.id === debtDraft.debtId) : undefined
  const debtValue = debtDraft ? debtAmount : 0
  const cushionValue = cushion > 0 && !cushionOmitted ? cushion : 0

  // Si el abono salda la deuda, la cuota de su pago fijo ya no se aparta. Escrito el abono, manda el plan congelado.
  const draftDebtId = draft.debt?.debtId
  const linkedFixedId = draftDebtId ? data.fixedPayments.find((f) => f.debtId === draftDebtId)?.id : undefined
  const closes = done.abono ? writtenCloses : !!debtEntry && debtValue > 0 && debtValue >= debtEntry.balance
  const skipsLinked = closes && draft.fixed.some((f) => f.fixedPaymentId === linkedFixedId)
  const fixedRows = skipsLinked ? draft.fixed.filter((f) => f.fixedPaymentId !== linkedFixedId) : draft.fixed
  const fixedTotal = sum(fixedRows.map((f) => fixed[f.fixedPaymentId] ?? 0))
  const catsTotal = sum(Object.values(cats))
  // Lo ya escrito está descontado en snapshot.porAsignar: no se cuenta dos veces.
  // Los topes de categoría no apartan plata: no bajan el contador, solo fijos, colchón y abono.
  const reserved = (done.allocations ? 0 : fixedTotal + cushionValue) + (done.abono ? 0 : debtValue)
  const total = reserved + (done.allocations ? 0 : catsTotal)
  const counter = snapshot.porAsignar - reserved
  const invalid =
    (!done.allocations && fixedRows.some((f) => (fixed[f.fixedPaymentId] ?? 0) > (pendingById.get(f.fixedPaymentId) ?? 0))) ||
    (!done.abono && !!debtEntry && debtValue > debtEntry.balance)
  const canConfirm = counter >= 0 && total > 0 && !invalid && !save.isPending

  const sim = !done.abono && debtEntry && debtValue > 0 ? simulateExtraPayment(debtEntry.balance, debtEntry.debt.monthlyRate, debtEntry.debt.installment, debtValue) : null

  // Copia los topes del mes pasado tal cual (un tope no gasta plata, así que no se recorta).
  const repeatLast = () => {
    const next: Record<string, Money> = {}
    for (const c of categories) {
      const amount = Math.max(prevAssigned.get(c.id) ?? 0, 0)
      if (amount > 0) next[c.id] = amount
    }
    setCats(next)
  }
  const hasPrev = categories.some((c) => (prevAssigned.get(c.id) ?? 0) > 0)

  const confirm = async () => {
    if (!canConfirm || submitting.current) return
    submitting.current = true
    const base = { date: today, periodStart: period.start }
    const allocations = [
      ...fixedRows.map((f) => ({ ...base, bucket: 'fijo' as const, bucketId: f.fixedPaymentId, amount: fixed[f.fixedPaymentId] ?? 0 })),
      ...(cushionValue > 0 ? [{ ...base, bucket: 'colchon' as const, bucketId: null, amount: cushionValue }] : []),
      ...categories.map((c) => ({ ...base, bucket: 'categoria' as const, bucketId: c.id, amount: cats[c.id] ?? 0 })),
    ].filter((a) => a.amount > 0)
    // El plan se congela solo cuando el abono ya se escribió; antes, lo que se ve es lo que se escribe.
    // Si el abono se dejó en 0 u omitido tras un fallo, el plan anterior se descarta.
    if (!doneRef.current.abono) {
      planRef.current = debtEntry && debtValue > 0 ? { amount: debtValue, installment: mode === 'cuota' && sim ? sim.cuota.newInstallment : null, mode, closes: debtValue >= debtEntry.balance } : null
      setWrittenCloses(!!planRef.current?.closes)
    }
    try {
      await save.mutateAsync({
        run: async (repo) => {
          const plan = planRef.current
          if (debtEntry && plan) {
            await writeAbono(repo, {
              debt: debtEntry.debt,
              linked: data.fixedPayments.find((f) => f.debtId === debtEntry.debt.id),
              plan,
              date: today,
              isDone: (s) => doneRef.current[s],
              markDone,
            })
          }
          if (!doneRef.current.allocations) {
            if (allocations.length > 0) await repo.addAllocations(allocations)
            markDone('allocations')
          }
        },
      })
      onClose()
    } catch {
      // el error se muestra con save.isError
    } finally {
      submitting.current = false
    }
  }

  const section = 'flex flex-col gap-2 border-t border-border pt-3'
  const row = 'flex items-center justify-between gap-3'
  const modeBtn = (m: Mode, label: string) => (
    <button
      type="button"
      aria-pressed={mode === m}
      onClick={() => setMode(m)}
      className={`min-h-11 flex-1 rounded-lg px-3 text-sm font-medium ${mode === m ? 'bg-card text-text shadow-[var(--shadow-card)]' : 'text-muted'}`}
    >
      {label}
    </button>
  )

  return (
    <div className="flex flex-col gap-3">
      <p data-testid="distribute-counter" className={`sticky top-0 z-10 -mx-1 rounded-xl bg-bg px-3 py-2 text-base font-semibold ${counter < 0 ? 'text-danger' : ''}`}>
        {t('toAllocate', { amount: money(counter) })}
      </p>

      {fixedRows.length > 0 && (
        <section aria-labelledby="dist-fixed" className={section}>
          <h3 id="dist-fixed" className="text-sm font-semibold">{t('fixedTitle')}</h3>
          <p className="text-xs text-muted">{t('fixedHint')}</p>
          {fixedRows.map((f) => {
            const name = fixedById.get(f.fixedPaymentId)?.name ?? ''
            return (
              <div key={f.fixedPaymentId} className={row}>
                <span className="truncate text-sm">{name}</span>
                <AmountInput value={fixed[f.fixedPaymentId] ?? 0} onChange={(m) => setFixed((s) => ({ ...s, [f.fixedPaymentId]: m }))} label={t('fixedAmount', { name })} decimals={decimals} />
              </div>
            )
          })}
        </section>
      )}

      {debtDraft && debtEntry && (
        <section aria-labelledby="dist-debt" className={section}>
          <div className={row}>
            <h3 id="dist-debt" className="text-sm font-semibold">{t('debtTitle')}</h3>
            <button type="button" onClick={() => setDebtOmitted(true)} className="min-h-11 px-2 text-sm text-muted">{t('skip')}</button>
          </div>
          <div className={row}>
            <span className="truncate text-sm">{debtEntry.debt.name}</span>
            <AmountInput value={debtAmount} onChange={setDebtAmount} label={t('debtAmount', { name: debtEntry.debt.name })} decimals={decimals} />
          </div>
          {skipsLinked && <p className="text-xs text-muted">{t('debtClosesFixed')}</p>}
          {sim && (
            <p data-testid="debt-savings" className="text-sm text-accent-text">
              {mode === 'plazo'
                ? t('debtSavingsPlazo', { n: sim.plazo.monthsSaved, amount: money(sim.plazo.interestSaved) })
                : t('debtSavingsCuota', { installment: money(sim.cuota.newInstallment), amount: money(sim.cuota.interestSaved) })}
            </p>
          )}
          <div role="group" aria-label={t('modeLabel')} className="flex gap-1 rounded-xl bg-bg p-1">
            {modeBtn('plazo', t('modePlazo'))}
            {modeBtn('cuota', t('modeCuota'))}
          </div>
        </section>
      )}

      {draft.cushion > 0 && !cushionOmitted && (
        <section aria-labelledby="dist-cushion" className={section}>
          <div className={row}>
            <h3 id="dist-cushion" className="text-sm font-semibold">{t('cushionTitle')}</h3>
            <button type="button" onClick={() => setCushionOmitted(true)} className="min-h-11 px-2 text-sm text-muted">{t('skip')}</button>
          </div>
          <p className="text-xs text-muted">{t('cushionHint')}</p>
          <div className="flex justify-end">
            <AmountInput value={cushion} onChange={setCushion} label={t('cushionAmount')} decimals={decimals} />
          </div>
        </section>
      )}

      <section aria-labelledby="dist-cats" className={section}>
        <div className={row}>
          <h3 id="dist-cats" className="text-sm font-semibold">{t('categoriesTitle')}</h3>
          <button type="button" disabled={!hasPrev} onClick={repeatLast} className="min-h-11 px-2 text-sm font-medium text-accent-text disabled:opacity-40">
            {t('repeat')}
          </button>
        </div>
        {categories.map((c) => (
          <div key={c.id} className={row}>
            <span className="truncate text-sm">{c.name}</span>
            <AmountInput value={cats[c.id] ?? 0} onChange={(m) => setCats((s) => ({ ...s, [c.id]: m }))} label={t('categoryAmount', { name: c.name })} decimals={decimals} />
          </div>
        ))}
      </section>

      {counter < 0 && <p role="alert" className="text-sm text-danger">{t('overflow')}</p>}
      {invalid && <p role="alert" className="text-sm text-danger">{t('invalid')}</p>}
      {save.isError && (
        <p role="alert" className="text-sm text-danger">
          {t('error')}
          {(done.abono || done.debt || done.close || done.allocations) && ` ${t('partial')}`}
        </p>
      )}
      <button type="button" disabled={!canConfirm} onClick={confirm} className="min-h-11 rounded-xl bg-accent py-3 text-base font-semibold text-on-accent disabled:opacity-40">
        {save.isPending ? t('saving') : t('confirm')}
      </button>
    </div>
  )
}
