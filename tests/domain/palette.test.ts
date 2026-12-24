import { describe, expect, it } from 'vitest'
import { CATEGORY_COLORS, contrastRatio, onColor } from '@/ui/icons/palette'

const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
const dist = (a: string, b: string) => {
  const [x, y] = [rgb(a), rgb(b)]
  return Math.sqrt(x.reduce((s, v, i) => s + (v - y[i]) ** 2, 0))
}

// Los demás (negro, blanco, pastel…) se distinguen del fondo por el borde.
const BASE = CATEGORY_COLORS.slice(0, 12)

describe('CATEGORY_COLORS', () => {
  it('tiene 30 colores con ids y valores claros únicos', () => {
    expect(CATEGORY_COLORS).toHaveLength(30)
    expect(new Set(CATEGORY_COLORS.map((c) => c.id)).size).toBe(30)
    expect(new Set(CATEGORY_COLORS.map((c) => c.light)).size).toBe(30)
  })
  it('light de los 12 base contrasta >= 3 con blanco', () => {
    for (const c of BASE) expect(contrastRatio(c.light, '#FFFFFF'), c.id).toBeGreaterThanOrEqual(3)
  })
  it('dark de los 12 base contrasta >= 3 con la tarjeta oscura', () => {
    for (const c of BASE) expect(contrastRatio(c.dark, '#121418'), c.id).toBeGreaterThanOrEqual(3)
  })
  it('ningún par es casi igual', () => {
    for (const key of ['light', 'dark'] as const)
      for (let i = 0; i < CATEGORY_COLORS.length; i++)
        for (let j = i + 1; j < CATEGORY_COLORS.length; j++)
          expect(dist(CATEGORY_COLORS[i][key], CATEGORY_COLORS[j][key]), `${key} ${i}-${j}`).toBeGreaterThan(40)
  })
  it('contrastRatio blanco/negro es 21', () => {
    expect(contrastRatio('#FFFFFF', '#000000')).toBeCloseTo(21, 5)
  })
})

describe('onColor', () => {
  it('elige texto oscuro sobre acentos claros y blanco sobre oscuros', () => {
    expect(onColor('#4DA8FF')).toBe('#04101F')
    expect(onColor('#FBBF24')).toBe('#04101F')
    expect(onColor('#047857')).toBe('#FFFFFF')
    for (const c of CATEGORY_COLORS) for (const hex of [c.light, c.dark]) expect(contrastRatio(onColor(hex), hex)).toBeGreaterThanOrEqual(4.5)
  })
})

describe('contraste del cuadro "Por asignar" (accent/10 sobre blanco)', () => {
  const mix = (hex: string, a: number) =>
    '#' + [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * a + 255 * (1 - a)).toString(16).padStart(2, '0')).join('')
  const lightAccents = ['#10B981', ...['azul', 'violeta', 'rosa', 'naranja', 'turquesa', 'indigo'].map((id) => CATEGORY_COLORS.find((c) => c.id === id)!.light)]
  it('el texto principal (#1F2024) pasa 4.5:1 con los 7 acentos claros', () => {
    expect(lightAccents).toHaveLength(7)
    for (const a of lightAccents) expect(contrastRatio('#1F2024', mix(a, 0.1)), a).toBeGreaterThanOrEqual(4.5)
  })
})
