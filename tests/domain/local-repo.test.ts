import { beforeEach, describe, expect, it } from 'vitest'
import { LocalRepo } from '@/data/local-repo'
import { computeBudget } from '@/domain/budget'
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


describe('LocalRepo changeMonthStartDay', () => {
  const TODAY = '2026-12-10'
  async function setup() {
    const cat = await repo.upsertCategory({ name: 'Comida', icon: 'Bus', color: '#000000', sortOrder: 0, archived: false })
    const fx = await repo.upsertFixedPayment({ name: 'Luz', amount: 50000, dayOfMonth: 20, categoryId: cat.id, debtId: null, active: true })
    await repo.addTransaction({ kind: 'ingreso', date: '2026-12-01', amount: 1000000, incomeTypeId: 'i', note: null })
    await repo.addAllocations([
      { date: '2026-12-01', periodStart: '2026-12-01', bucket: 'categoria', bucketId: cat.id, amount: 300000 },
      { date: '2026-12-01', periodStart: '2026-12-01', bucket: 'fijo', bucketId: fx.id, amount: 50000 },
      { date: '2026-11-01', periodStart: '2026-11-01', bucket: 'categoria', bucketId: cat.id, amount: 200000 },
      { date: '2026-11-01', periodStart: '2026-11-01', bucket: 'fijo', bucketId: fx.id, amount: 50000 },
    ])
    await repo.addTransaction({ kind: 'pago_fijo', date: '2026-11-20', amount: 50000, fixedPaymentId: fx.id, periodStart: '2026-11-01', interest: 0, principal: 0, note: null })
    await repo.addTransaction({ kind: 'gasto', date: '2026-12-05', amount: 100000, categoryId: cat.id, note: null })
    return { cat, fx }
  }
  const budget = (d: Awaited<ReturnType<LocalRepo['loadAll']>>, viewDate?: string) =>
    computeBudget({ transactions: d.transactions, allocations: d.allocations, categories: d.categories, fixedPayments: d.fixedPayments, today: TODAY, monthStartDay: d.profile.monthStartDay, viewDate })

  it('1 → 15 conserva lo asignado y las reservas del periodo actual y mueve los anteriores en orden', async () => {
    const { cat, fx } = await setup()
    const before = budget(await repo.loadAll())
    await repo.changeMonthStartDay(15, TODAY)
    const d = await repo.loadAll()
    expect(d.profile.monthStartDay).toBe(15)
    const after = budget(d)
    expect(after.period.start).toBe('2026-11-15')
    expect(after.categories.find((c) => c.categoryId === cat.id)?.assigned).toBe(300000)
    expect(after.fixed.find((f) => f.fixedPaymentId === fx.id)).toMatchObject({ reserved: 50000, status: 'apartado' })
    expect(after.apartadoFijos).toBe(before.apartadoFijos)
    expect(after.porAsignar).toBe(before.porAsignar)
    // el mes anterior queda en el periodo anterior, con su pago
    const prev = budget(d, '2026-10-20')
    expect(prev.period.start).toBe('2026-10-15')
    expect(prev.categories.find((c) => c.categoryId === cat.id)?.assigned).toBe(200000)
    expect(prev.fixed.find((f) => f.fixedPaymentId === fx.id)).toMatchObject({ status: 'pagado' })
    const pf = d.transactions.find((t) => t.kind === 'pago_fijo')
    expect(pf).toMatchObject({ periodStart: '2026-10-15', date: '2026-11-20' })
  })

  it('mismo día no cambia nada; día fuera de 1–28 falla sin tocar los datos', async () => {
    await setup()
    const before = storage.getItem('finanza-demo')
    await repo.changeMonthStartDay(1, TODAY)
    expect(storage.getItem('finanza-demo')).toBe(before)
    await expect(repo.changeMonthStartDay(29, TODAY)).rejects.toThrow()
    await expect(repo.changeMonthStartDay(0, TODAY)).rejects.toThrow()
    expect(storage.getItem('finanza-demo')).toBe(before)
  })
})

describe('LocalRepo llaves de periodo', () => {
  it('rechaza asignaciones y pagos fijos con una llave que no usa el día de inicio actual (cliente desactualizado)', async () => {
    await repo.changeMonthStartDay(15, '2026-12-10')
    const before = storage.getItem('finanza-demo')
    await expect(repo.addAllocations([{ date: '2026-12-01', periodStart: '2026-12-01', bucket: 'categoria', bucketId: 'c', amount: 5 }])).rejects.toThrow(/period_start/)
    const pf = { kind: 'pago_fijo' as const, date: '2026-12-01', amount: 5, fixedPaymentId: 'f', periodStart: '2026-12-01', interest: 0, principal: 0, note: null }
    await expect(repo.addTransaction(pf)).rejects.toThrow(/period_start/)
    expect(storage.getItem('finanza-demo')).toBe(before)
    await repo.addAllocations([{ date: '2026-12-01', periodStart: '2026-11-15', bucket: 'categoria', bucketId: 'c', amount: 5 }])
    const ok = await repo.addTransaction({ ...pf, periodStart: '2026-11-15' })
    if (ok.kind !== 'pago_fijo') throw new Error('tipo inesperado')
    await expect(repo.updateTransaction({ ...ok, periodStart: '2026-12-01' })).rejects.toThrow(/period_start/)
    await repo.updateTransaction({ ...ok, amount: 6 })
    expect((await repo.loadAll()).transactions[0]).toMatchObject({ amount: 6, periodStart: '2026-11-15' })
  })
})
