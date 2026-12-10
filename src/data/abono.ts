import type { Debt, FixedPayment, ISODate, Money } from '@/domain/types'
import type { FinanceRepo } from './repo'

export interface AbonoPlan { amount: Money; installment: Money | null; mode: 'plazo' | 'cuota' }
export type AbonoStep = 'abono' | 'debt'

/**
 * Escribe un abono y, en modo 'cuota', la nueva cuota de la deuda y de su pago fijo ligado.
 * `isDone`/`markDone` hacen el reintento seguro: tras un fallo parcial solo se repite lo que falta.
 */
export async function writeAbono(
  repo: FinanceRepo,
  args: { debt: Debt; linked: FixedPayment | undefined; plan: AbonoPlan; date: ISODate; isDone: (s: AbonoStep) => boolean; markDone: (s: AbonoStep) => void },
): Promise<void> {
  const { debt, linked, plan, date, isDone, markDone } = args
  if (!isDone('abono')) {
    await repo.addTransaction({ kind: 'abono', date, amount: plan.amount, debtId: debt.id, mode: plan.mode, note: null })
    markDone('abono')
  }
  if (!isDone('debt')) {
    if (plan.installment !== null && plan.installment > 0) {
      await repo.upsertDebt({ ...debt, installment: plan.installment })
      if (linked) await repo.upsertFixedPayment({ ...linked, amount: plan.installment })
    }
    markDone('debt')
  }
}
