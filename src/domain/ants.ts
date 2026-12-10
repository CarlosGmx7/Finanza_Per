import { inPeriod } from './period'
import type { Id, Money, Period, Transaction } from './types'

export interface AntTypeTotal { antTypeId: Id; total: Money; count: number; pct: number } // pct 0–100 sin redondear
export interface AntSummary {
  total: Money
  prevTotal: Money
  changePct: number | null
  count: number
  byType: AntTypeTotal[]
  items: Transaction[]
}

type AntExpense = Extract<Transaction, { kind: 'gasto' }> & { antTypeId: Id }

const isAnt = (t: Transaction): t is AntExpense => t.kind === 'gasto' && t.antTypeId != null

export function buildAntSummary(transactions: Transaction[], period: Period, prevPeriod: Period): AntSummary {
  const ants = transactions.filter(isAnt)
  const items = ants
    .filter((t) => inPeriod(t.date, period))
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
  const total = items.reduce((s, t) => s + t.amount, 0)
  const prevTotal = ants.filter((t) => inPeriod(t.date, prevPeriod)).reduce((s, t) => s + t.amount, 0)

  const groups = new Map<Id, { total: Money; count: number }>()
  for (const t of items) {
    const g = groups.get(t.antTypeId) ?? { total: 0, count: 0 }
    g.total += t.amount
    g.count += 1
    groups.set(t.antTypeId, g)
  }
  const byType = [...groups]
    .map(([antTypeId, g]) => ({ antTypeId, total: g.total, count: g.count, pct: total === 0 ? 0 : (g.total / total) * 100 }))
    .sort((a, b) => b.total - a.total || (a.antTypeId < b.antTypeId ? -1 : a.antTypeId > b.antTypeId ? 1 : 0))

  return {
    total,
    prevTotal,
    changePct: prevTotal === 0 ? null : ((total - prevTotal) / prevTotal) * 100,
    count: items.length,
    byType,
    items,
  }
}
