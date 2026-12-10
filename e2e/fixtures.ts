import type { Page } from '@playwright/test'
import { DEFAULT_CATEGORIES, DEFAULT_INCOME_TYPES, DEFAULT_PROFILE } from '../src/data/defaults'
import type { FinanceData } from '../src/data/repo'
import { getPeriod } from '../src/domain/period'

const KEY = 'finanza-demo'

const localToday = (): string => {
  const d = new Date()
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

/**
 * Datos de demostración para el periodo actual (fechas relativas a hoy):
 * Disponible 180.000 (Comida 150.000 + Ocio 5.000 + Transporte 25.000), Ocio en "alerta",
 * Por asignar 650.000 y un pago fijo (Spotify) pendiente.
 */
export function demoData(overrides: Partial<FinanceData> = {}): FinanceData {
  const profile = { ...DEFAULT_PROFILE, displayName: 'Carlos', currency: 'COP' as const, locale: 'es-CO', monthStartDay: 1, onboarded: true }
  const start = getPeriod(localToday(), profile.monthStartDay).start
  const categories = DEFAULT_CATEGORIES.map((c, i) => ({ ...c, id: `cat-${c.name}`, sortOrder: i, archived: false }))
  const incomeTypes = DEFAULT_INCOME_TYPES.map((t, i) => ({ ...t, id: `inc-${i}` }))
  const id = (name: string) => `cat-${name}`
  const alloc = (name: string, amount: number, n: number) => ({ id: `al-${n}`, date: start, periodStart: start, bucket: 'categoria' as const, bucketId: id(name), amount })
  const data: FinanceData = {
    profile,
    categories,
    incomeTypes,
    fixedPayments: [{ id: 'fx-spotify', name: 'Spotify', amount: 20000, dayOfMonth: 28, categoryId: id('Ocio'), debtId: null, active: true }],
    debts: [],
    transactions: [
      { id: 'tx-ingreso', kind: 'ingreso', date: start, amount: 1000000, incomeTypeId: 'inc-0', note: null },
      { id: 'tx-g1', kind: 'gasto', date: start, amount: 50000, categoryId: id('Comida'), note: null },
      { id: 'tx-g2', kind: 'gasto', date: start, amount: 95000, categoryId: id('Ocio'), note: null },
      { id: 'tx-g3', kind: 'gasto', date: start, amount: 25000, categoryId: id('Transporte'), note: null },
    ],
    allocations: [alloc('Comida', 200000, 1), alloc('Ocio', 100000, 2), alloc('Transporte', 50000, 3)],
    debtAdjustments: [],
  }
  return { ...data, ...overrides }
}

/** Precarga `localStorage['finanza-demo']` antes de que cargue la app (solo si aún no hay datos). */
export async function seedDemo(page: Page, overrides: Partial<FinanceData> = {}): Promise<void> {
  const json = JSON.stringify(demoData(overrides))
  await page.addInitScript(
    ([key, value]) => {
      if (!window.localStorage.getItem(key)) window.localStorage.setItem(key, value)
    },
    [KEY, json],
  )
}
