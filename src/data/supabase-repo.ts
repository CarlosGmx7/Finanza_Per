import { createBrowserClient } from '@supabase/ssr'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Allocation, AntType, Category, Debt, DebtAdjustment, FixedPayment, Id, IncomeType, ISODate, Profile, Transaction } from '@/domain/types'
import { DEFAULT_ANT_TYPES, DEFAULT_CATEGORIES, DEFAULT_INCOME_TYPES, DEFAULT_PROFILE } from './defaults'
import { fetchAllPages } from './paginate'
import type { FinanceData, FinanceRepo, New } from './repo'

/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>

// ---- Mapeo fila (snake_case) <-> dominio (camelCase). Sin lógica de negocio. ----
export const profileFrom = (r: Row): Profile => ({
  displayName: r.display_name, currency: r.currency, locale: r.locale, monthStartDay: r.month_start_day,
  theme: r.theme, accent: r.accent, accentDark: r.accent_dark ?? DEFAULT_PROFILE.accentDark, debtMode: r.debt_mode, debtSuggestPct: Number(r.debt_suggest_pct),
  language: r.language, onboarded: r.onboarded,
})
const profileTo = (p: Partial<Profile>): Row => {
  const m: Row = {
    display_name: p.displayName, currency: p.currency, locale: p.locale, month_start_day: p.monthStartDay,
    theme: p.theme, accent: p.accent, accent_dark: p.accentDark, debt_mode: p.debtMode, debt_suggest_pct: p.debtSuggestPct,
    language: p.language, onboarded: p.onboarded,
  }
  return Object.fromEntries(Object.entries(m).filter(([, v]) => v !== undefined))
}
const categoryFrom = (r: Row): Category => ({ id: r.id, name: r.name, icon: r.icon, color: r.color, sortOrder: r.sort_order, archived: r.archived, fixed: r.fixed ?? false })
const categoryTo = (c: Partial<Category>): Row => ({ id: c.id, name: c.name, icon: c.icon, color: c.color, sort_order: c.sortOrder, archived: c.archived, fixed: c.fixed })
const antTypeFrom = (r: Row): AntType => ({ id: r.id, name: r.name, icon: r.icon, color: r.color, sortOrder: r.sort_order, archived: r.archived })
const antTypeTo = (a: Partial<AntType>): Row => ({ id: a.id, name: a.name, icon: a.icon, color: a.color, sort_order: a.sortOrder, archived: a.archived })
const incomeTypeFrom = (r: Row): IncomeType => ({ id: r.id, name: r.name, isExtra: r.is_extra })
const incomeTypeTo = (t: Partial<IncomeType>): Row => ({ id: t.id, name: t.name, is_extra: t.isExtra })
const fixedFrom = (r: Row): FixedPayment => ({
  id: r.id, name: r.name, amount: Number(r.amount), dayOfMonth: r.day_of_month, categoryId: r.category_id, debtId: r.debt_id, active: r.active, subscription: r.subscription ?? false,
})
const fixedTo = (f: Partial<FixedPayment>): Row => ({
  id: f.id, name: f.name, amount: f.amount, day_of_month: f.dayOfMonth, category_id: f.categoryId, debt_id: f.debtId, active: f.active, subscription: f.subscription,
})
const debtFrom = (r: Row): Debt => ({
  id: r.id, name: r.name, lender: r.lender, monthlyRate: Number(r.monthly_rate), installment: Number(r.installment),
  paymentDay: r.payment_day, startDate: r.start_date, startingBalance: Number(r.starting_balance),
})
const debtTo = (d: Partial<Debt>): Row => ({
  id: d.id, name: d.name, lender: d.lender, monthly_rate: d.monthlyRate, installment: d.installment,
  payment_day: d.paymentDay, start_date: d.startDate, starting_balance: d.startingBalance,
})
const isoAt = (v: unknown): string | undefined => (v ? new Date(v as string).toISOString() : undefined)
const txFrom = (r: Row): Transaction => {
  const base = { id: r.id, date: r.date, amount: Number(r.amount), note: r.note, createdAt: isoAt(r.created_at) }
  switch (r.kind) {
    case 'ingreso': return { ...base, kind: 'ingreso', incomeTypeId: r.income_type_id }
    case 'gasto': return { ...base, kind: 'gasto', categoryId: r.category_id, antTypeId: r.ant_type_id }
    case 'pago_fijo':
      return { ...base, kind: 'pago_fijo', fixedPaymentId: r.fixed_payment_id, periodStart: r.period_start, interest: Number(r.interest), principal: Number(r.principal) }
    case 'abono': return { ...base, kind: 'abono', debtId: r.debt_id, mode: r.mode }
    default: return { ...base, kind: 'saldo_inicial' }
  }
}
const txTo = (t: New<Transaction> & { id?: Id }): Row => {
  const row: Row = { id: t.id, kind: t.kind, date: t.date, amount: t.amount, note: t.note }
  if (t.kind === 'ingreso') row.income_type_id = t.incomeTypeId
  if (t.kind === 'gasto') Object.assign(row, { category_id: t.categoryId, ant_type_id: t.antTypeId ?? null })
  if (t.kind === 'pago_fijo') Object.assign(row, { fixed_payment_id: t.fixedPaymentId, period_start: t.periodStart, interest: t.interest, principal: t.principal })
  if (t.kind === 'abono') Object.assign(row, { debt_id: t.debtId, mode: t.mode })
  return row
}
const allocFrom = (r: Row): Allocation => ({ id: r.id, date: r.date, periodStart: r.period_start, bucket: r.bucket, bucketId: r.bucket_id, amount: Number(r.amount) })
const allocTo = (a: New<Allocation>): Row => ({ date: a.date, period_start: a.periodStart, bucket: a.bucket, bucket_id: a.bucketId, amount: a.amount })
const adjFrom = (r: Row): DebtAdjustment => ({ id: r.id, debtId: r.debt_id, date: r.date, balance: Number(r.balance), createdAt: isoAt(r.created_at) })
const adjTo = (a: New<DebtAdjustment>): Row => ({ debt_id: a.debtId, date: a.date, balance: a.balance })

const clean = (r: Row): Row => Object.fromEntries(Object.entries(r).filter(([, v]) => v !== undefined))

export class SupabaseRepo implements FinanceRepo {
  private readonly db: SupabaseClient

  constructor(url: string, anonKey: string) {
    this.db = createBrowserClient(url, anonKey)
  }

  private async ok<T>(q: PromiseLike<{ data: T | null; error: { message: string } | null }>): Promise<T> {
    const { data, error } = await q
    if (error) throw new Error(error.message)
    return data as T
  }
  /** Todas las filas, por páginas (PostgREST corta en 1000) con orden estable: `order` y luego `id`. */
  private list(table: string, order = 'created_at'): Promise<Row[]> {
    return fetchAllPages<Row>((from, to) =>
      this.db.from(table).select('*').order(order, { ascending: true }).order('id', { ascending: true }).range(from, to),
    )
  }
  private async save<T>(table: string, row: Row, from: (r: Row) => T): Promise<T> {
    const { id, ...rest } = clean(row)
    const q = id ? this.db.from(table).update(rest).eq('id', id) : this.db.from(table).insert(rest)
    return from(await this.ok<Row>(q.select().single()))
  }
  private async count(table: string, column: string, id: Id, extra?: (q: any) => any): Promise<number> {
    let q = this.db.from(table).select('id', { count: 'exact', head: true }).eq(column, id)
    if (extra) q = extra(q)
    const { count, error } = await q
    if (error) throw new Error(error.message)
    return count ?? 0
  }

  async loadAll(): Promise<FinanceData> {
    const [profile, categories, antTypes, incomeTypes, fixed, debts, tx, alloc, adj] = await Promise.all([
      this.ok<Row>(this.db.from('profiles').select('*').single()),
      this.list('categories', 'sort_order'),
      this.list('ant_types', 'sort_order'),
      this.list('income_types'),
      this.list('fixed_payments'),
      this.list('debts'),
      this.list('transactions', 'date'),
      this.list('allocations', 'date'),
      this.list('debt_adjustments', 'date'),
    ])
    return {
      profile: profileFrom(profile),
      categories: categories.map(categoryFrom),
      antTypes: antTypes.map(antTypeFrom),
      incomeTypes: incomeTypes.map(incomeTypeFrom),
      fixedPayments: fixed.map(fixedFrom),
      debts: debts.map(debtFrom),
      transactions: tx.map(txFrom),
      allocations: alloc.map(allocFrom),
      debtAdjustments: adj.map(adjFrom),
    }
  }
  exportAll() {
    return this.loadAll()
  }
  async saveProfile(patch: Partial<Profile>) {
    const { data: u } = await this.db.auth.getUser()
    await this.ok(this.db.from('profiles').update(profileTo(patch)).eq('user_id', u.user?.id ?? ''))
  }
  /** Una sola llamada a `public.change_month_start_day`: perfil y llaves de periodo cambian en la misma transacción. */
  async changeMonthStartDay(newDay: number, today: ISODate) {
    await this.ok(this.db.rpc('change_month_start_day', { new_day: newDay, today }))
  }
  upsertCategory(c: New<Category> & { id?: Id }) {
    return this.save('categories', categoryTo(c), categoryFrom)
  }
  async removeCategory(id: Id) {
    const used =
      (await this.count('transactions', 'category_id', id)) +
        (await this.count('allocations', 'bucket_id', id, (q) => q.eq('bucket', 'categoria'))) +
        (await this.count('fixed_payments', 'category_id', id)) >
      0
    if (used) await this.ok(this.db.from('categories').update({ archived: true }).eq('id', id))
    else await this.ok(this.db.from('categories').delete().eq('id', id))
  }
  upsertAntType(t: New<AntType> & { id?: Id }) {
    return this.save('ant_types', antTypeTo(t), antTypeFrom)
  }
  async removeAntType(id: Id) {
    if ((await this.count('transactions', 'ant_type_id', id)) > 0) await this.ok(this.db.from('ant_types').update({ archived: true }).eq('id', id))
    else await this.ok(this.db.from('ant_types').delete().eq('id', id))
  }
  async seedAntTypes() {
    const { count, error } = await this.db.from('ant_types').select('id', { count: 'exact', head: true })
    if (error) throw new Error(error.message)
    if (count === 0)
      await this.ok(this.db.from('ant_types').insert(DEFAULT_ANT_TYPES.map((t, i) => ({ name: t.name, icon: t.icon, color: t.color, sort_order: i }))))
  }
  upsertIncomeType(t: New<IncomeType> & { id?: Id }) {
    return this.save('income_types', incomeTypeTo(t), incomeTypeFrom)
  }
  upsertFixedPayment(f: New<FixedPayment> & { id?: Id }) {
    return this.save('fixed_payments', fixedTo(f), fixedFrom)
  }
  async removeFixedPayment(id: Id) {
    await this.ok(this.db.from('fixed_payments').update({ active: false }).eq('id', id))
  }
  upsertDebt(d: New<Debt> & { id?: Id }) {
    return this.save('debts', debtTo(d), debtFrom)
  }
  async removeDebt(id: Id) {
    await this.ok(this.db.from('debts').delete().eq('id', id))
  }
  addTransaction(t: New<Transaction>) {
    return this.save('transactions', txTo(t), txFrom)
  }
  /** Alta con id propio (modo sin conexión): repetirla no duplica. */
  async putTransaction(t: Transaction) {
    const row = clean({ ...txTo(t), created_at: t.createdAt })
    await this.ok(this.db.from('transactions').upsert(row, { onConflict: 'id', ignoreDuplicates: true }))
  }
  /** Altas de topes/apartados con id propio (modo sin conexión): repetirlas no duplica. */
  async putAllocations(a: Allocation[]) {
    if (a.length) await this.ok(this.db.from('allocations').upsert(a.map((x) => ({ id: x.id, ...allocTo(x) })), { onConflict: 'id', ignoreDuplicates: true }))
  }
  async updateTransaction(t: Transaction) {
    const { id, ...row } = txTo(t)
    await this.ok(
      this.db.from('transactions').update({ income_type_id: null, category_id: null, ant_type_id: null, fixed_payment_id: null, period_start: null, interest: null, principal: null, debt_id: null, mode: null, ...clean(row) }).eq('id', id),
    )
  }
  async removeTransaction(id: Id) {
    await this.ok(this.db.from('transactions').delete().eq('id', id))
  }
  async addAllocations(a: New<Allocation>[]) {
    if (a.length) await this.ok(this.db.from('allocations').insert(a.map(allocTo)))
  }
  async addDebtAdjustment(a: New<DebtAdjustment>) {
    await this.ok(this.db.from('debt_adjustments').insert(adjTo(a)))
  }
  async seedDefaults() {
    const [c, t] = await Promise.all([
      this.db.from('categories').select('id', { count: 'exact', head: true }),
      this.db.from('income_types').select('id', { count: 'exact', head: true }),
    ])
    if (c.error) throw new Error(c.error.message)
    if (t.error) throw new Error(t.error.message)
    if (c.count === 0)
      await this.ok(this.db.from('categories').insert(DEFAULT_CATEGORIES.map((c, i) => ({ name: c.name, icon: c.icon, color: c.color, sort_order: i }))))
    if (t.count === 0) await this.ok(this.db.from('income_types').insert(DEFAULT_INCOME_TYPES.map((t) => ({ name: t.name, is_extra: t.isExtra }))))
  }
  /** Borra las filas del usuario en orden de dependencia y cierra sesión. El usuario de auth no se borra (requiere service role). */
  async deleteAccount() {
    const all = (t: string) => this.ok(this.db.from(t).delete().not('id', 'is', null))
    for (const t of ['allocations', 'debt_adjustments', 'transactions', 'ant_types', 'fixed_payments', 'debts', 'categories', 'income_types']) await all(t)
    await this.saveProfile({ ...DEFAULT_PROFILE })
    await this.db.auth.signOut()
  }
}
