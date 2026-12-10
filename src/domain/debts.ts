import type { Debt, DebtAdjustment, FixedPayment, Id, Money, Transaction } from './types'

// Tasa efectiva anual o mensual → tasa mensual decimal.
export function toMonthlyRate(rate: number, kind: 'EA' | 'mensual'): number {
  return kind === 'EA' ? Math.pow(1 + rate, 1 / 12) - 1 : rate
}

export function splitInstallment(balance: Money, monthlyRate: number, paid: Money): { interest: Money; principal: Money } {
  const interest = Math.round(balance * monthlyRate)
  const principal = Math.min(Math.max(paid - interest, 0), balance)
  return { interest, principal }
}

// Orden cronológico por (fecha, createdAt); sin createdAt cuenta como lo más antiguo del día.
const at = (x: { date: string; createdAt?: string }) => `${x.date}|${x.createdAt ?? ''}`

// Saldo = último ajuste manual (o saldo inicial en startDate) menos pagos de capital y abonos desde ese punto.
// Un movimiento del mismo día cuenta solo si se registró después del ajuste.
export function debtBalance(
  debt: Debt,
  transactions: Transaction[],
  adjustments: DebtAdjustment[],
  fixedPayments: FixedPayment[],
): Money {
  let baseAt = at({ date: debt.startDate })
  let base = debt.startingBalance
  for (const a of adjustments) {
    if (a.debtId === debt.id && at(a) >= baseAt) { baseAt = at(a); base = a.balance }
  }
  const fixedIds = new Set(fixedPayments.filter((f) => f.debtId === debt.id).map((f) => f.id))
  let balance = base
  for (const t of transactions) {
    if (at(t) < baseAt) continue
    if (t.kind === 'pago_fijo' && fixedIds.has(t.fixedPaymentId)) balance -= t.principal
    else if (t.kind === 'abono' && t.debtId === debt.id) balance -= t.amount
  }
  return Math.max(balance, 0)
}

export function remainingInstallments(balance: Money, monthlyRate: number, installment: Money): number | null {
  if (balance <= 0) return 0
  if (installment <= 0) return null
  if (monthlyRate === 0) return Math.ceil(balance / installment)
  if (installment <= Math.round(balance * monthlyRate)) return null
  return Math.ceil(-Math.log(1 - (monthlyRate * balance) / installment) / Math.log(1 + monthlyRate))
}

export function installmentFor(balance: Money, monthlyRate: number, n: number): Money {
  if (balance <= 0 || n <= 0) return n <= 0 ? Math.max(balance, 0) : 0
  if (monthlyRate === 0) return Math.round(balance / n)
  return Math.round((balance * monthlyRate) / (1 - Math.pow(1 + monthlyRate, -n)))
}

export function totalInterest(balance: Money, monthlyRate: number, installment: Money): Money | null {
  if (balance <= 0) return 0
  if (installment <= 0) return null
  let remaining = balance
  let total = 0
  while (remaining > 0) {
    const interest = Math.round(remaining * monthlyRate)
    if (remaining + interest <= installment) return total + interest
    if (installment <= interest) return null
    total += interest
    remaining = remaining + interest - installment
  }
  return total
}

export interface ExtraPaymentSim {
  plazo: { newRemaining: number; monthsSaved: number; interestSaved: Money }
  cuota: { newInstallment: Money; interestSaved: Money }
}

export function simulateExtraPayment(balance: Money, monthlyRate: number, installment: Money, extra: Money): ExtraPaymentSim | null {
  if (extra <= 0) return null
  const remaining = remainingInstallments(balance, monthlyRate, installment)
  const interestNow = totalInterest(balance, monthlyRate, installment)
  if (remaining === null || interestNow === null) return null
  if (extra >= balance) {
    return {
      plazo: { newRemaining: 0, monthsSaved: remaining, interestSaved: interestNow },
      cuota: { newInstallment: 0, interestSaved: interestNow },
    }
  }
  const newBalance = balance - extra
  const newRemaining = remainingInstallments(newBalance, monthlyRate, installment)
  const interestPlazo = totalInterest(newBalance, monthlyRate, installment)
  if (newRemaining === null || interestPlazo === null) return null
  // Con un saldo remanente diminuto la cuota redondea a 0 o no cubre el interés: se exige al menos interés + 1.
  const newInstallment = Math.max(installmentFor(newBalance, monthlyRate, remaining), Math.round(newBalance * monthlyRate) + 1)
  const interestCuota = totalInterest(newBalance, monthlyRate, newInstallment)
  if (interestCuota === null) return null
  return {
    plazo: { newRemaining, monthsSaved: remaining - newRemaining, interestSaved: interestNow - interestPlazo },
    cuota: { newInstallment, interestSaved: interestNow - interestCuota },
  }
}

export function suggestExtraPayment(
  income: Money,
  debts: { debt: Debt; balance: Money }[],
  pct: number,
): { debtId: Id; amount: Money } | null {
  let best: { debt: Debt; balance: Money } | null = null
  for (const d of debts) {
    if (d.balance > 0 && (best === null || d.debt.monthlyRate > best.debt.monthlyRate)) best = d
  }
  if (!best) return null
  const amount = Math.min(Math.round(income * pct), best.balance)
  return amount > 0 ? { debtId: best.debt.id, amount } : null
}

/** Reajusta interés y capital de un pago fijo editado: respeta `interest + principal <= amount`. Sin deuda ligada, ambos en 0. */
export function rebalanceFixedPayment(tx: Extract<Transaction, { kind: 'pago_fijo' }>, amount: Money, linkedToDebt: boolean): Extract<Transaction, { kind: 'pago_fijo' }> {
  if (!linkedToDebt) return { ...tx, amount, interest: 0, principal: 0 }
  const interest = Math.min(tx.interest, amount)
  return { ...tx, amount, interest, principal: amount - interest }
}

/** Interés y capital de un pago fijo ligado a deuda; garantiza `interest + principal == amount` (si el interés no cabe en lo pagado, todo es interés). */
export function splitFixedPayment(balance: Money, monthlyRate: number, amount: Money): { interest: Money; principal: Money } {
  const { principal } = splitInstallment(balance, monthlyRate, amount)
  return { interest: amount - principal, principal }
}
