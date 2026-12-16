import { describe, expect, it } from 'vitest'
import { keyboardInset } from '@/lib/keyboard-inset'

describe('keyboardInset', () => {
  it('si la vista no se achica, el espacio es la altura del teclado', () => expect(keyboardInset(300, 800, 800)).toBe(300))
  it('si la vista ya se achicó todo, no se agrega espacio', () => expect(keyboardInset(300, 800, 500)).toBe(0))
  it('si se achicó en parte, solo se agrega lo que falta', () => expect(keyboardInset(300, 800, 700)).toBe(200))
  it('valores raros nunca dan negativo', () => {
    expect(keyboardInset(0, 800, 900)).toBe(0)
    expect(keyboardInset(Number.NaN, 800, 800)).toBe(0)
  })
})
