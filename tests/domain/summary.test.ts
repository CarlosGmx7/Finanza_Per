import { describe, test, expect } from 'vitest'
import { buildSummary } from '@/domain/summary'
import type { FixedPayment, Transaction } from '@/domain/types'

const fps: FixedPayment[] = [{ id: 'f1', name: 'Arriendo', amount: 800000, dayOfMonth: 5, categoryId: 'vivienda', debtId: null, active: true }]
const txs: Transaction[] = [
  { id: '0', kind: 'saldo_inicial', date: '2026-11-01', amount: 999999, note: null },
  { id: '1', kind: 'ingreso', date: '2026-11-02', amount: 3000000, incomeTypeId: 'sal', note: null },
  { id: '2', kind: 'gasto', date: '2026-11-10', amount: 200000, categoryId: 'mercado', note: null },
  { id: '3', kind: 'pago_fijo', date: '2026-11-05', amount: 800000, fixedPaymentId: 'f1', periodStart: '2026-11-01', interest: 0, principal: 0, note: null },
  { id: '4', kind: 'ingreso', date: '2026-12-02', amount: 3500000, incomeTypeId: 'sal', note: null },
  { id: '5', kind: 'gasto', date: '2026-12-03', amount: 300000, categoryId: 'mercado', note: null },
  { id: '6', kind: 'gasto', date: '2026-12-04', amount: 100000, categoryId: 'ocio', note: null },
  { id: '7', kind: 'pago_fijo', date: '2026-12-05', amount: 800000, fixedPaymentId: 'f1', periodStart: '2026-12-01', interest: 0, principal: 0, note: null },
  { id: '8', kind: 'abono', date: '2026-12-06', amount: 250000, debtId: 'd1', mode: 'plazo', note: null },
]

describe('buildSummary', () => {
  test('resumen mensual', () => {
    const r = buildSummary(txs, fps, 1, '2026-12-10', 2)
    expect(r).toHaveLength(2)
    expect(r[0].period).toEqual({ start: '2026-11-01', end: '2026-12-01' })
    expect(r[0]).toMatchObject({ income: 3000000, outflow: 1000000 })
    expect(r[0].byCategory).toEqual([{ categoryId: 'vivienda', spent: 800000 }, { categoryId: 'mercado', spent: 200000 }])
    expect(r[1].period).toEqual({ start: '2026-12-01', end: '2027-01-01' })
    expect(r[1]).toMatchObject({ income: 3500000, outflow: 1450000 })
    expect(r[1].byCategory).toEqual([
      { categoryId: 'vivienda', spent: 800000 },
      { categoryId: 'mercado', spent: 300000 },
      { categoryId: 'ocio', spent: 100000 },
    ])
  })

  test('meses vacíos tienen ceros y sin categorías', () => {
    const r = buildSummary(txs, fps, 1, '2026-12-10', 3)
    expect(r[0].period.start).toBe('2026-10-01')
    expect(r[0]).toEqual({ period: { start: '2026-10-01', end: '2026-11-01' }, income: 0, outflow: 0, byCategory: [] })
  })
})
