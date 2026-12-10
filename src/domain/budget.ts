import { dueDateInPeriod, getPeriod, inPeriod, normalizePeriodStart } from './period'
import type { Allocation, Category, FixedPayment, Id, ISODate, Money, Period, Transaction } from './types'

export interface BudgetInput {
  transactions: Transaction[]
  allocations: Allocation[]
  categories: Category[]
  fixedPayments: FixedPayment[]
  today: ISODate
  monthStartDay: number
  viewDate?: ISODate
}
export type CategoryStatus = 'ok' | 'alerta' | 'excedido'
export interface CategoryLine { categoryId: Id; assigned: Money; spent: Money; remaining: Money; status: CategoryStatus }
export type FixedStatus = 'sin_apartar' | 'parcial' | 'apartado' | 'pagado'
export interface FixedLine { fixedPaymentId: Id; dueDate: ISODate; amount: Money; reserved: Money; paid: Money | null; status: FixedStatus; isDue: boolean }
export interface BudgetSnapshot {
  period: Period
  porAsignar: Money
  disponible: Money
  libreRatio: number
  categories: CategoryLine[]
  fixed: FixedLine[]
  apartadoFijos: Money
  colchon: Money
}

const pairKey = (fixedPaymentId: Id, periodStart: ISODate) => `${fixedPaymentId}|${periodStart}`
const add = (m: Map<string, number>, k: string, v: number) => m.set(k, (m.get(k) ?? 0) + v)

export function computeBudget(input: BudgetInput): BudgetSnapshot {
  const { transactions, allocations, categories, fixedPayments, today, monthStartDay } = input
  const P = getPeriod(today, monthStartDay)
  const V = getPeriod(input.viewDate ?? today, monthStartDay)
  // Los periodos guardados se normalizan al día de inicio actual: cambiarlo no deja asignaciones ni reservas huérfanas.
  const norm = (start: ISODate) => normalizePeriodStart(start, monthStartDay)

  // Reservas y pagos por par (pago fijo, periodo).
  const reservedByPair = new Map<string, number>()
  const paidByPair = new Map<string, number>()
  for (const a of allocations) {
    if (a.bucket === 'fijo' && a.bucketId) add(reservedByPair, pairKey(a.bucketId, norm(a.periodStart)), a.amount)
  }
  for (const t of transactions) {
    if (t.kind === 'pago_fijo') add(paidByPair, pairKey(t.fixedPaymentId, norm(t.periodStart)), t.amount)
  }

  // Por asignar (siempre respecto al periodo actual).
  let porAsignar = 0
  for (const t of transactions) {
    // Un ingreso con fecha futura aún no está disponible para repartir.
    if (t.kind === 'saldo_inicial' || (t.kind === 'ingreso' && t.date <= today)) porAsignar += t.amount
    else if (t.kind === 'gasto' && t.date < P.start) porAsignar -= t.amount
    else if (t.kind === 'abono') porAsignar -= t.amount
  }
  for (const a of allocations) {
    if (a.bucket === 'categoria' && norm(a.periodStart) === P.start) porAsignar -= a.amount
    else if (a.bucket === 'colchon') porAsignar -= a.amount
  }
  const pairs = new Set([...reservedByPair.keys(), ...paidByPair.keys()])
  let apartadoFijos = 0
  for (const k of pairs) {
    if (paidByPair.has(k)) porAsignar -= paidByPair.get(k)!
    else {
      const r = reservedByPair.get(k) ?? 0
      porAsignar -= r
      apartadoFijos += r
    }
  }
  const colchon = allocations.filter((a) => a.bucket === 'colchon').reduce((s, a) => s + a.amount, 0)

  // Categorías en el periodo visto.
  const assignedByCat = new Map<string, number>()
  const spentByCat = new Map<string, number>()
  for (const a of allocations) {
    if (a.bucket === 'categoria' && a.bucketId && norm(a.periodStart) === V.start) add(assignedByCat, a.bucketId, a.amount)
  }
  for (const t of transactions) {
    if (t.kind === 'gasto' && inPeriod(t.date, V)) add(spentByCat, t.categoryId, t.amount)
  }
  const categoryLines: CategoryLine[] = [...categories]
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .filter((c) => !c.archived || assignedByCat.has(c.id) || spentByCat.has(c.id))
    .map((c) => {
      const assigned = assignedByCat.get(c.id) ?? 0
      const spent = spentByCat.get(c.id) ?? 0
      const status: CategoryStatus =
        spent > assigned ? 'excedido' : assigned > 0 && spent * 10 >= assigned * 9 ? 'alerta' : 'ok'
      return { categoryId: c.id, assigned, spent, remaining: assigned - spent, status }
    })
  const disponible = categoryLines.reduce((s, l) => s + l.remaining, 0)
  const totalAssigned = categoryLines.reduce((s, l) => s + l.assigned, 0)
  const libreRatio = totalAssigned > 0 ? Math.min(1, Math.max(0, disponible / totalAssigned)) : 0

  // Fijos en el periodo visto. En un mes pasado solo los que se apartaron o pagaron ahí: el resto ya no se debe.
  const isPast = V.start < P.start
  const fixed: FixedLine[] = fixedPayments
    .filter((f) => (f.active && !isPast) || pairs.has(pairKey(f.id, V.start)))
    .map((f) => {
      const k = pairKey(f.id, V.start)
      const reserved = reservedByPair.get(k) ?? 0
      const paid = paidByPair.has(k) ? paidByPair.get(k)! : null
      const status: FixedStatus =
        paid !== null ? 'pagado' : reserved >= f.amount ? 'apartado' : reserved > 0 ? 'parcial' : 'sin_apartar'
      const dueDate = dueDateInPeriod(V, f.dayOfMonth)
      return { fixedPaymentId: f.id, dueDate, amount: f.amount, reserved, paid, status, isDue: paid === null && dueDate <= today }
    })
    .filter((l) => !isPast || l.reserved > 0 || l.paid !== null)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))

  return { period: V, porAsignar, disponible, libreRatio, categories: categoryLines, fixed, apartadoFijos, colchon }
}
