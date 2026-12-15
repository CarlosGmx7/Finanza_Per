import { remapPeriodStart } from '@/domain/period'
import type { Allocation, AntType, Category, Debt, DebtAdjustment, FixedPayment, Id, IncomeType, ISODate, Profile, Transaction } from '@/domain/types'
import { DEFAULT_ANT_TYPES, DEFAULT_CATEGORIES, DEFAULT_INCOME_TYPES, DEFAULT_PROFILE } from './defaults'
import type { FinanceData, FinanceRepo, New } from './repo'

export interface StorageLike {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

const KEY = 'finanza-demo'
const emptyData = (): FinanceData => ({
  profile: { ...DEFAULT_PROFILE },
  categories: [],
  antTypes: [],
  incomeTypes: [],
  fixedPayments: [],
  debts: [],
  transactions: [],
  allocations: [],
  debtAdjustments: [],
})

/** Solo pruebas E2E (modo demo): `window.__failNext = 'addAllocations'` hace fallar esa operación una vez. */
function failOnce(op: string) {
  if (process.env.NEXT_PUBLIC_DEMO !== '1') return
  const w = window as unknown as { __failNext?: string }
  if (w.__failNext === op) {
    w.__failNext = undefined
    throw new Error(`fallo simulado: ${op}`)
  }
}

/** Igual que el trigger `check_period_start_day` de la BD: una llave de periodo debe usar el día de inicio actual. */
function checkPeriodStart(d: FinanceData, periodStart: ISODate) {
  if (Number(periodStart.slice(8, 10)) !== d.profile.monthStartDay) throw new Error(`period_start ${periodStart} no usa el día de inicio de mes actual`)
}

export class LocalRepo implements FinanceRepo {
  constructor(private readonly storage: StorageLike = window.localStorage) {}

  private read(): FinanceData {
    const raw = this.storage.getItem(KEY)
    if (!raw) return emptyData()
    try {
      const parsed = JSON.parse(raw) as Partial<FinanceData>
      return { ...emptyData(), ...parsed, profile: { ...DEFAULT_PROFILE, ...parsed.profile } }
    } catch {
      return emptyData()
    }
  }
  private write(d: FinanceData) {
    this.storage.setItem(KEY, JSON.stringify(d))
  }
  private mutate<R>(fn: (d: FinanceData) => R): R {
    const d = this.read()
    const r = fn(d)
    this.write(d)
    return r
  }
  private upsert<T extends { id: Id }>(list: T[], item: Omit<T, 'id'> & { id?: Id }): T {
    const saved = { ...item, id: item.id ?? crypto.randomUUID() } as T
    const i = list.findIndex((x) => x.id === saved.id)
    if (i >= 0) list[i] = saved
    else list.push(saved)
    return saved
  }

  async loadAll() {
    failOnce('loadAll')
    return this.read()
  }
  async exportAll() {
    return this.read()
  }
  async saveProfile(patch: Partial<Profile>) {
    this.mutate((d) => void (d.profile = { ...d.profile, ...patch }))
  }
  async changeMonthStartDay(newDay: number, today: ISODate) {
    if (!Number.isInteger(newDay) || newDay < 1 || newDay > 28) throw new Error('month_start_day_invalido')
    failOnce('changeMonthStartDay')
    this.mutate((d) => {
      const oldDay = d.profile.monthStartDay
      if (oldDay === newDay) return
      const remap = (start: ISODate) => remapPeriodStart(start, oldDay, newDay, today)
      d.allocations = d.allocations.map((a) => ({ ...a, periodStart: remap(a.periodStart) }))
      d.transactions = d.transactions.map((t) => (t.kind === 'pago_fijo' ? { ...t, periodStart: remap(t.periodStart) } : t))
      d.profile = { ...d.profile, monthStartDay: newDay }
    })
  }
  async upsertCategory(c: New<Category> & { id?: Id }) {
    return this.mutate((d) => this.upsert(d.categories, c))
  }
  async removeCategory(id: Id) {
    this.mutate((d) => {
      const used =
        d.transactions.some((t) => t.kind === 'gasto' && t.categoryId === id) ||
        d.allocations.some((a) => a.bucket === 'categoria' && a.bucketId === id) ||
        d.fixedPayments.some((f) => f.categoryId === id)
      if (used) {
        const c = d.categories.find((x) => x.id === id)
        if (c) c.archived = true
      } else d.categories = d.categories.filter((x) => x.id !== id)
    })
  }
  async upsertAntType(t: New<AntType> & { id?: Id }) {
    return this.mutate((d) => this.upsert(d.antTypes, t))
  }
  async removeAntType(id: Id) {
    this.mutate((d) => {
      if (d.transactions.some((t) => t.kind === 'gasto' && t.antTypeId === id)) {
        const a = d.antTypes.find((x) => x.id === id)
        if (a) a.archived = true
      } else d.antTypes = d.antTypes.filter((x) => x.id !== id)
    })
  }
  async seedAntTypes() {
    this.mutate((d) => {
      if (d.antTypes.length === 0)
        d.antTypes = DEFAULT_ANT_TYPES.map((t, i) => ({ ...t, id: crypto.randomUUID(), sortOrder: i, archived: false }))
    })
  }
  async upsertIncomeType(t: New<IncomeType> & { id?: Id }) {
    return this.mutate((d) => this.upsert(d.incomeTypes, t))
  }
  async upsertFixedPayment(f: New<FixedPayment> & { id?: Id }) {
    return this.mutate((d) => this.upsert(d.fixedPayments, f))
  }
  async removeFixedPayment(id: Id) {
    this.mutate((d) => {
      const f = d.fixedPayments.find((x) => x.id === id)
      if (f) f.active = false
    })
  }
  async upsertDebt(x: New<Debt> & { id?: Id }) {
    return this.mutate((d) => this.upsert(d.debts, x))
  }
  async removeDebt(id: Id) {
    this.mutate((d) => {
      if (d.fixedPayments.some((f) => f.debtId === id) || d.transactions.some((t) => t.kind === 'abono' && t.debtId === id))
        throw new Error('deuda_en_uso')
      d.debts = d.debts.filter((x) => x.id !== id)
      d.debtAdjustments = d.debtAdjustments.filter((x) => x.debtId !== id)
    })
  }
  async addTransaction(t: New<Transaction>) {
    failOnce('addTransaction')
    return this.mutate((d) => {
      if (t.kind === 'pago_fijo') checkPeriodStart(d, t.periodStart)
      const saved = { ...t, id: crypto.randomUUID(), createdAt: new Date().toISOString() } as Transaction
      d.transactions.push(saved)
      return saved
    })
  }
  async updateTransaction(t: Transaction) {
    this.mutate((d) => {
      const i = d.transactions.findIndex((x) => x.id === t.id)
      const prev = d.transactions[i]
      if (t.kind === 'pago_fijo' && (prev?.kind !== 'pago_fijo' || prev.periodStart !== t.periodStart)) checkPeriodStart(d, t.periodStart)
      if (i >= 0) d.transactions[i] = { ...t, createdAt: d.transactions[i].createdAt } // reemplazo completo: sin antTypeId si ya no es gasto
    })
  }
  async removeTransaction(id: Id) {
    this.mutate((d) => void (d.transactions = d.transactions.filter((x) => x.id !== id)))
  }
  async addAllocations(a: New<Allocation>[]) {
    failOnce('addAllocations')
    this.mutate((d) => {
      for (const x of a) checkPeriodStart(d, x.periodStart)
      d.allocations.push(...a.map((x) => ({ ...x, id: crypto.randomUUID() })))
    })
  }
  async addDebtAdjustment(a: New<DebtAdjustment>) {
    this.mutate((d) => void d.debtAdjustments.push({ ...a, id: crypto.randomUUID(), createdAt: new Date().toISOString() }))
  }
  async seedDefaults() {
    this.mutate((d) => {
      if (d.categories.length === 0)
        d.categories = DEFAULT_CATEGORIES.map((c, i) => ({ ...c, id: crypto.randomUUID(), sortOrder: i, archived: false }))
      if (d.incomeTypes.length === 0) d.incomeTypes = DEFAULT_INCOME_TYPES.map((t) => ({ ...t, id: crypto.randomUUID() }))
    })
  }
  async deleteAccount() {
    this.storage.removeItem(KEY)
  }
}
