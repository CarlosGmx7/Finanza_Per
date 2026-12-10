import type { Allocation, Category, Debt, DebtAdjustment, FixedPayment, Id, IncomeType, Profile, Transaction } from '@/domain/types'
import { LocalRepo } from './local-repo'
import { SupabaseRepo } from './supabase-repo'

export interface FinanceData {
  profile: Profile
  categories: Category[]
  incomeTypes: IncomeType[]
  fixedPayments: FixedPayment[]
  debts: Debt[]
  transactions: Transaction[]
  allocations: Allocation[]
  debtAdjustments: DebtAdjustment[]
}

export type New<T> = T extends unknown ? Omit<T, 'id'> : never

export interface FinanceRepo {
  loadAll(): Promise<FinanceData>
  saveProfile(patch: Partial<Profile>): Promise<void>
  upsertCategory(c: New<Category> & { id?: Id }): Promise<Category>
  removeCategory(id: Id): Promise<void> // archiva si tiene movimientos, si no borra
  upsertIncomeType(t: New<IncomeType> & { id?: Id }): Promise<IncomeType>
  upsertFixedPayment(f: New<FixedPayment> & { id?: Id }): Promise<FixedPayment>
  removeFixedPayment(id: Id): Promise<void> // desactiva
  upsertDebt(d: New<Debt> & { id?: Id }): Promise<Debt>
  removeDebt(id: Id): Promise<void>
  addTransaction(t: New<Transaction>): Promise<Transaction>
  updateTransaction(t: Transaction): Promise<void>
  removeTransaction(id: Id): Promise<void>
  addAllocations(a: New<Allocation>[]): Promise<void>
  addDebtAdjustment(a: New<DebtAdjustment>): Promise<void>
  seedDefaults(): Promise<void>
  exportAll(): Promise<FinanceData>
  deleteAccount(): Promise<void>
}

let singleton: FinanceRepo | undefined

/** LocalRepo si NEXT_PUBLIC_DEMO=1 o faltan las variables de Supabase; si no, SupabaseRepo. */
export function getRepo(): FinanceRepo {
  if (!singleton) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    singleton = process.env.NEXT_PUBLIC_DEMO === '1' || !url || !key ? new LocalRepo() : new SupabaseRepo(url, key)
  }
  return singleton
}
