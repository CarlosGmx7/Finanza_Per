import { describe, it, expect } from 'vitest'
import {
  toMonthlyRate, splitInstallment, debtBalance, remainingInstallments, installmentFor,
  totalInterest, simulateExtraPayment, suggestExtraPayment, rebalanceFixedPayment, splitFixedPayment,
} from '@/domain/debts'
import type { Debt, DebtAdjustment, FixedPayment, Transaction } from '@/domain/types'

const mkDebt = (id: string, monthlyRate: number, over: Partial<Debt> = {}): Debt => ({
  id, name: id, lender: null, monthlyRate, installment: 450000, paymentDay: 5,
  startDate: '2026-01-01', startingBalance: 10000000, ...over,
})
const fp = (debtId: string | null): FixedPayment => ({ id: 'fp1', name: 'Cuota', amount: 450000, dayOfMonth: 5, categoryId: 'c', debtId, active: true })
const pago = (date: string, principal: number, fixedPaymentId = 'fp1'): Transaction => ({
  id: `p${date}`, kind: 'pago_fijo', date, amount: 450000, fixedPaymentId, periodStart: date, interest: 450000 - principal, principal, note: null,
})
const abono = (date: string, amount: number, debtId = 'd1'): Transaction => ({ id: `a${date}`, kind: 'abono', date, amount, debtId, mode: 'plazo', note: null })

describe('debts', () => {
  it('toMonthlyRate', () => {
    expect(toMonthlyRate(0.24, 'EA')).toBeCloseTo(0.018088, 5)
    expect(toMonthlyRate(0.02, 'mensual')).toBe(0.02)
  })
  it('splitInstallment', () => {
    expect(splitInstallment(10000000, 0.02, 450000)).toEqual({ interest: 200000, principal: 250000 })
    expect(splitInstallment(10000000, 0.02, 150000)).toEqual({ interest: 200000, principal: 0 })
    expect(splitInstallment(100000, 0.02, 450000)).toEqual({ interest: 2000, principal: 100000 })
  })
  it('remainingInstallments', () => {
    expect(remainingInstallments(10000000, 0.02, 450000)).toBe(30)
    expect(remainingInstallments(10000000, 0.02, 200000)).toBeNull()
    expect(remainingInstallments(1000000, 0, 100000)).toBe(10)
  })
  it('installmentFor', () => {
    expect(installmentFor(10000000, 0.02, 30)).toBe(446499)
    expect(installmentFor(1000000, 0, 10)).toBe(100000)
  })
  it('totalInterest', () => {
    expect(totalInterest(10000000, 0.02, 200000)).toBeNull()
    expect(totalInterest(1000000, 0, 100000)).toBe(0)
    expect(totalInterest(10000000, 0.02, 450000)).toBe(3357978)
  })
  it('simulateExtraPayment', () => {
    const s = simulateExtraPayment(10000000, 0.02, 450000, 1000000)!
    expect(s.plazo.newRemaining).toBe(26)
    expect(s.plazo.monthsSaved).toBe(4)
    expect(s.plazo.interestSaved).toBe(749121)
    expect(s.cuota.newInstallment).toBe(401849)
    expect(s.cuota.interestSaved).toBe(302493)
    expect(simulateExtraPayment(10000000, 0.02, 200000, 1000000)).toBeNull()
    expect(simulateExtraPayment(10000000, 0.02, 450000, 0)).toBeNull()
    const all = simulateExtraPayment(10000000, 0.02, 450000, 10000000)!
    expect(all.plazo.newRemaining).toBe(0)
    expect(all.plazo.monthsSaved).toBe(30)
    expect(all.plazo.interestSaved).toBe(totalInterest(10000000, 0.02, 450000))
    expect(all.cuota.newInstallment).toBe(0)
  })
  it('simulateExtraPayment con saldo remanente diminuto no devuelve null', () => {
    for (const left of [1, 10, 25]) {
      const s = simulateExtraPayment(10000000, 0.02, 450000, 10000000 - left)!
      expect(s).not.toBeNull()
      expect(s.plazo.newRemaining).toBe(1)
      expect(s.cuota.newInstallment).toBeGreaterThan(0)
      expect(s.cuota.interestSaved).toBeGreaterThan(0)
    }
  })
  it('suggestExtraPayment', () => {
    const dA = mkDebt('dA', 0.02), dB = mkDebt('dB', 0.03), dC = mkDebt('dC', 0.05)
    expect(suggestExtraPayment(1000000, [{ debt: dA, balance: 5e6 }, { debt: dB, balance: 100000 }], 0.3)).toEqual({ debtId: 'dB', amount: 100000 })
    expect(suggestExtraPayment(1000000, [{ debt: dA, balance: 5e6 }, { debt: dC, balance: 0 }], 0.3)).toEqual({ debtId: 'dA', amount: 300000 })
    expect(suggestExtraPayment(1000000, [{ debt: dC, balance: 0 }], 0.3)).toBeNull()
    expect(suggestExtraPayment(1000000, [], 0.3)).toBeNull()
    expect(suggestExtraPayment(1000000, [{ debt: dA, balance: 5e6 }], 0)).toBeNull()
  })
  describe('debtBalance', () => {
    const d = mkDebt('d1', 0.02)
    it('sin movimientos = saldo inicial', () => {
      expect(debtBalance(d, [], [], [])).toBe(10000000)
    })
    it('usa el último ajuste manual', () => {
      const adj: DebtAdjustment[] = [{ id: 'j1', debtId: 'd1', date: '2026-03-01', balance: 9600000 }]
      const txs = [pago('2026-02-05', 250000), abono('2026-03-10', 100000)]
      expect(debtBalance(d, txs, adj, [fp('d1')])).toBe(9500000)
    })
    it('ignora ajustes de otras deudas y toma el más reciente', () => {
      const adj: DebtAdjustment[] = [
        { id: 'j1', debtId: 'd1', date: '2026-02-01', balance: 9800000 },
        { id: 'j2', debtId: 'd1', date: '2026-03-01', balance: 9600000 },
        { id: 'j3', debtId: 'other', date: '2026-04-01', balance: 1 },
      ]
      expect(debtBalance(d, [], adj, [])).toBe(9600000)
    })
    it('misma fecha que el punto de partida cuenta después; fechas anteriores no', () => {
      const adj: DebtAdjustment[] = [{ id: 'j1', debtId: 'd1', date: '2026-03-01', balance: 9600000 }]
      const txs = [abono('2026-03-01', 100000), abono('2026-02-28', 999999)]
      expect(debtBalance(d, txs, adj, [])).toBe(9500000)
    })
    it('mismo día: un pago anterior al ajuste no se descuenta otra vez; uno posterior sí', () => {
      const adj: DebtAdjustment[] = [{ id: 'j1', debtId: 'd1', date: '2026-03-01', balance: 9600000, createdAt: '2026-03-01T15:00:00.000Z' }]
      const before = { ...abono('2026-03-01', 100000), createdAt: '2026-03-01T10:00:00.000Z' }
      const after = { ...abono('2026-03-01', 100000), id: 'a2', createdAt: '2026-03-01T18:00:00.000Z' }
      expect(debtBalance(d, [before], adj, [])).toBe(9600000)
      expect(debtBalance(d, [after], adj, [])).toBe(9500000)
      expect(debtBalance(d, [before, after], adj, [])).toBe(9500000)
    })
    it('dos ajustes el mismo día: manda el último creado', () => {
      const adj: DebtAdjustment[] = [
        { id: 'j2', debtId: 'd1', date: '2026-03-01', balance: 9000000, createdAt: '2026-03-01T18:00:00.000Z' },
        { id: 'j1', debtId: 'd1', date: '2026-03-01', balance: 9600000, createdAt: '2026-03-01T10:00:00.000Z' },
      ]
      expect(debtBalance(d, [], adj, [])).toBe(9000000)
    })
    it('ignora pagos de fijos de otra deuda y abonos de otra deuda; mínimo 0', () => {
      expect(debtBalance(d, [pago('2026-02-05', 250000, 'fp1'), abono('2026-02-06', 5, 'x')], [], [fp('other')])).toBe(10000000)
      expect(debtBalance(d, [abono('2026-02-06', 20000000)], [], [])).toBe(0)
    })
  })
})

describe('rebalanceFixedPayment', () => {
  const base = { ...pago('2026-03-05', 250000), kind: 'pago_fijo' as const } as Extract<Transaction, { kind: 'pago_fijo' }>
  it('baja el monto por debajo del interés: capital 0', () => {
    const r = rebalanceFixedPayment(base, 150000, true)
    expect([r.amount, r.interest, r.principal]).toEqual([150000, 150000, 0])
  })
  it('sube el monto: el extra va a capital', () => {
    const r = rebalanceFixedPayment(base, 500000, true)
    expect([r.interest, r.principal]).toEqual([200000, 300000])
  })
  it('sin deuda ligada: interés y capital en 0, periodStart intacto', () => {
    const r = rebalanceFixedPayment(base, 100000, false)
    expect([r.interest, r.principal, r.periodStart]).toEqual([0, 0, base.periodStart])
  })
})

describe('splitFixedPayment', () => {
  it('interés + capital == monto', () => {
    expect(splitFixedPayment(1000000, 0.02, 100000)).toEqual({ interest: 20000, principal: 80000 })
  })
  it('si el interés supera lo pagado, todo es interés', () => {
    expect(splitFixedPayment(1000000, 0.02, 15000)).toEqual({ interest: 15000, principal: 0 })
  })
  it('el capital no pasa del saldo y el resto cuenta como interés', () => {
    const r = splitFixedPayment(10000, 0.02, 50000)
    expect(r.principal).toBe(10000)
    expect(r.interest + r.principal).toBe(50000)
  })
})
