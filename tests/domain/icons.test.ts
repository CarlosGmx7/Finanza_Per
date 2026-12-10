import { describe, expect, it } from 'vitest'
import * as lucideReact from 'lucide-react'
import { ICONS, ICON_GROUPS, searchIcons } from '@/ui/icons/catalog'

describe('ICONS', () => {
  it('tiene entre 140 y 170 íconos', () => {
    expect(ICONS.length).toBeGreaterThanOrEqual(140)
    expect(ICONS.length).toBeLessThanOrEqual(170)
  })
  it('nombres únicos y existentes en lucide-react', () => {
    expect(new Set(ICONS.map((i) => i.name)).size).toBe(ICONS.length)
    for (const i of ICONS) expect(i.name in lucideReact, i.name).toBe(true)
  })
  it('cada grupo tiene al menos 8', () => {
    for (const g of ICON_GROUPS) expect(ICONS.filter((i) => i.group === g).length, g).toBeGreaterThanOrEqual(8)
  })
  it('keywords en minúsculas sin tildes', () => {
    for (const i of ICONS) for (const k of i.keywords) expect(k).toBe(k.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''))
  })
})

describe('searchIcons', () => {
  it("'bus' incluye un ícono de Transporte", () => {
    expect(searchIcons('bus').some((i) => i.group === 'Transporte')).toBe(true)
  })
  it("'medico' sin tilde encuentra Salud", () => {
    expect(searchIcons('medico').some((i) => i.group === 'Salud')).toBe(true)
    expect(searchIcons('MÉDICO').some((i) => i.group === 'Salud')).toBe(true)
  })
  it("'' devuelve todos", () => {
    expect(searchIcons('')).toHaveLength(ICONS.length)
  })
  it('busca por nombre de grupo', () => {
    expect(searchIcons('educacion').some((i) => i.group === 'Educación')).toBe(true)
  })
})
