export type Id = string
export type ISODate = string
export type Money = number
export interface Period { start: ISODate; end: ISODate } // end exclusivo
export type CurrencyCode = 'COP' | 'USD' | 'MXN' | 'EUR' | 'ARS' | 'CLP' | 'PEN'
// fixed: el tope de esta categoría es un gasto fijo del mes (se resta en "después de fijos"); opcional en datos viejos.
export interface Category { id: Id; name: string; icon: string; color: string; sortOrder: number; archived: boolean; fixed?: boolean }
export interface AntType { id: Id; name: string; icon: string; color: string; sortOrder: number; archived: boolean }
export interface IncomeType { id: Id; name: string; isExtra: boolean }
// subscription: suscripción mensual (Netflix, Spotify…): en Inicio se agrupa en un botón desplegable; opcional en datos viejos.
export interface FixedPayment { id: Id; name: string; amount: Money; dayOfMonth: number; categoryId: Id; debtId: Id | null; active: boolean; subscription?: boolean }
export interface Debt { id: Id; name: string; lender: string | null; monthlyRate: number; installment: Money; paymentDay: number; startDate: ISODate; startingBalance: Money }
export type Transaction =
  | { id: Id; kind: 'saldo_inicial'; date: ISODate; amount: Money; note: string | null; createdAt?: string }
  | { id: Id; kind: 'ingreso'; date: ISODate; amount: Money; incomeTypeId: Id; note: string | null; createdAt?: string }
  | { id: Id; kind: 'gasto'; date: ISODate; amount: Money; categoryId: Id; antTypeId?: Id | null; note: string | null; createdAt?: string }
  | { id: Id; kind: 'pago_fijo'; date: ISODate; amount: Money; fixedPaymentId: Id; periodStart: ISODate; interest: Money; principal: Money; note: string | null; createdAt?: string }
  | { id: Id; kind: 'abono'; date: ISODate; amount: Money; debtId: Id; mode: 'plazo' | 'cuota'; note: string | null; createdAt?: string }
export interface Allocation { id: Id; date: ISODate; periodStart: ISODate; bucket: 'categoria' | 'fijo' | 'colchon'; bucketId: Id | null; amount: Money } // amount con signo
// createdAt (ISO) ordena movimientos y ajustes del mismo día; filas viejas sin él cuentan como las más antiguas.
export interface DebtAdjustment { id: Id; debtId: Id; date: ISODate; balance: Money; createdAt?: string }
export interface Profile { displayName: string; currency: CurrencyCode; locale: string; monthStartDay: number; theme: 'system' | 'light' | 'dark'; accent: string; accentDark: string; debtMode: 'seguimiento' | 'sugerir'; debtSuggestPct: number; language: 'es'; onboarded: boolean }
