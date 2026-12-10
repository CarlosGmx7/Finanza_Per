import { getPeriod, inPeriod, shiftPeriod } from './period'
import type { FixedPayment, Id, ISODate, Money, Period, Transaction } from './types'

export interface MonthSummary {
  period: Period
  income: Money
  outflow: Money
  byCategory: { categoryId: Id; spent: Money }[]
}

export function buildSummary(
  transactions: Transaction[],
  fixedPayments: FixedPayment[],
  monthStartDay: number,
  today: ISODate,
  months: number,
): MonthSummary[] {
  const current = getPeriod(today, monthStartDay)
  const categoryOfFixed = new Map(fixedPayments.map((f) => [f.id, f.categoryId]))
  const result: MonthSummary[] = []
  for (let i = months - 1; i >= 0; i--) {
    const period = shiftPeriod(current, monthStartDay, -i)
    let income = 0
    let outflow = 0
    const byCat = new Map<Id, Money>()
    const spend = (categoryId: Id | undefined, amount: Money) => {
      if (categoryId !== undefined) byCat.set(categoryId, (byCat.get(categoryId) ?? 0) + amount)
    }
    for (const t of transactions) {
      if (!inPeriod(t.date, period)) continue
      if (t.kind === 'ingreso') income += t.amount
      else if (t.kind === 'gasto') { outflow += t.amount; spend(t.categoryId, t.amount) }
      else if (t.kind === 'pago_fijo') { outflow += t.amount; spend(categoryOfFixed.get(t.fixedPaymentId), t.amount) }
      else if (t.kind === 'abono') outflow += t.amount
    }
    const byCategory = [...byCat]
      .filter(([, spent]) => spent !== 0)
      .map(([categoryId, spent]) => ({ categoryId, spent }))
      .sort((a, b) => b.spent - a.spent)
    result.push({ period, income, outflow, byCategory })
  }
  return result
}
