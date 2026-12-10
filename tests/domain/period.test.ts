import { describe, it, expect } from 'vitest'
import { getPeriod, shiftPeriod, dueDateInPeriod, inPeriod } from '@/domain/period'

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
})
