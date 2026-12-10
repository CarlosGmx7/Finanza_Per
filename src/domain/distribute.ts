import type { BudgetSnapshot } from './budget'
import { suggestExtraPayment } from './debts'
import type { Debt, Id, Money, Profile } from './types'

export interface DistributionDraft {
  fixed: { fixedPaymentId: Id; amount: Money }[]
  debt: { debtId: Id; amount: Money } | null
  cushion: Money
  remaining: Money
}

export function buildDistributionDraft(args: {
  snapshot: BudgetSnapshot
  income: { amount: Money; isExtra: boolean }
  debts: { debt: Debt; balance: Money }[]
  profile: Pick<Profile, 'debtMode' | 'debtSuggestPct'>
  incomeThisPeriod: Money
  incomePrevPeriod: Money
}): DistributionDraft {
  const { snapshot, income, debts, profile, incomeThisPeriod, incomePrevPeriod } = args
  let left = Math.max(snapshot.porAsignar, 0)

  // 1. Fijos pendientes, en orden de fecha, hasta donde alcance.
  const fixed: DistributionDraft['fixed'] = []
  const pending = snapshot.fixed
    .filter((l) => l.status === 'sin_apartar' || l.status === 'parcial')
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
  for (const l of pending) {
    const amount = Math.min(Math.max(l.amount - l.reserved, 0), left)
    if (amount <= 0) continue
    fixed.push({ fixedPaymentId: l.fixedPaymentId, amount })
    left -= amount
  }

  // 2. Abono sugerido a deuda (solo ingreso extra y modo sugerir).
  let debt: DistributionDraft['debt'] = null
  if (profile.debtMode === 'sugerir' && income.isExtra) {
    const s = suggestExtraPayment(income.amount, debts, profile.debtSuggestPct)
    if (s) {
      const amount = Math.min(s.amount, left)
      if (amount > 0) {
        debt = { debtId: s.debtId, amount }
        left -= amount
      }
    }
  }

  // 3. Colchón: la mitad del excedente sobre el periodo anterior.
  let cushion = 0
  if (incomePrevPeriod > 0 && incomeThisPeriod > incomePrevPeriod) {
    cushion = Math.min(Math.round((incomeThisPeriod - incomePrevPeriod) * 0.5), left)
    left -= cushion
  }

  return { fixed, debt, cushion, remaining: left }
}
