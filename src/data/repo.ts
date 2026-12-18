import type { Allocation, AntType, Category, Debt, DebtAdjustment, FixedPayment, Id, IncomeType, ISODate, Profile, Transaction } from '@/domain/types'
import { LocalRepo } from './local-repo'
import { SupabaseRepo } from './supabase-repo'
import { OfflineRepo } from './offline'

export interface FinanceData {
  profile: Profile
  categories: Category[]
  antTypes: AntType[]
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
  /**
   * Cambia el día de inicio de mes (1–28) y, todo o nada, reescribe los `periodStart` de asignaciones y pagos fijos con
   * `remapPeriodStart(…, día viejo, newDay, today)`. No hace nada si el día no cambia.
   */
  changeMonthStartDay(newDay: number, today: ISODate): Promise<void>
  upsertCategory(c: New<Category> & { id?: Id }): Promise<Category>
  removeCategory(id: Id): Promise<void> // archiva si tiene movimientos, si no borra
  upsertAntType(t: New<AntType> & { id?: Id }): Promise<AntType>
  removeAntType(id: Id): Promise<void> // archiva si algún gasto lo usa, si no borra
  seedAntTypes(): Promise<void> // crea los sugeridos solo si el usuario no tiene ningún tipo (activo o archivado)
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

/** Mensaje del error que lanza `getRepo` cuando faltan las variables de Supabase en producción. */
export const REPO_CONFIG_ERROR = 'config_supabase_faltante'
export const isRepoConfigError = (e: unknown) => e instanceof Error && e.message === REPO_CONFIG_ERROR

/**
 * LocalRepo con NEXT_PUBLIC_DEMO=1; SupabaseRepo si están sus variables. En desarrollo, sin variables se usa LocalRepo;
 * en producción eso sería guardar datos reales en el navegador sin avisar, así que falla con REPO_CONFIG_ERROR.
 */
export function getRepo(): FinanceRepo {
  if (!singleton) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    if (process.env.NEXT_PUBLIC_DEMO === '1') singleton = new LocalRepo()
    // Con Supabase, la capa sin conexión guarda copia y cola en el dispositivo.
    else if (url && key) singleton = new OfflineRepo(new SupabaseRepo(url, key), window.localStorage)
    else if (process.env.NODE_ENV !== 'production') singleton = new LocalRepo()
    else throw new Error(REPO_CONFIG_ERROR)
  }
  return singleton
}

/** La capa sin conexión, si está activa (con Supabase); `null` en demo o desarrollo local. */
export function getOfflineRepo(): OfflineRepo | null {
  try {
    const r = getRepo()
    return r instanceof OfflineRepo ? r : null
  } catch {
    return null
  }
}
