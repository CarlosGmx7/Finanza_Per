import { beforeEach, describe, expect, it } from 'vitest'
import { LocalRepo } from '@/data/local-repo'
import { writeAbono, type AbonoStep } from '@/data/abono'
import type { Debt, FixedPayment } from '@/domain/types'

const mem = () => {
  const m = new Map<string, string>()
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }
}

let repo: LocalRepo
let debt: Debt
let linked: FixedPayment
beforeEach(async () => {
  repo = new LocalRepo(mem())
  debt = await repo.upsertDebt({ name: 'P', lender: null, monthlyRate: 0.02, installment: 450000, paymentDay: 5, startDate: '2026-12-01', startingBalance: 1000000 })
  linked = await repo.upsertFixedPayment({ name: 'P', amount: 450000, dayOfMonth: 5, categoryId: 'c', debtId: debt.id, active: true })
})

const run = (amount: number, closes: boolean, done: Record<AbonoStep, boolean> = { abono: false, debt: false, close: false }) =>
  writeAbono(repo, {
    debt, linked, date: '2026-12-10',
    plan: { amount, installment: null, mode: 'plazo', closes },
    isDone: (s) => done[s],
    markDone: (s) => void (done[s] = true),
  })

describe('writeAbono', () => {
  it('un abono que deja la deuda en 0 desactiva su pago fijo', async () => {
    await run(1000000, true)
    const d = await repo.loadAll()
    expect(d.transactions.filter((t) => t.kind === 'abono')).toHaveLength(1)
    expect(d.fixedPayments[0].active).toBe(false)
  })
  it('un abono parcial deja el pago fijo activo', async () => {
    await run(100000, false)
    expect((await repo.loadAll()).fixedPayments[0].active).toBe(true)
  })
  it('reintento: si el abono ya se escribió solo desactiva el fijo', async () => {
    await run(1000000, true, { abono: true, debt: true, close: false })
    const d = await repo.loadAll()
    expect(d.transactions).toHaveLength(0)
    expect(d.fixedPayments[0].active).toBe(false)
  })
})
