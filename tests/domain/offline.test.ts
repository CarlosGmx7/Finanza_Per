import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { applyOps, isNetworkError, OfflineRepo, type OfflineInner, type Op } from '@/data/offline'
import type { FinanceData } from '@/data/repo'
import type { Allocation, Transaction } from '@/domain/types'

const base = (): FinanceData => ({
  profile: { displayName: 'Ana', currency: 'COP', locale: 'es-CO', monthStartDay: 1, theme: 'system', accent: '#10B981', accentDark: '#4DA8FF', debtMode: 'seguimiento', debtSuggestPct: 0.3, language: 'es', onboarded: true },
  categories: [{ id: 'c1', name: 'Comida', icon: 'x', color: '#000', sortOrder: 0, archived: false }],
  antTypes: [],
  incomeTypes: [],
  fixedPayments: [],
  debts: [],
  transactions: [{ id: 't1', kind: 'gasto', date: '2026-12-01', amount: 1000, categoryId: 'c1', note: null }],
  allocations: [],
  debtAdjustments: [],
})
const gasto = (id: string, amount = 500): Transaction => ({ id, kind: 'gasto', date: '2026-12-02', amount, categoryId: 'c1', note: null })
const alloc = (id: string): Allocation => ({ id, date: '2026-12-01', periodStart: '2026-12-01', bucket: 'categoria', bucketId: 'c1', amount: 100 })

class MemStore {
  m = new Map<string, string>()
  getItem(k: string) {
    return this.m.get(k) ?? null
  }
  setItem(k: string, v: string) {
    this.m.set(k, v)
  }
  removeItem(k: string) {
    this.m.delete(k)
  }
}

const NET = () => new Error('TypeError: Failed to fetch')

function fakeInner(): OfflineInner & { calls: string[]; down: boolean; data: FinanceData } {
  const self = {
    calls: [] as string[],
    down: false,
    data: base(),
    guard(name: string) {
      self.calls.push(name)
      if (self.down) throw NET()
    },
    async loadAll() {
      self.guard('loadAll')
      return structuredClone(self.data)
    },
    async putTransaction(t: Transaction) {
      self.guard(`put:${t.id}`)
      if (!self.data.transactions.some((x) => x.id === t.id)) self.data.transactions.push(t)
    },
    async updateTransaction(t: Transaction) {
      self.guard(`update:${t.id}`)
      self.data.transactions = self.data.transactions.map((x) => (x.id === t.id ? t : x))
    },
    async removeTransaction(id: string) {
      self.guard(`remove:${id}`)
      self.data.transactions = self.data.transactions.filter((x) => x.id !== id)
    },
    async putAllocations(a: Allocation[]) {
      self.guard('allocs')
      self.data.allocations.push(...a.filter((x) => !self.data.allocations.some((y) => y.id === x.id)))
    },
    async upsertCategory(c: { id?: string }) {
      self.guard(`cat:${c.id}`)
      return c as never
    },
  }
  return self as never
}

let online = true
beforeEach(() => {
  online = true
  vi.stubGlobal('navigator', { get onLine() { return online } })
})
afterEach(() => vi.unstubAllGlobals())

describe('applyOps', () => {
  it('aplica altas, cambios, borrados, topes y categorías en orden', () => {
    const ops: Op[] = [
      { op: 'addTx', tx: gasto('t2') },
      { op: 'updateTx', tx: gasto('t1', 9) },
      { op: 'removeTx', id: 't2' },
      { op: 'addAlloc', rows: [alloc('a1')] },
      { op: 'upsertCategory', c: { ...base().categories[0], fixed: true } },
    ]
    const d = applyOps(base(), ops)
    expect(d.transactions).toEqual([gasto('t1', 9)])
    expect(d.allocations).toEqual([alloc('a1')])
    expect(d.categories[0].fixed).toBe(true)
  })
  it('un alta repetida no se duplica', () => {
    expect(applyOps(base(), [{ op: 'addTx', tx: gasto('t1') }]).transactions).toHaveLength(1)
  })
})

describe('isNetworkError', () => {
  it('reconoce fallas de red y no otros errores', () => {
    expect(isNetworkError(new TypeError('x'))).toBe(true)
    expect(isNetworkError(new Error('TypeError: Failed to fetch'))).toBe(true)
    expect(isNetworkError(new Error('duplicate key value'))).toBe(false)
  })
})

describe('OfflineRepo', () => {
  it('con internet guarda directo y deja copia para abrir sin conexión', async () => {
    const inner = fakeInner()
    const store = new MemStore()
    const repo = new OfflineRepo(inner, store)
    await repo.addTransaction({ kind: 'gasto', date: '2026-12-02', amount: 500, categoryId: 'c1', note: null })
    expect(inner.data.transactions).toHaveLength(2)
    await repo.loadAll()
    inner.down = true
    online = false
    const d = await new OfflineRepo(inner, store).loadAll()
    expect(d.transactions).toHaveLength(2)
    expect(repo.status().pending).toBe(0)
  })

  it('sin internet guarda en la cola, muestra el cambio y lo sube al volver, sin duplicar', async () => {
    const inner = fakeInner()
    const store = new MemStore()
    const repo = new OfflineRepo(inner, store)
    await repo.loadAll()
    inner.down = true
    online = false
    const tx = await repo.addTransaction({ kind: 'gasto', date: '2026-12-02', amount: 500, categoryId: 'c1', note: null })
    await repo.addAllocations([{ date: '2026-12-01', periodStart: '2026-12-01', bucket: 'categoria', bucketId: 'c1', amount: 100 }])
    expect(repo.status().pending).toBe(2)
    const seen = await repo.loadAll()
    expect(seen.transactions.map((t) => t.id)).toContain(tx.id)
    expect(seen.allocations).toHaveLength(1)
    expect(inner.data.transactions).toHaveLength(1)

    inner.down = false
    online = true
    await repo.flush()
    expect(repo.status().pending).toBe(0)
    expect(inner.data.transactions.map((t) => t.id)).toContain(tx.id)
    expect(inner.data.allocations).toHaveLength(1)
    await repo.flush()
    expect(inner.data.transactions).toHaveLength(2)
  })

  it('si la red se cae a mitad de la subida, sigue después en el mismo orden', async () => {
    const inner = fakeInner()
    const store = new MemStore()
    const repo = new OfflineRepo(inner, store)
    await repo.loadAll()
    online = false
    inner.down = true
    await repo.addTransaction({ kind: 'gasto', date: '2026-12-02', amount: 1, categoryId: 'c1', note: null })
    await repo.removeTransaction('t1')
    online = true
    await repo.flush()
    expect(repo.status().pending).toBe(2)
    inner.down = false
    await repo.flush()
    expect(repo.status().pending).toBe(0)
    expect(inner.data.transactions.some((t) => t.id === 't1')).toBe(false)
  })

  it('un cambio que el servidor rechaza se descarta y se cuenta como fallido', async () => {
    const inner = fakeInner()
    const repo = new OfflineRepo(inner, new MemStore())
    await repo.loadAll()
    online = false
    await repo.removeTransaction('t1')
    online = true
    inner.removeTransaction = async () => {
      throw new Error('permission denied')
    }
    await repo.flush()
    expect(repo.status()).toEqual({ pending: 0, failed: 1 })
  })

  it('sin internet y sin copia guardada, la carga falla', async () => {
    const inner = fakeInner()
    inner.down = true
    online = false
    await expect(new OfflineRepo(inner, new MemStore()).loadAll()).rejects.toThrow()
  })

  it('lo que no es del día a día pide internet', async () => {
    const inner = fakeInner()
    const repo = new OfflineRepo(inner, new MemStore())
    online = false
    await expect(repo.upsertDebt({ name: 'x' } as never)).rejects.toThrow('sin_conexion')
  })

  it('clear borra la copia y la cola', async () => {
    const inner = fakeInner()
    const store = new MemStore()
    const repo = new OfflineRepo(inner, store)
    await repo.loadAll()
    online = false
    await repo.removeTransaction('t1')
    repo.clear()
    expect(repo.status().pending).toBe(0)
    expect(repo.hasCache()).toBe(false)
  })
})
