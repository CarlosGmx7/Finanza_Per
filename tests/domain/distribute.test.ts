import { describe, test, expect } from 'vitest'
import { buildDistributionDraft } from '@/domain/distribute'
import type { BudgetSnapshot, FixedLine } from '@/domain/budget'
import type { Debt } from '@/domain/types'

const line = (id: string, dueDate: string, amount: number, over: Partial<FixedLine> = {}): FixedLine => ({
  fixedPaymentId: id, dueDate, amount, reserved: 0, paid: null, status: 'sin_apartar', isDue: false, ...over,
})
const snap = (porAsignar: number, fixed: FixedLine[] = [
  line('prestamo', '2026-12-15', 450000),
  line('spotify', '2026-12-12', 16900),
]): BudgetSnapshot => ({
  period: { start: '2026-12-01', end: '2027-01-01' }, porAsignar, enTopes: 0, gastadoPeriodo: 0, comprometido: 0, trasFijos: porAsignar, disponible: 0, libreRatio: 0,
  categories: [], fixed, apartadoFijos: 0, colchon: 0,
})
const debt: Debt = { id: 'd1', name: 'Tarjeta', lender: null, monthlyRate: 0.02, installment: 100000, paymentDay: 5, startDate: '2026-01-01', startingBalance: 5000000 }
const base = {
  income: { amount: 500000, isExtra: false },
  debts: [{ debt, balance: 5000000 }],
  profile: { debtMode: 'seguimiento' as const, debtSuggestPct: 0.3 },
  incomeThisPeriod: 0,
  incomePrevPeriod: 0,
}

describe('buildDistributionDraft', () => {
  test('aparta fijos antes que todo', () => {
    const d = buildDistributionDraft({ ...base, snapshot: snap(500000) })
    expect(d.fixed).toEqual([
      { fixedPaymentId: 'spotify', amount: 16900 },
      { fixedPaymentId: 'prestamo', amount: 450000 },
    ])
    expect(d.remaining).toBe(33100)
  })

  test('ingreso insuficiente aparta parcial en orden de fecha', () => {
    const d = buildDistributionDraft({ ...base, snapshot: snap(300000) })
    expect(d.fixed).toEqual([
      { fixedPaymentId: 'spotify', amount: 16900 },
      { fixedPaymentId: 'prestamo', amount: 283100 },
    ])
    expect(d.remaining).toBe(0)
    expect(d.cushion).toBe(0)
  })

  test('descuenta lo ya apartado y omite apartados y pagados', () => {
    const fixed = [
      line('a', '2026-12-05', 100000, { reserved: 40000, status: 'parcial' }),
      line('b', '2026-12-06', 50000, { reserved: 50000, status: 'apartado' }),
      line('c', '2026-12-07', 70000, { paid: 70000, status: 'pagado' }),
    ]
    const d = buildDistributionDraft({ ...base, snapshot: snap(1000000, fixed) })
    expect(d.fixed).toEqual([{ fixedPaymentId: 'a', amount: 60000 }])
    expect(d.remaining).toBe(940000)
  })

  test('sugerencia de abono solo en modo sugerir y con ingreso extra', () => {
    const snapshot = snap(1000000, [])
    const seg = buildDistributionDraft({ ...base, snapshot, income: { amount: 1000000, isExtra: true } })
    expect(seg.debt).toBeNull()
    const sug = { ...base, snapshot, profile: { debtMode: 'sugerir' as const, debtSuggestPct: 0.3 } }
    const d = buildDistributionDraft({ ...sug, income: { amount: 1000000, isExtra: true } })
    expect(d.debt).toEqual({ debtId: 'd1', amount: 300000 })
    expect(d.remaining).toBe(700000)
    expect(buildDistributionDraft({ ...sug, income: { amount: 1000000, isExtra: false } }).debt).toBeNull()
  })

  test('el abono se recorta a lo que queda tras los fijos y null si queda 0', () => {
    const sug = { ...base, profile: { debtMode: 'sugerir' as const, debtSuggestPct: 0.3 }, income: { amount: 1000000, isExtra: true } }
    const d = buildDistributionDraft({ ...sug, snapshot: snap(500000) })
    expect(d.debt).toEqual({ debtId: 'd1', amount: 33100 })
    expect(d.remaining).toBe(0)
    expect(buildDistributionDraft({ ...sug, snapshot: snap(300000) }).debt).toBeNull()
  })

  test('colchón con la mitad del excedente', () => {
    const snapshot = snap(3000000, [])
    const d = buildDistributionDraft({ ...base, snapshot, incomeThisPeriod: 2000000, incomePrevPeriod: 1500000 })
    expect(d.cushion).toBe(250000)
    expect(d.remaining).toBe(2750000)
    expect(buildDistributionDraft({ ...base, snapshot, incomeThisPeriod: 2000000, incomePrevPeriod: 0 }).cushion).toBe(0)
    expect(buildDistributionDraft({ ...base, snapshot, incomeThisPeriod: 1000000, incomePrevPeriod: 1500000 }).cushion).toBe(0)
  })

  test('el colchón se recorta a lo que queda', () => {
    const d = buildDistributionDraft({ ...base, snapshot: snap(100000, []), incomeThisPeriod: 2000000, incomePrevPeriod: 1000000 })
    expect(d.cushion).toBe(100000)
    expect(d.remaining).toBe(0)
  })

  test('porAsignar negativo no reparte nada', () => {
    const d = buildDistributionDraft({ ...base, snapshot: snap(-10000), profile: { debtMode: 'sugerir', debtSuggestPct: 0.3 }, income: { amount: 1000000, isExtra: true }, incomeThisPeriod: 2000000, incomePrevPeriod: 1000000 })
    expect(d).toEqual({ fixed: [], debt: null, cushion: 0, remaining: 0 })
  })
})
