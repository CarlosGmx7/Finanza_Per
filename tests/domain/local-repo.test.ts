import { beforeEach, describe, expect, it } from 'vitest'
import { LocalRepo } from '@/data/local-repo'
import { DEFAULT_CATEGORIES, DEFAULT_INCOME_TYPES } from '@/data/defaults'
import { ICONS } from '@/ui/icons/catalog'
import { CATEGORY_COLORS } from '@/ui/icons/palette'

function memoryStorage() {
  const m = new Map<string, string>()
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
    m,
  }
}

let storage: ReturnType<typeof memoryStorage>
let repo: LocalRepo
beforeEach(() => {
  storage = memoryStorage()
  repo = new LocalRepo(storage)
})

describe('defaults', () => {
  it('10 categorías con íconos del catálogo y colores distintos de la paleta', () => {
    expect(DEFAULT_CATEGORIES.map((c) => c.name)).toEqual(['Comida', 'Mercado', 'Transporte', 'Hogar', 'Servicios', 'Salud', 'Ocio', 'Ropa', 'Educación', 'Otros'])
    for (const c of DEFAULT_CATEGORIES) expect(ICONS.some((i) => i.name === c.icon), c.icon).toBe(true)
    const lights = CATEGORY_COLORS.map((c) => c.light)
    for (const c of DEFAULT_CATEGORIES) expect(lights).toContain(c.color)
    expect(new Set(DEFAULT_CATEGORIES.map((c) => c.color)).size).toBe(10)
    expect(DEFAULT_INCOME_TYPES).toEqual([{ name: 'Salario', isExtra: false }, { name: 'Ingreso ocasional', isExtra: true }])
  })
})

describe('LocalRepo', () => {
  it('arranca con perfil por defecto', async () => {
    const d = await repo.loadAll()
    expect(d.profile).toEqual({ displayName: '', currency: 'COP', locale: 'es-CO', monthStartDay: 1, theme: 'system', accent: '#10B981', debtMode: 'seguimiento', debtSuggestPct: 0.3, language: 'es', onboarded: false })
    expect(d.categories).toEqual([])
  })
  it('seedDefaults es idempotente', async () => {
    await repo.seedDefaults()
    await repo.seedDefaults()
    const d = await repo.loadAll()
    expect(d.categories).toHaveLength(10)
    expect(d.incomeTypes).toHaveLength(2)
  })
  it('saveProfile persiste', async () => {
    await repo.saveProfile({ displayName: 'Ana', onboarded: true })
    const d = await new LocalRepo(storage).loadAll()
    expect(d.profile.displayName).toBe('Ana')
    expect(d.profile.onboarded).toBe(true)
  })
  it('addTransaction + loadAll la devuelve con id', async () => {
    await repo.seedDefaults()
    const cat = (await repo.loadAll()).categories[0]
    const t = await repo.addTransaction({ kind: 'gasto', date: '2026-12-01', amount: 5000, categoryId: cat.id, note: null })
    expect(t.id).toBeTruthy()
    expect((await repo.loadAll()).transactions).toEqual([t])
  })
  it('updateTransaction y removeTransaction', async () => {
    await repo.seedDefaults()
    const cat = (await repo.loadAll()).categories[0]
    const t = await repo.addTransaction({ kind: 'gasto', date: '2026-12-01', amount: 5000, categoryId: cat.id, note: null })
    await repo.updateTransaction({ ...t, amount: 7000 })
    expect((await repo.loadAll()).transactions[0].amount).toBe(7000)
    await repo.removeTransaction(t.id)
    expect((await repo.loadAll()).transactions).toEqual([])
  })
  it('removeCategory archiva si tiene movimientos', async () => {
    await repo.seedDefaults()
    const cat = (await repo.loadAll()).categories[0]
    await repo.addTransaction({ kind: 'gasto', date: '2026-12-01', amount: 5000, categoryId: cat.id, note: null })
    await repo.removeCategory(cat.id)
    const c = (await repo.loadAll()).categories.find((x) => x.id === cat.id)
    expect(c?.archived).toBe(true)
  })
  it('removeCategory archiva si tiene asignaciones o pagos fijos', async () => {
    await repo.seedDefaults()
    const [a, b] = (await repo.loadAll()).categories
    await repo.addAllocations([{ date: '2026-12-01', periodStart: '2026-12-01', bucket: 'categoria', bucketId: a.id, amount: 100 }])
    await repo.upsertFixedPayment({ name: 'Luz', amount: 100, dayOfMonth: 5, categoryId: b.id, debtId: null, active: true })
    await repo.removeCategory(a.id)
    await repo.removeCategory(b.id)
    const d = await repo.loadAll()
    expect(d.categories.find((x) => x.id === a.id)?.archived).toBe(true)
    expect(d.categories.find((x) => x.id === b.id)?.archived).toBe(true)
  })
  it('removeCategory borra si no se usa', async () => {
    await repo.seedDefaults()
    const cat = (await repo.loadAll()).categories[0]
    await repo.removeCategory(cat.id)
    expect((await repo.loadAll()).categories.find((x) => x.id === cat.id)).toBeUndefined()
  })
  it('upsertCategory crea y actualiza', async () => {
    const c = await repo.upsertCategory({ name: 'X', icon: 'Bus', color: '#000000', sortOrder: 0, archived: false })
    const u = await repo.upsertCategory({ ...c, name: 'Y' })
    expect(u.id).toBe(c.id)
    const d = await repo.loadAll()
    expect(d.categories).toHaveLength(1)
    expect(d.categories[0].name).toBe('Y')
  })
  it('removeFixedPayment desactiva', async () => {
    const cat = await repo.upsertCategory({ name: 'X', icon: 'Bus', color: '#000000', sortOrder: 0, archived: false })
    const f = await repo.upsertFixedPayment({ name: 'Luz', amount: 100, dayOfMonth: 5, categoryId: cat.id, debtId: null, active: true })
    await repo.removeFixedPayment(f.id)
    expect((await repo.loadAll()).fixedPayments[0].active).toBe(false)
  })
  it('removeDebt borra la deuda y sus ajustes', async () => {
    const d = await repo.upsertDebt({ name: 'D', lender: null, monthlyRate: 0.02, installment: 100, paymentDay: 5, startDate: '2026-01-01', startingBalance: 1000 })
    await repo.addDebtAdjustment({ debtId: d.id, date: '2026-02-01', balance: 900 })
    await repo.removeDebt(d.id)
    const all = await repo.loadAll()
    expect(all.debts).toEqual([])
    expect(all.debtAdjustments).toEqual([])
  })
  it('exportAll devuelve lo mismo que loadAll y deleteAccount limpia', async () => {
    await repo.seedDefaults()
    expect(await repo.exportAll()).toEqual(await repo.loadAll())
    await repo.deleteAccount()
    expect(storage.m.size).toBe(0)
    expect((await repo.loadAll()).categories).toEqual([])
  })
  it('loadAll devuelve copias (no comparte estado mutable)', async () => {
    await repo.seedDefaults()
    const d = await repo.loadAll()
    d.categories.length = 0
    expect((await repo.loadAll()).categories).toHaveLength(10)
  })
  it('removeDebt falla si hay pagos fijos o abonos que la usan', async () => {
    const cat = await repo.upsertCategory({ name: 'X', icon: 'Bus', color: '#000000', sortOrder: 0, archived: false })
    const d = await repo.upsertDebt({ name: 'D', lender: null, monthlyRate: 0.02, installment: 100, paymentDay: 5, startDate: '2026-01-01', startingBalance: 1000 })
    await repo.upsertFixedPayment({ name: 'Cuota', amount: 100, dayOfMonth: 5, categoryId: cat.id, debtId: d.id, active: true })
    await expect(repo.removeDebt(d.id)).rejects.toThrow('deuda_en_uso')
    const d2 = await repo.upsertDebt({ name: 'E', lender: null, monthlyRate: 0, installment: 0, paymentDay: 5, startDate: '2026-01-01', startingBalance: 10 })
    await repo.addTransaction({ kind: 'abono', date: '2026-02-01', amount: 5, debtId: d2.id, mode: 'plazo', note: null })
    await expect(repo.removeDebt(d2.id)).rejects.toThrow('deuda_en_uso')
  })
  it('JSON corrupto cae a datos vacíos', async () => {
    storage.setItem('finanza-demo', '{no es json')
    expect((await repo.loadAll()).categories).toEqual([])
  })
})

describe('LocalRepo createdAt', () => {
  it('sella createdAt en movimientos y ajustes y lo conserva al editar', async () => {
    const tx = await repo.addTransaction({ kind: 'saldo_inicial', date: '2026-12-01', amount: 100, note: null })
    expect(tx.createdAt).toMatch(/^\d{4}-\d{2}-\d{2}T/)
    await repo.updateTransaction({ ...tx, amount: 200, createdAt: undefined })
    const d = await repo.loadAll()
    expect(d.transactions[0]).toMatchObject({ amount: 200, createdAt: tx.createdAt })
    await repo.addDebtAdjustment({ debtId: 'd1', date: '2026-12-01', balance: 5 })
    expect((await repo.loadAll()).debtAdjustments[0].createdAt).toMatch(/^\d{4}-\d{2}-\d{2}T/)
  })
})

