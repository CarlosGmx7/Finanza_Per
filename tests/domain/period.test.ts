import { describe, it, expect } from 'vitest'
import { getPeriod, shiftPeriod, dueDateInPeriod, inPeriod, normalizePeriodStart } from '@/domain/period'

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
  it('normalizePeriodStart lleva un inicio guardado al periodo vigente que más se le solapa', () => {
    expect(normalizePeriodStart('2026-12-05', 5)).toBe('2026-12-05')
    // día 1 → día 5: el periodo viejo de diciembre cae casi todo en el nuevo que empieza el 5 de diciembre
    expect(normalizePeriodStart('2026-12-01', 5)).toBe('2026-12-05')
    // día 5 → día 1
    expect(normalizePeriodStart('2026-12-05', 1)).toBe('2026-12-01')
    // día 28 → día 1: 28 dic–28 ene cae casi todo en enero
    expect(normalizePeriodStart('2026-12-28', 1)).toBe('2027-01-01')
    // empate (1 → 16 en un mes de 30 días): se queda con el que empieza dentro del mes del periodo viejo
    expect(normalizePeriodStart('2026-11-01', 16)).toBe('2026-11-16')
  })
})
