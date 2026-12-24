import type { Allocation, Category, Id, ISODate, Profile, Transaction } from '@/domain/types'
import type { FinanceData, FinanceRepo, New } from './repo'

/**
 * Modo sin conexión. Guarda en el dispositivo la última copia de tus datos y una cola de cambios del día a día
 * (movimientos, topes y la opción "fijo" de una categoría). Sin internet, la app abre con la copia más la cola;
 * al volver la conexión, la cola se sube en orden. Las altas llevan id propio, así que reintentar no duplica nada.
 * Lo demás (deudas, ajustes, pagos fijos nuevos…) pide internet.
 */

export type Op =
  | { op: 'addTx'; tx: Transaction }
  | { op: 'updateTx'; tx: Transaction }
  | { op: 'removeTx'; id: Id }
  | { op: 'addAlloc'; rows: Allocation[] }
  | { op: 'upsertCategory'; c: Category }

/** Lo que necesita del repositorio remoto: el de Supabase con altas idempotentes por id. */
export type OfflineInner = FinanceRepo & {
  putTransaction(t: Transaction): Promise<void>
  putAllocations(a: Allocation[]): Promise<void>
}

export interface KV {
  getItem(k: string): string | null
  setItem(k: string, v: string): void
  removeItem(k: string): void
}

export interface OfflineStatus {
  pending: number
  failed: number
}

export const OFFLINE_ERROR = 'sin_conexion'
const CACHE = 'finanza-offline:cache'
const QUEUE = 'finanza-offline:queue'
const FAILED = 'finanza-offline:failed'

const isOffline = () => typeof navigator !== 'undefined' && navigator.onLine === false

/** Falla de red (no un rechazo del servidor): sin internet, o fetch que no llegó. */
export function isNetworkError(e: unknown): boolean {
  if (e instanceof TypeError) return true
  const msg = e instanceof Error ? e.message : String(e)
  return /failed to fetch|networkerror|load failed|fetch failed|network request failed/i.test(msg)
}

/** La copia más los cambios en cola, en orden. Pura: no toca la copia original. */
export function applyOps(data: FinanceData, ops: Op[]): FinanceData {
  const d: FinanceData = { ...data, transactions: [...data.transactions], allocations: [...data.allocations], categories: [...data.categories] }
  for (const o of ops) {
    if (o.op === 'addTx') {
      if (!d.transactions.some((t) => t.id === o.tx.id)) d.transactions.push(o.tx)
    } else if (o.op === 'updateTx') d.transactions = d.transactions.map((t) => (t.id === o.tx.id ? o.tx : t))
    else if (o.op === 'removeTx') d.transactions = d.transactions.filter((t) => t.id !== o.id)
    else if (o.op === 'addAlloc') d.allocations.push(...o.rows.filter((r) => !d.allocations.some((a) => a.id === r.id)))
    else if (o.op === 'upsertCategory') d.categories = d.categories.map((c) => (c.id === o.c.id ? o.c : c))
  }
  return d
}

const uuid = () => crypto.randomUUID()

export class OfflineRepo implements FinanceRepo {
  private listeners = new Set<(s: OfflineStatus) => void>()
  private flushing: Promise<void> | null = null

  constructor(
    private readonly inner: OfflineInner,
    private readonly store: KV,
  ) {}

  // --- almacenamiento ---
  private read<T>(k: string, fallback: T): T {
    try {
      const v = this.store.getItem(k)
      return v ? (JSON.parse(v) as T) : fallback
    } catch {
      return fallback
    }
  }
  private write(k: string, v: unknown) {
    try {
      this.store.setItem(k, JSON.stringify(v))
    } catch {
      // almacenamiento lleno o bloqueado: se sigue sin copia
    }
  }
  private queue(): Op[] {
    return this.read<Op[]>(QUEUE, [])
  }
  private setQueue(q: Op[]) {
    this.write(QUEUE, q)
    this.emit()
  }

  // --- estado para la interfaz ---
  status(): OfflineStatus {
    return { pending: this.queue().length, failed: this.read<number>(FAILED, 0) }
  }
  subscribe(fn: (s: OfflineStatus) => void): () => void {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  }
  private emit() {
    const s = this.status()
    this.listeners.forEach((fn) => fn(s))
  }
  hasCache(): boolean {
    return this.read<FinanceData | null>(CACHE, null) !== null
  }
  clearFailed() {
    this.store.removeItem(FAILED)
    this.emit()
  }
  /** Al cerrar sesión: borra la copia y la cola de este dispositivo. */
  clear() {
    this.store.removeItem(CACHE)
    this.store.removeItem(QUEUE)
    this.store.removeItem(FAILED)
    this.emit()
  }

  // --- subir la cola ---
  private run(o: Op): Promise<unknown> {
    switch (o.op) {
      case 'addTx':
        return this.inner.putTransaction(o.tx)
      case 'updateTx':
        return this.inner.updateTransaction(o.tx)
      case 'removeTx':
        return this.inner.removeTransaction(o.id)
      case 'addAlloc':
        return this.inner.putAllocations(o.rows)
      case 'upsertCategory':
        return this.inner.upsertCategory(o.c)
    }
  }

  /** Sube la cola en orden. Se detiene si falla la red; un cambio que el servidor rechaza se descarta y se cuenta. */
  flush(): Promise<void> {
    if (this.flushing) return this.flushing
    const run = async () => {
      while (!isOffline()) {
        const q = this.queue()
        if (q.length === 0) break
        try {
          await this.run(q[0])
        } catch (e) {
          if (isNetworkError(e)) break
          this.write(FAILED, this.read<number>(FAILED, 0) + 1)
        }
        this.setQueue(this.queue().slice(1))
      }
    }
    // El candado se suelta después de asignarlo (si `run` termina al instante, un `finally` interno lo dejaría puesto).
    const p = run().finally(() => {
      if (this.flushing === p) this.flushing = null
    })
    this.flushing = p
    return p
  }

  /** Cambio del día a día: directo si hay internet y no hay cola; si no (o si la red falla), a la cola. */
  private async enqueueOr(op: Op): Promise<void> {
    if (this.queue().length === 0 && !isOffline()) {
      try {
        await this.run(op)
        return
      } catch (e) {
        if (!isNetworkError(e)) throw e
      }
    }
    this.setQueue([...this.queue(), op])
  }

  /** Lo que no funciona sin conexión. */
  private online<T>(fn: () => Promise<T>): Promise<T> {
    if (isOffline()) return Promise.reject(new Error(OFFLINE_ERROR))
    return fn()
  }

  // --- FinanceRepo ---
  async loadAll(): Promise<FinanceData> {
    await this.flush()
    // Sin internet se abre de una con la copia, sin esperar a que fallen las peticiones.
    const saved = this.read<FinanceData | null>(CACHE, null)
    if (saved && isOffline()) return applyOps(saved, this.queue())
    try {
      const data = await this.inner.loadAll()
      this.write(CACHE, data)
      return applyOps(data, this.queue())
    } catch (e) {
      const cached = this.read<FinanceData | null>(CACHE, null)
      if (cached && (isNetworkError(e) || isOffline())) return applyOps(cached, this.queue())
      throw e
    }
  }
  async addTransaction(t: New<Transaction>): Promise<Transaction> {
    const tx = { ...t, id: uuid(), createdAt: new Date().toISOString() } as Transaction
    await this.enqueueOr({ op: 'addTx', tx })
    return tx
  }
  updateTransaction(t: Transaction) {
    return this.enqueueOr({ op: 'updateTx', tx: t })
  }
  removeTransaction(id: Id) {
    return this.enqueueOr({ op: 'removeTx', id })
  }
  addAllocations(a: New<Allocation>[]) {
    if (a.length === 0) return Promise.resolve()
    return this.enqueueOr({ op: 'addAlloc', rows: a.map((x) => ({ ...x, id: uuid() })) })
  }
  async upsertCategory(c: New<Category> & { id?: Id }): Promise<Category> {
    // Solo cambiar una categoría que ya existe (p. ej. marcarla fija) funciona sin conexión; crear una pide internet.
    if (!c.id) return this.online(() => this.inner.upsertCategory(c))
    await this.enqueueOr({ op: 'upsertCategory', c: c as Category })
    return c as Category
  }

  saveProfile(patch: Partial<Profile>) {
    return this.online(() => this.inner.saveProfile(patch))
  }
  changeMonthStartDay(newDay: number, today: ISODate) {
    return this.online(() => this.inner.changeMonthStartDay(newDay, today))
  }
  removeCategory(id: Id) {
    return this.online(() => this.inner.removeCategory(id))
  }
  upsertAntType(t: Parameters<FinanceRepo['upsertAntType']>[0]) {
    return this.online(() => this.inner.upsertAntType(t))
  }
  removeAntType(id: Id) {
    return this.online(() => this.inner.removeAntType(id))
  }
  seedAntTypes() {
    return this.online(() => this.inner.seedAntTypes())
  }
  upsertIncomeType(t: Parameters<FinanceRepo['upsertIncomeType']>[0]) {
    return this.online(() => this.inner.upsertIncomeType(t))
  }
  upsertFixedPayment(f: Parameters<FinanceRepo['upsertFixedPayment']>[0]) {
    return this.online(() => this.inner.upsertFixedPayment(f))
  }
  removeFixedPayment(id: Id) {
    return this.online(() => this.inner.removeFixedPayment(id))
  }
  upsertDebt(d: Parameters<FinanceRepo['upsertDebt']>[0]) {
    return this.online(() => this.inner.upsertDebt(d))
  }
  removeDebt(id: Id) {
    return this.online(() => this.inner.removeDebt(id))
  }
  addDebtAdjustment(a: Parameters<FinanceRepo['addDebtAdjustment']>[0]) {
    return this.online(() => this.inner.addDebtAdjustment(a))
  }
  seedDefaults() {
    return this.online(() => this.inner.seedDefaults())
  }
  exportAll() {
    return this.online(() => this.inner.exportAll())
  }
  deleteAccount() {
    return this.online(async () => {
      await this.inner.deleteAccount()
      this.clear()
    })
  }
}
