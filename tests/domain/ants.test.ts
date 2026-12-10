import { describe, test, expect } from 'vitest'
import { buildAntSummary } from '@/domain/ants'
import type { Transaction } from '@/domain/types'

const cur = { start: '2026-12-01', end: '2027-01-01' }
const prev = { start: '2026-11-01', end: '2026-12-01' }
const g = (id: string, date: string, amount: number, antTypeId?: string | null): Transaction => ({
  id, kind: 'gasto', date, amount, categoryId: 'ocio', antTypeId, note: null,
})

describe('buildAntSummary', () => {
  test('orders types by total desc', () => {
    const txs = [
      g('1', '2026-12-02', 10000, 'cafe'),
      g('2', '2026-12-03', 10000, 'cafe'),
      g('3', '2026-12-04', 10000, 'cafe'),
      g('4', '2026-12-05', 12000, 'snacks'),
    ]
    const r = buildAntSummary(txs, cur, prev)
    expect(r.total).toBe(42000)
    expect(r.count).toBe(4)
    expect(r.byType.map((t) => t.antTypeId)).toEqual(['cafe', 'snacks'])
    expect(r.byType[0]).toMatchObject({ total: 30000, count: 3 })
    expect(r.byType[0].pct).toBeCloseTo(71.428571, 5)
    expect(r.items.map((t) => t.id)).toEqual(['4', '3', '2', '1'])
  })

  test('breaks ties by antTypeId asc', () => {
    const r = buildAntSummary([g('1', '2026-12-02', 5000, 'b'), g('2', '2026-12-03', 5000, 'a')], cur, prev)
    expect(r.byType.map((t) => t.antTypeId)).toEqual(['a', 'b'])
  })

  test('ignores non-ant and other periods', () => {
    const txs: Transaction[] = [
      g('1', '2026-12-02', 8000, 'cafe'),
      g('2', '2026-12-03', 99999, null),
      g('3', '2026-12-03', 99999),
      { id: '4', kind: 'ingreso', date: '2026-12-04', amount: 99999, incomeTypeId: 'sal', note: null },
      g('5', '2026-11-20', 7000, 'cafe'),
      g('6', '2027-01-01', 99999, 'cafe'),
    ]
    const r = buildAntSummary(txs, cur, prev)
    expect(r.total).toBe(8000)
    expect(r.count).toBe(1)
    expect(r.prevTotal).toBe(7000)
    expect(r.items.map((t) => t.id)).toEqual(['1'])
  })

  test('changePct 25000 vs 20000 is 25', () => {
    const r = buildAntSummary([g('1', '2026-12-02', 25000, 'cafe'), g('2', '2026-11-02', 20000, 'cafe')], cur, prev)
    expect(r.changePct).toBe(25)
  })

  test('prev 0 gives null changePct', () => {
    const r = buildAntSummary([g('1', '2026-12-02', 25000, 'cafe')], cur, prev)
    expect(r.prevTotal).toBe(0)
    expect(r.changePct).toBeNull()
  })

  test('empty month', () => {
    const r = buildAntSummary([], cur, prev)
    expect(r).toEqual({ total: 0, prevTotal: 0, changePct: null, count: 0, byType: [], items: [] })
  })

  test('archived types still appear (no archive filtering)', () => {
    const r = buildAntSummary([g('1', '2026-12-02', 3000, 'viejo-archivado')], cur, prev)
    expect(r.byType).toEqual([{ antTypeId: 'viejo-archivado', total: 3000, count: 1, pct: 100 }])
  })
})
