import { describe, it, expect } from 'vitest'
import { formatMoney, keypadPress, keypadToMoney, type KeypadKey } from '@/domain/money'

const n = (s: string) => s.replace(/\s/g, ' ')

describe('formatMoney', () => {
  it('formats COP', () => {
    expect(n(formatMoney(1250000, 'COP', 'es-CO'))).toBe('$ 1.250.000')
    expect(n(formatMoney(1500000000, 'COP', 'es-CO'))).toBe('$ 1.500.000.000')
  })
  it('formats USD with decimals', () => {
    expect(formatMoney(125050, 'USD', 'en-US')).toBe('$1,250.50')
  })
})

describe('keypad', () => {
  it('ignores leading zeros', () => {
    const s = ['0', '0', '5'].reduce((st, k) => keypadPress(st, k as KeypadKey, 0), '')
    expect(keypadToMoney(s, 0)).toBe(5)
  })
  it('parses decimals', () => {
    expect(keypadToMoney('1250,5', 2)).toBe(125050)
  })
  it('caps at 12 digits', () => {
    expect(keypadPress('999999999999', '9', 0)).toBe('999999999999')
  })
  it('deletes', () => {
    expect(keypadPress('12', 'del', 0)).toBe('1')
  })
  it('no comma when decimals=0', () => {
    expect(keypadPress('5', ',', 0)).toBe('5')
  })
  it('limits decimals and handles comma first', () => {
    expect(keypadPress('', ',', 2)).toBe('0,')
    expect(keypadPress('1,25', '5', 2)).toBe('1,25')
    expect(keypadPress('1,2', ',', 2)).toBe('1,2')
  })
})
