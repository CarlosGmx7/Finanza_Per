import { describe, it, expect } from 'vitest'
import { getPeriod, shiftPeriod, dueDateInPeriod, inPeriod, remapPeriodStart } from '@/domain/period'

describe('period', () => {
  it('getPeriod', () => {
    expect(getPeriod('2026-12-10', 1)).toEqual({ start: '2026-12-01', end: '2027-01-01' })
    expect(getPeriod('2026-12-10', 15)).toEqual({ start: '2026-11-15', end: '2026-12-15' })
    expect(getPeriod('2027-01-15', 15)).toEqual({ start: '2027-01-15', end: '2027-02-15' })
    expect(getPeriod('2027-01-10', 15)).toEqual({ start: '2026-12-15', end: '2027-01-15' })
  })
  it('dueDateInPeriod', () => {
    expect(dueDateInPeriod({ start: '2027-02-01', end: '2027-03-01' }, 31)).toBe('2027-02-28')
    expect(dueDateInPeriod({ start: '2026-11-15', end: '2026-12-15' }, 5)).toBe('2026-12-05')
    expect(dueDateInPeriod({ start: '2026-11-15', end: '2026-12-15' }, 20)).toBe('2026-11-20')
    expect(dueDateInPeriod({ start: '2027-01-15', end: '2027-02-15' }, 31)).toBe('2027-01-31')
  })
  it('shiftPeriod', () => {
    expect(shiftPeriod({ start: '2026-12-01', end: '2027-01-01' }, 1, -1)).toEqual({ start: '2026-11-01', end: '2026-12-01' })
    expect(shiftPeriod({ start: '2026-12-15', end: '2027-01-15' }, 15, 2)).toEqual({ start: '2027-02-15', end: '2027-03-15' })
  })
  it('inPeriod is end-exclusive', () => {
    const p = { start: '2026-12-01', end: '2027-01-01' }
    expect(inPeriod('2026-12-01', p)).toBe(true)
    expect(inPeriod('2027-01-01', p)).toBe(false)
  })
  describe('remapPeriodStart', () => {
    it('1 → 15 con hoy 2026-12-10: el periodo actual sigue siendo el actual y los anteriores lo siguen en orden', () => {
      expect(remapPeriodStart('2026-12-01', 1, 15, '2026-12-10')).toBe('2026-11-15')
      expect(remapPeriodStart('2026-11-01', 1, 15, '2026-12-10')).toBe('2026-10-15')
      expect(remapPeriodStart('2027-01-01', 1, 15, '2026-12-10')).toBe('2026-12-15')
    })
    it('1 → 16 con hoy 2026-02-20: enero y febrero quedan en periodos distintos', () => {
      const jan = remapPeriodStart('2026-01-01', 1, 16, '2026-02-20')
      const feb = remapPeriodStart('2026-02-01', 1, 16, '2026-02-20')
      expect(feb).toBe('2026-02-16')
      expect(jan).toBe('2026-01-16')
    })
    it('cruza el cambio de año', () => {
      // 28 → 1 con hoy 2027-01-05: el periodo actual (28 dic–28 ene) pasa a enero
      expect(remapPeriodStart('2026-12-28', 28, 1, '2027-01-05')).toBe('2027-01-01')
      expect(remapPeriodStart('2026-11-28', 28, 1, '2027-01-05')).toBe('2026-12-01')
      expect(remapPeriodStart('2026-01-28', 28, 1, '2027-01-05')).toBe('2026-02-01')
    })
    it('un inicio que no es de un periodo viejo se lleva por diferencia de año y mes', () => {
      expect(remapPeriodStart('2026-11-07', 1, 15, '2026-12-10')).toBe('2026-10-15')
    })
    it('mismo día → identidad', () => {
      expect(remapPeriodStart('2026-11-07', 5, 5, '2026-12-10')).toBe('2026-11-07')
    })
    it('fuerza bruta 1..28 × 1..28 sobre 48 meses: actual → actual, inyectiva, monótona; mismo día → identidad', () => {
      const todays = ['2026-01-01', '2026-02-14', '2026-02-28', '2026-06-15', '2026-12-10', '2026-12-31']
      for (const today of todays) {
        for (let oldDay = 1; oldDay <= 28; oldDay++) {
          for (let newDay = 1; newDay <= 28; newDay++) {
            const ctx = `${today} ${oldDay}→${newDay}`
            expect(remapPeriodStart(getPeriod(today, oldDay).start, oldDay, newDay, today), ctx).toBe(getPeriod(today, newDay).start)
            let p = shiftPeriod(getPeriod(today, oldDay), oldDay, -24)
            let prev = ''
            for (let i = 0; i < 48; i++) {
              const m = remapPeriodStart(p.start, oldDay, newDay, today)
              if (oldDay === newDay) expect(m, ctx).toBe(p.start)
              expect(m > prev, `${ctx} ${p.start}`).toBe(true)
              expect(Number(m.slice(8)), ctx).toBe(newDay)
              prev = m
              p = shiftPeriod(p, oldDay, 1)
            }
          }
        }
      }
    })
  })
})
