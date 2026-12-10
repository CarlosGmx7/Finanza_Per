# Finanza_Per v1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Construir la v1 de la app de finanzas personales: presupuesto "repartir lo que entra", pagos fijos, deudas con dos modos, colchón, personalización por usuario, en celular y PC con cuenta en la nube (solo invitados).

**Architecture:** PWA en Next.js (App Router) renderizada en el cliente tras iniciar sesión. Toda la lógica de dinero vive en funciones puras en `src/domain/` (probadas con Vitest) que calculan saldos a partir de un **libro de movimientos** (ingresos, gastos, asignaciones, pagos, abonos): nada de saldos guardados que puedan desincronizarse. Los datos pasan por una interfaz `FinanceRepo` con dos implementaciones: Supabase (producción) y `LocalRepo` en localStorage (modo demo, usado por los tests E2E y cuando no hay variables de Supabase).

**Tech Stack:** Next.js 15 + React 19 + TypeScript (strict), Tailwind CSS v4, TanStack Query, next-intl, lucide-react, Supabase (`@supabase/supabase-js`, `@supabase/ssr`), Vitest, Playwright, pnpm, Node 22, Postgres 16 local para pruebas de base de datos.

**Spec:** `docs/superpowers/specs/2026-12-10-finanzas-personales-design.md`

## Global Constraints

- Montos siempre enteros en la unidad mínima de la moneda (`Money = number`, entero seguro); nunca flotantes en sumas guardadas. En la BD: `bigint`.
- Una sola moneda por usuario. Decimales por moneda: `COP:0, USD:2, MXN:2, EUR:2, ARS:2, CLP:0, PEN:2`. COP se muestra `$1.250.000`.
- "Disponible para gastar" nunca incluye "Por asignar", "Apartado para fijos" ni el Colchón.
- Todos los textos de interfaz vía next-intl desde `messages/es.json`; ningún texto visible escrito directo en componentes.
- Ningún valor amarrado a Carlos: moneda, categorías, día de inicio de mes, modo de deudas son configurables por usuario.
- RLS activo en todas las tablas: `user_id = auth.uid()`.
- Registro cerrado: solo correos en `allowed_emails` pueden crear cuenta.
- Estilo "Suave y moderno": fondo claro cálido `#FAF8F5`, tarjetas `#FFFFFF` radio 16px sombra sutil; oscuro: fondo `#17181A`, tarjetas `#222326`; color principal por defecto esmeralda `#10B981`. Fuente Inter con `font-variant-numeric: tabular-nums` en cifras.
- Tema por defecto `system`.
- Sin emojis en la UI; íconos de línea lucide.
- Día de inicio de mes: 1–28 (decisión del plan: evita meses sin ese día).

## Review Focus

1. Un ingreso que no alcanza para todos los fijos pendientes → el reparto aparta parcialmente en orden de fecha y nunca deja "Por asignar" en negativo por su cuenta (Task 5).
2. Pago fijo el día 31, o en febrero, o con mes que empieza el 15 → la fecha cae en el último día válido dentro del periodo correcto (Task 2).
3. Borrar o editar un ingreso ya repartido → "Por asignar" queda negativo y se muestra en rojo, sin errores (Task 3).
4. Deuda cuya cuota no cubre los intereses → cuotas restantes `null` y aviso "Esta cuota no alcanza a cubrir los intereses" en lugar de un número infinito (Task 4).
5. Montos grandes en COP (ej. `1500000000`) y teclado con ceros a la izquierda o muchos dígitos → sin desbordes ni decimales falsos; tope de 12 dígitos (Task 2).

---

## Mapa de archivos

```
src/domain/            lógica pura (sin React, sin Supabase)
  types.ts             tipos compartidos
  money.ts             monedas, formato, teclado
  period.ts            periodos según día de inicio
  budget.ts            computeBudget (Por asignar, Disponible, categorías, fijos, colchón)
  debts.ts             tasas, intereses, saldo, simulador, sugerencia
  distribute.ts        borrador del reparto
  summary.ts           datos de la pantalla Resumen
src/data/
  repo.ts              interfaz FinanceRepo + FinanceData
  supabase-repo.ts     implementación Supabase
  local-repo.ts        implementación localStorage (demo/E2E)
  defaults.ts          categorías y tipos de ingreso iniciales
  use-finance.ts       hooks TanStack Query
src/ui/
  theme/               tokens, ThemeProvider
  icons/catalog.ts     ~150 íconos con grupo y palabras clave
  icons/palette.ts     12 colores de categoría
  components/          Card, ProgressBar, MoneyText, Sheet, Keypad, IconPicker, ColorPicker
src/app/
  (auth)/login, auth/callback, onboarding
  (app)/layout.tsx     shell con barra inferior / menú lateral
  (app)/inicio, movimientos, deudas, deudas/[id], resumen, ajustes/*
supabase/migrations/   SQL
tests/domain/          Vitest
tests/db/              Vitest contra Postgres local
e2e/                   Playwright (modo demo)
messages/es.json
```

---

## Fase 1 — Base y lógica de dinero

### Task 1: Proyecto, tema visual y herramientas de prueba

**Files:**
- Create: `package.json`, `next.config.ts`, `tsconfig.json`, `vitest.config.ts`, `playwright.config.ts`, `src/app/layout.tsx`, `src/app/globals.css`, `src/ui/theme/tokens.ts`, `src/ui/theme/ThemeProvider.tsx`, `src/i18n/request.ts`, `messages/es.json`, `.env.example`, `.gitignore`
- Test: `tests/domain/smoke.test.ts`, `e2e/smoke.spec.ts`

**Interfaces:**
- Produces: `ThemeProvider` (`theme: 'system'|'light'|'dark'`, `accent: string`) que pone `data-theme` en `<html>` y la variable CSS `--accent`; variables CSS `--bg --card --text --muted --border --accent --warn --danger` en claro y oscuro. Scripts: `pnpm test` (Vitest), `pnpm e2e` (Playwright con `NEXT_PUBLIC_DEMO=1`), `pnpm lint`, `pnpm build`.

- [ ] **Step 1:** Crear la app con `pnpm create next-app@15 . --ts --tailwind --app --src-dir --eslint --use-pnpm --no-turbopack --import-alias "@/*"` (conservar `README.md` y `docs/`). Agregar dependencias: `@tanstack/react-query next-intl lucide-react @supabase/supabase-js @supabase/ssr` y dev: `vitest @playwright/test pg @types/pg`.
- [ ] **Step 2:** Escribir `tests/domain/smoke.test.ts` (`expect(1+1).toBe(2)`) y `e2e/smoke.spec.ts` que abre `/` y espera el `<title>` "Finanza". Playwright: `webServer: pnpm dev` con `NEXT_PUBLIC_DEMO=1`, lanzar con `chromium.launch()` sin opciones extra.
- [ ] **Step 3:** Definir tokens y `globals.css` con los valores de Global Constraints; Inter vía `next/font`; `ThemeProvider` resuelve `system` con `prefers-color-scheme` y escucha cambios.
- [ ] **Step 4:** Run `pnpm test && pnpm e2e --trace off && pnpm build` → todo PASS.
- [ ] **Step 5:** Commit `chore: base Next.js, tema y pruebas`.

### Task 2: Dinero y periodos

**Files:**
- Create: `src/domain/types.ts`, `src/domain/money.ts`, `src/domain/period.ts`
- Test: `tests/domain/money.test.ts`, `tests/domain/period.test.ts`

**Interfaces:**
- Produces (`types.ts`):
  ```ts
  export type Id = string; export type ISODate = string; export type Money = number;
  export interface Period { start: ISODate; end: ISODate } // end exclusivo
  export type CurrencyCode = 'COP'|'USD'|'MXN'|'EUR'|'ARS'|'CLP'|'PEN';
  export interface Category { id: Id; name: string; icon: string; color: string; sortOrder: number; archived: boolean }
  export interface IncomeType { id: Id; name: string; isExtra: boolean }
  export interface FixedPayment { id: Id; name: string; amount: Money; dayOfMonth: number; categoryId: Id; debtId: Id|null; active: boolean }
  export interface Debt { id: Id; name: string; lender: string|null; monthlyRate: number; installment: Money; paymentDay: number; startDate: ISODate; startingBalance: Money }
  export type Transaction =
    | { id: Id; kind: 'saldo_inicial'; date: ISODate; amount: Money; note: string|null }
    | { id: Id; kind: 'ingreso'; date: ISODate; amount: Money; incomeTypeId: Id; note: string|null }
    | { id: Id; kind: 'gasto'; date: ISODate; amount: Money; categoryId: Id; note: string|null }
    | { id: Id; kind: 'pago_fijo'; date: ISODate; amount: Money; fixedPaymentId: Id; periodStart: ISODate; interest: Money; principal: Money; note: string|null }
    | { id: Id; kind: 'abono'; date: ISODate; amount: Money; debtId: Id; mode: 'plazo'|'cuota'; note: string|null };
  export interface Allocation { id: Id; date: ISODate; periodStart: ISODate; bucket: 'categoria'|'fijo'|'colchon'; bucketId: Id|null; amount: Money } // amount con signo
  export interface DebtAdjustment { id: Id; debtId: Id; date: ISODate; balance: Money }
  export interface Profile { displayName: string; currency: CurrencyCode; locale: string; monthStartDay: number; theme: 'system'|'light'|'dark'; accent: string; debtMode: 'seguimiento'|'sugerir'; debtSuggestPct: number; language: 'es'; onboarded: boolean }
  ```
- Produces (`money.ts`): `CURRENCIES: Record<CurrencyCode,{decimals:number; defaultLocale:string; label:string}>`; `formatMoney(amount: Money, currency: CurrencyCode, locale: string, opts?: {compact?: boolean}): string`; `keypadPress(state: string, key: '0'..'9'|'00'|','|'del', decimals: number): string`; `keypadToMoney(state: string, decimals: number): Money`.
- Produces (`period.ts`): `getPeriod(date: ISODate, monthStartDay: number): Period`; `shiftPeriod(p: Period, monthStartDay: number, delta: number): Period`; `dueDateInPeriod(p: Period, dayOfMonth: number): ISODate`; `inPeriod(date: ISODate, p: Period): boolean`.

- [ ] **Step 1: Tests**
  ```ts
  expect(formatMoney(1250000,'COP','es-CO')).toBe('$ 1.250.000') // normalizar espacio duro: comparar con .replace(/\s/g,' ')
  expect(formatMoney(125050,'USD','en-US')).toBe('$1,250.50')
  expect(formatMoney(1500000000,'COP','es-CO')).toBe('$ 1.500.000.000')
  expect(keypadToMoney(['0','0','5'].reduce((s,k)=>keypadPress(s,k as any,0),''),0)).toBe(5)
  expect(keypadToMoney('1250,5',2)).toBe(125050)
  // tope 12 dígitos: el dígito 13 se ignora
  expect(keypadPress('999999999999','9',0)).toBe('999999999999')
  expect(keypadPress('12','del',0)).toBe('1')
  expect(keypadPress('5',',',0)).toBe('5') // sin coma si decimals=0
  expect(getPeriod('2026-12-10',1)).toEqual({start:'2026-12-01',end:'2027-01-01'})
  expect(getPeriod('2026-12-10',15)).toEqual({start:'2026-11-15',end:'2026-12-15'})
  expect(getPeriod('2027-01-15',15)).toEqual({start:'2027-01-15',end:'2027-02-15'})
  expect(dueDateInPeriod({start:'2027-02-01',end:'2027-03-01'},31)).toBe('2027-02-28')
  expect(dueDateInPeriod({start:'2026-11-15',end:'2026-12-15'},5)).toBe('2026-12-05')
  expect(dueDateInPeriod({start:'2026-11-15',end:'2026-12-15'},20)).toBe('2026-11-20')
  expect(dueDateInPeriod({start:'2027-01-15',end:'2027-02-15'},31)).toBe('2027-01-31')
  expect(shiftPeriod({start:'2026-12-01',end:'2027-01-01'},1,-1)).toEqual({start:'2026-11-01',end:'2026-12-01'})
  ```
- [ ] **Step 2:** Run `pnpm test tests/domain` → FAIL (módulos no existen).
- [ ] **Step 3:** Implementar. Fechas como cadenas `YYYY-MM-DD` con aritmética en UTC (nunca `new Date('YYYY-MM-DD')` en hora local). `dueDateInPeriod`: probar el día (recortado al último día del mes) en el mes de `start` y en el siguiente; devolver el que cae en `[start,end)`. Formato vía `Intl.NumberFormat(locale,{style:'currency',currency,minimumFractionDigits:decimals,maximumFractionDigits:decimals})` sobre `amount / 10**decimals`.
- [ ] **Step 4:** Run `pnpm test tests/domain` → PASS.
- [ ] **Step 5:** Commit `feat(domain): dinero y periodos`.

### Task 3: Motor del presupuesto

**Files:**
- Create: `src/domain/budget.ts`
- Test: `tests/domain/budget.test.ts`

**Interfaces:**
- Consumes: tipos y `getPeriod`, `dueDateInPeriod`, `inPeriod` (Task 2).
- Produces:
  ```ts
  export interface BudgetInput { transactions: Transaction[]; allocations: Allocation[]; categories: Category[]; fixedPayments: FixedPayment[]; today: ISODate; monthStartDay: number; viewDate?: ISODate }
  export type CategoryStatus = 'ok'|'alerta'|'excedido';
  export interface CategoryLine { categoryId: Id; assigned: Money; spent: Money; remaining: Money; status: CategoryStatus }
  export type FixedStatus = 'sin_apartar'|'parcial'|'apartado'|'pagado';
  export interface FixedLine { fixedPaymentId: Id; dueDate: ISODate; amount: Money; reserved: Money; paid: Money|null; status: FixedStatus; isDue: boolean }
  export interface BudgetSnapshot { period: Period; porAsignar: Money; disponible: Money; libreRatio: number; categories: CategoryLine[]; fixed: FixedLine[]; apartadoFijos: Money; colchon: Money }
  export function computeBudget(input: BudgetInput): BudgetSnapshot
  ```

Reglas (el periodo actual `P = getPeriod(today)`; `V = getPeriod(viewDate ?? today)` solo cambia `categories`, `fixed`, `disponible`, `libreRatio`):
- `porAsignar = Σ(saldo_inicial + ingreso) − Σ gasto con fecha < P.start − Σ allocations 'categoria' con periodStart = P.start − costoFijos − Σ allocations 'colchon' − Σ abono`
- `costoFijos`: por cada par (fixedPaymentId, periodStart): si hay `pago_fijo` → su `amount`; si no → Σ allocations 'fijo' de ese par.
- Categoría en V: `assigned = Σ allocations 'categoria' de V`, `spent = Σ gasto en V`, `remaining = assigned − spent`; `excedido` si `spent > assigned`, `alerta` si `spent ≥ 0.9·assigned` y `assigned > 0`, si no `ok`. Categorías archivadas solo aparecen si tienen movimiento en V. Orden por `sortOrder`.
- `disponible = Σ remaining`; `libreRatio = disponible / Σ assigned` (0 si no hay asignado, mínimo 0).
- Fijos en V: uno por `FixedPayment` activo; `dueDate = dueDateInPeriod(V, dayOfMonth)`; `reserved = Σ allocations 'fijo'` del par; `status` pagado si hay `pago_fijo` del par, `apartado` si `reserved ≥ amount`, `parcial` si `0 < reserved < amount`, si no `sin_apartar`; `isDue = !pagado && dueDate ≤ today`. Orden por `dueDate`.
- `apartadoFijos = Σ reserved de pares sin pago` (todos los periodos); `colchon = Σ allocations 'colchon'`.

- [ ] **Step 1: Tests** (construir con un helper `mk()` de datos; mes día 1, hoy `2026-12-10`):
  - `test('ingreso sin repartir queda en Por asignar')`: saldo_inicial 100000 + ingreso 900000 → `porAsignar 1000000`, `disponible 0`.
  - `test('asignar a categorías mueve a Disponible')`: + allocation categoria Comida 300000 periodo dic → `porAsignar 700000`, `disponible 300000`; gasto Comida 120000 → `disponible 180000`, línea `{assigned:300000, spent:120000, remaining:180000, status:'ok'}`.
  - `test('alerta al 90% y excedido')`: gasto 270000/300000 → `alerta`; 310000 → `excedido`, `remaining -10000`, `disponible -10000`.
  - `test('sobrante del mes pasado vuelve a Por asignar')`: nov: asignado 300000, gastado 200000; dic sin asignar → `porAsignar` = ingresos − 200000.
  - `test('apartado para fijos no cuenta como Disponible')`: allocation fijo Spotify 16900 → `disponible` sin cambio, `apartadoFijos 16900`, `porAsignar` baja 16900, status `apartado`.
  - `test('pago fijo distinto a lo apartado ajusta Por asignar')`: apartado 16900, pagado 18900 → `porAsignar` baja 18900 en total y `apartadoFijos 0`; pagado 15000 → baja 15000.
  - `test('colchón y abono salen de Por asignar')`: colchón +50000, abono 200000 → `porAsignar` −250000, `colchon 50000`.
  - `test('borrar un ingreso ya repartido deja Por asignar negativo')` (Review Focus 3): ingreso 500000, asignado 500000, se quita el ingreso → `porAsignar -500000`.
  - `test('ver mes pasado')`: `viewDate '2026-11-05'` → categorías de noviembre, `porAsignar` igual al de hoy.
- [ ] **Step 2:** Run `pnpm test tests/domain/budget.test.ts` → FAIL.
- [ ] **Step 3:** Implementar `computeBudget` en `src/domain/budget.ts` según las reglas.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat(domain): motor del presupuesto`.

### Task 4: Deudas

**Files:**
- Create: `src/domain/debts.ts`
- Test: `tests/domain/debts.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export function toMonthlyRate(rate: number, kind: 'EA'|'mensual'): number // decimal: 0.24 EA → ≈0.018088
  export function splitInstallment(balance: Money, monthlyRate: number, paid: Money): { interest: Money; principal: Money }
  export function debtBalance(debt: Debt, transactions: Transaction[], adjustments: DebtAdjustment[], fixedPayments: FixedPayment[]): Money
  export function remainingInstallments(balance: Money, monthlyRate: number, installment: Money): number|null
  export function installmentFor(balance: Money, monthlyRate: number, n: number): Money
  export function totalInterest(balance: Money, monthlyRate: number, installment: Money): Money|null
  export interface ExtraPaymentSim { plazo: { newRemaining: number; monthsSaved: number; interestSaved: Money }; cuota: { newInstallment: Money; interestSaved: Money } }
  export function simulateExtraPayment(balance: Money, monthlyRate: number, installment: Money, extra: Money): ExtraPaymentSim|null
  export function suggestExtraPayment(income: Money, debts: {debt: Debt; balance: Money}[], pct: number): { debtId: Id; amount: Money }|null
  ```
- Reglas: `debtBalance` parte del último `DebtAdjustment` (o `startingBalance` en `startDate`) y resta `principal` de cada `pago_fijo` cuyo FixedPayment tenga ese `debtId` y `amount` de cada `abono` de la deuda, con fecha ≥ la del punto de partida; mínimo 0. `interest = round(balance·r)`; `principal = clamp(paid − interest, 0, balance)`. `remainingInstallments`: `r=0 → ceil(B/C)`; `C ≤ round(B·r) → null`; si no `ceil(−ln(1 − r·B/C)/ln(1+r))`. `totalInterest` itera la tabla mes a mes (último pago = saldo + interés). `suggestExtraPayment`: deuda con saldo > 0 y mayor `monthlyRate`; `amount = min(round(income·pct), balance)`; `null` si no hay. Redondeo: `Math.round` a unidad mínima.

- [ ] **Step 1: Tests**
  ```ts
  expect(toMonthlyRate(0.24,'EA')).toBeCloseTo(0.018088,5)
  expect(toMonthlyRate(0.02,'mensual')).toBe(0.02)
  expect(splitInstallment(10000000,0.02,450000)).toEqual({interest:200000,principal:250000})
  expect(splitInstallment(10000000,0.02,150000)).toEqual({interest:200000,principal:0})
  expect(remainingInstallments(10000000,0.02,450000)).toBe(30)
  expect(remainingInstallments(10000000,0.02,200000)).toBeNull()   // Review Focus 4
  expect(remainingInstallments(1000000,0,100000)).toBe(10)
  expect(installmentFor(10000000,0.02,30)).toBe(446499)
  const s = simulateExtraPayment(10000000,0.02,450000,1000000)!
  expect(s.plazo.newRemaining).toBe(26); expect(s.plazo.monthsSaved).toBe(4); expect(s.plazo.interestSaved).toBeGreaterThan(0)
  expect(s.cuota.newInstallment).toBeLessThan(450000)
  expect(suggestExtraPayment(1000000,[{debt:dA /*0.02*/,balance:5e6},{debt:dB /*0.03*/,balance:100000}],0.3)).toEqual({debtId:dB.id,amount:100000})
  ```
  Y `test('debtBalance usa el último ajuste manual')`: inicial 10M, pago_fijo con principal 250000, ajuste a 9.600.000 con fecha posterior, abono 100000 después → `9500000`.
  Verificar las cifras esperadas de `remainingInstallments`/`installmentFor`/`newRemaining` ejecutando la fórmula una vez antes de fijarlas; si difieren por redondeo, el test usa el valor de la fórmula documentada arriba.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implementar en `src/domain/debts.ts`.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat(domain): deudas, intereses y simulador`.

### Task 5: Borrador del reparto y resumen

**Files:**
- Create: `src/domain/distribute.ts`, `src/domain/summary.ts`
- Test: `tests/domain/distribute.test.ts`, `tests/domain/summary.test.ts`

**Interfaces:**
- Consumes: `computeBudget`, `BudgetSnapshot` (Task 3); `suggestExtraPayment` (Task 4); `getPeriod`, `shiftPeriod` (Task 2).
- Produces:
  ```ts
  export interface DistributionDraft { fixed: { fixedPaymentId: Id; amount: Money }[]; debt: { debtId: Id; amount: Money }|null; cushion: Money; remaining: Money }
  export function buildDistributionDraft(args: { snapshot: BudgetSnapshot /* ya incluye el ingreso nuevo */; income: { amount: Money; isExtra: boolean }; debts: { debt: Debt; balance: Money }[]; profile: Pick<Profile,'debtMode'|'debtSuggestPct'>; incomeThisPeriod: Money; incomePrevPeriod: Money }): DistributionDraft
  export interface MonthSummary { period: Period; income: Money; outflow: Money; byCategory: { categoryId: Id; spent: Money }[] }
  export function buildSummary(transactions: Transaction[], fixedPayments: FixedPayment[], monthStartDay: number, today: ISODate, months: number): MonthSummary[]
  ```
- Reglas del borrador: `budget = max(snapshot.porAsignar, 0)`. (1) Fijos del periodo actual con status `sin_apartar|parcial`, por `dueDate`, se apartan `min(faltante, budget restante)` (Review Focus 1). (2) Si `debtMode='sugerir'` e `income.isExtra`: `suggestExtraPayment(income.amount, debts, debtSuggestPct)` recortado al restante. (3) Colchón: si `incomePrevPeriod > 0` e `incomeThisPeriod > incomePrevPeriod` → `min(round((incomeThisPeriod − incomePrevPeriod)·0.5), restante)`, si no 0. (4) `remaining` = lo que queda para categorías.
- Reglas del resumen: `income` = ingresos (no saldo inicial); `outflow` = gastos + pagos fijos + abonos; `byCategory` suma gastos y pagos fijos (por la categoría del FixedPayment), orden descendente; los últimos `months` periodos, el más reciente al final.

- [ ] **Step 1: Tests**
  - `test('aparta fijos antes que todo')`: porAsignar 500000, fijos Spotify 16900 (día 12) y Préstamo 450000 (día 15) sin apartar → `fixed` ambos completos, `remaining 33100`.
  - `test('ingreso insuficiente aparta parcial en orden de fecha')`: porAsignar 300000 → Spotify 16900, Préstamo 283100, `remaining 0`, `cushion 0`.
  - `test('sugerencia de abono solo en modo sugerir y con ingreso extra')`: modo `seguimiento` → `debt null`; modo `sugerir`, ingreso extra 1000000, pct 0.3 → `debt.amount 300000`; ingreso no extra → `null`.
  - `test('colchón con la mitad del excedente')`: este mes 2000000, anterior 1500000 → `cushion 250000`; anterior 0 → 0.
  - `test('porAsignar negativo no reparte nada')`: porAsignar −10000 → todo 0.
  - `test('resumen mensual')`: dos meses de datos → ingresos, salidas y categorías ordenadas correctas.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implementar. **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat(domain): reparto sugerido y resumen`.

---

## Fase 2 — Datos, cuentas y personalización

### Task 6: Base de datos, RLS y registro por invitación

**Files:**
- Create: `supabase/migrations/20261210000000_init.sql`, `tests/db/auth-stub.sql`, `tests/db/rls.test.ts`, `scripts/db-test.sh`
- Modify: `package.json` (script `test:db`)

**Interfaces:**
- Produces tablas (snake_case de los tipos de Task 2, todas con `id uuid default gen_random_uuid()`, `user_id uuid not null default auth.uid() references auth.users on delete cascade`, `created_at`): `profiles` (PK `user_id`), `categories`, `income_types`, `fixed_payments`, `debts`, `transactions` (columna `kind` con check y columnas opcionales por tipo; check de que cada tipo trae las suyas), `allocations` (check `bucket in (...)`), `debt_adjustments`, `allowed_emails(email text primary key)`. Montos `bigint`, tasas `numeric(12,8)`, `month_start_day` check 1–28, `debt_suggest_pct` check 0–1 (defecto 0.3).
- Triggers: `before insert on auth.users` → `public.enforce_invite()` lanza `'registro_cerrado'` si `lower(new.email)` no está en `allowed_emails`; `after insert on auth.users` → crea fila en `profiles` con valores por defecto (`currency 'COP'`, `locale 'es-CO'`, `month_start_day 1`, `theme 'system'`, `accent '#10B981'`, `debt_mode 'seguimiento'`, `onboarded false`).
- RLS: habilitado en todas; política única `for all using (user_id = auth.uid()) with check (user_id = auth.uid())`. `allowed_emails` sin políticas (solo service role).

- [ ] **Step 1: Test** `tests/db/rls.test.ts` (con `pg`, rol `authenticated` y `set local request.jwt.claims` con `sub`):
  - `test('correo no invitado no puede registrarse')` → insertar en `auth.users` con correo fuera de la lista falla con `registro_cerrado`.
  - `test('invitado crea cuenta y recibe perfil por defecto')`.
  - `test('un usuario no ve ni modifica datos de otro')`: A inserta categoría y movimiento; B hace `select` → 0 filas; B `update`/`delete` sobre el id de A → 0 filas afectadas; B insert con `user_id` de A → error.
  - `test('checks de montos y tipos')`: `month_start_day 31` falla; `transactions` tipo `gasto` sin `category_id` falla.
- [ ] **Step 2:** `scripts/db-test.sh`: `initdb` en un directorio temporal del scratch, `pg_ctl start` en puerto 54329, aplicar `tests/db/auth-stub.sql` (schema `auth`, tabla `auth.users(id uuid pk, email text)`, función `auth.uid()` que lee `current_setting('request.jwt.claims', true)::json->>'sub'`, roles `authenticated`/`anon`) y la migración, correr `vitest run tests/db` con `DATABASE_URL`, apagar. Run `pnpm test:db` → FAIL (sin migración).
- [ ] **Step 3:** Escribir la migración.
- [ ] **Step 4:** Run `pnpm test:db` → PASS.
- [ ] **Step 5:** Commit `feat(db): esquema, RLS y registro por invitación`.

### Task 7: Repositorio, valores iniciales, íconos y paleta

**Files:**
- Create: `src/data/repo.ts`, `src/data/supabase-repo.ts`, `src/data/local-repo.ts`, `src/data/defaults.ts`, `src/data/use-finance.ts`, `src/ui/icons/catalog.ts`, `src/ui/icons/palette.ts`
- Test: `tests/domain/local-repo.test.ts`, `tests/domain/icons.test.ts`, `tests/domain/palette.test.ts`

**Interfaces:**
- Consumes: tipos (Task 2).
- Produces:
  ```ts
  export interface FinanceData { profile: Profile; categories: Category[]; incomeTypes: IncomeType[]; fixedPayments: FixedPayment[]; debts: Debt[]; transactions: Transaction[]; allocations: Allocation[]; debtAdjustments: DebtAdjustment[] }
  type New<T> = Omit<T,'id'>;
  export interface FinanceRepo {
    loadAll(): Promise<FinanceData>;
    saveProfile(patch: Partial<Profile>): Promise<void>;
    upsertCategory(c: New<Category> & {id?: Id}): Promise<Category>;
    removeCategory(id: Id): Promise<void>;           // archiva si tiene movimientos, si no borra
    upsertIncomeType(t: New<IncomeType> & {id?: Id}): Promise<IncomeType>;
    upsertFixedPayment(f: New<FixedPayment> & {id?: Id}): Promise<FixedPayment>;
    removeFixedPayment(id: Id): Promise<void>;       // desactiva
    upsertDebt(d: New<Debt> & {id?: Id}): Promise<Debt>;
    removeDebt(id: Id): Promise<void>;
    addTransaction(t: New<Transaction>): Promise<Transaction>;
    updateTransaction(t: Transaction): Promise<void>;
    removeTransaction(id: Id): Promise<void>;
    addAllocations(a: New<Allocation>[]): Promise<void>;
    addDebtAdjustment(a: New<DebtAdjustment>): Promise<void>;
    seedDefaults(): Promise<void>;
    exportAll(): Promise<FinanceData>;
    deleteAccount(): Promise<void>;
  }
  export function getRepo(): FinanceRepo // LocalRepo si NEXT_PUBLIC_DEMO=1 o faltan variables de Supabase
  export const DEFAULT_CATEGORIES: { name: string; icon: string; color: string }[] // Comida, Mercado, Transporte, Hogar, Servicios, Salud, Ocio, Ropa, Educación, Otros
  export const DEFAULT_INCOME_TYPES: { name: string; isExtra: boolean }[] // Salario (false), Ingreso ocasional (true)
  export const ICON_GROUPS: readonly ['Comida','Transporte','Hogar','Servicios','Entretenimiento','Salud','Educación','Deudas','Ingresos','Otros']
  export const ICONS: { name: string /* nombre lucide */; group: typeof ICON_GROUPS[number]; keywords: string[] }[]
  export function searchIcons(q: string): typeof ICONS
  export const CATEGORY_COLORS: { id: string; light: string; dark: string }[] // 12
  export function contrastRatio(a: string, b: string): number
  // use-finance.ts
  export function useFinanceData(): UseQueryResult<FinanceData>
  export function useBudget(viewDate?: ISODate): BudgetSnapshot | undefined
  export function useFinanceMutation<A>(fn: (repo: FinanceRepo, args: A) => Promise<unknown>): UseMutationResult<unknown, Error, A> // invalida 'finance' al terminar
  ```
- `seedDefaults` es idempotente (no duplica si ya hay categorías). `LocalRepo` guarda todo en `localStorage['finanza-demo']`.

- [ ] **Step 1: Tests**
  - local-repo: `seedDefaults` dos veces → 10 categorías; `removeCategory` con movimientos → `archived true`; `addTransaction` + `loadAll` la devuelve con `id`.
  - icons: `ICONS.length` entre 140 y 170; nombres únicos y todos existen en `lucide-react`; cada grupo ≥ 8; `searchIcons('bus')` incluye un ícono de Transporte; `searchIcons('medico')` (sin tilde) encuentra Salud; `searchIcons('')` devuelve todos.
  - palette: 12 colores; cada `light` con contraste ≥ 3 contra `#FFFFFF` y cada `dark` ≥ 3 contra `#222326`; ningún par de colores casi iguales (distancia RGB > 40).
- [ ] **Step 2:** Run `pnpm test` → FAIL. **Step 3:** Implementar (Supabase repo: mapeo snake_case ↔ camelCase, sin lógica de negocio). **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat(data): repositorio, valores iniciales, íconos y paleta`.

### Task 8: Inicio de sesión y bienvenida

**Files:**
- Create: `src/lib/supabase/client.ts`, `src/lib/supabase/server.ts`, `src/middleware.ts`, `src/app/(auth)/login/page.tsx`, `src/app/auth/callback/route.ts`, `src/app/onboarding/page.tsx`
- Modify: `messages/es.json`
- Test: `e2e/onboarding.spec.ts`

**Interfaces:**
- Consumes: `getRepo`, `FinanceRepo.saveProfile`, `seedDefaults`, `addTransaction` (Task 7); `CURRENCIES`, `keypad*` (Task 2).
- Produces: rutas `/login`, `/auth/callback`, `/onboarding`. Middleware: sin sesión → `/login` (excepto en demo); con sesión y `onboarded=false` → `/onboarding`.
- Login: enlace mágico por correo + botón "Continuar con Google". Error `registro_cerrado` se muestra como "Esta app aún es solo por invitación."
- Bienvenida en 3 pasos: (1) nombre, moneda (lista de `CURRENCIES`, COP por defecto), día de inicio del mes (1–28); (2) "¿Cuánta plata tienes hoy?" con teclado → `saldo_inicial`; (3) categorías por defecto ya listas ("las puedes cambiar en Ajustes") → `onboarded=true` → `/inicio`.

- [ ] **Step 1: Test E2E (demo):** abrir `/` → bienvenida; completar con "Carlos", COP, día 1, saldo `250000` → llega a `/inicio` y ve "Hola, Carlos" y "Por asignar $ 250.000".
- [ ] **Step 2:** Run `pnpm e2e e2e/onboarding.spec.ts --trace off` → FAIL. **Step 3:** Implementar. **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat: inicio de sesión por invitación y bienvenida`.

---

## Fase 3 — Pantallas

Componentes compartidos se crean en la primera tarea que los necesita, en `src/ui/components/`: `Card`, `ProgressBar` (colores ok/alerta/excedido = acento/`--warn #F59E0B`/`--danger #EF4444`), `MoneyText`, `Sheet` (panel inferior en celular, diálogo centrado en ≥ 768px), `Keypad`, `CategoryChip`.

### Task 9: Estructura de la app e Inicio

**Files:**
- Create: `src/app/(app)/layout.tsx`, `src/app/(app)/inicio/page.tsx`, `src/ui/components/{Card,ProgressBar,MoneyText,AppNav}.tsx`
- Test: `e2e/inicio.spec.ts`

**Interfaces:**
- Consumes: `useFinanceData`, `useBudget` (Task 7); `formatMoney`, `shiftPeriod` (Task 2).
- Produces: `AppNav` — en < 768px barra inferior **Inicio · Movimientos · (+) · Deudas · Resumen**; en ≥ 768px menú lateral con lo mismo y Ajustes. El (+) abre el registro rápido (Task 10) vía contexto `useQuickAdd(): { open(kind?: 'gasto'|'ingreso'): void }`.
- Inicio: encabezado "Hola, {nombre}", selector de mes (‹ Dic 2026 ›), ⚙ a Ajustes; tarjeta **Disponible para gastar** (monto grande, barra y "{n}% libre"), línea "Por asignar" (en rojo si < 0) y botón **Repartir ingreso** si `porAsignar > 0`; lista de categorías con ícono, barra y `gastado / asignado`; **Próximos pagos** con los fijos no pagados (nombre, monto, fecha; insignia "Por pagar" si `isDue`). En ≥ 1024px, categorías a la izquierda y pagos a la derecha. Estado vacío amable si no hay categorías asignadas.

- [ ] **Step 1: Test E2E:** con datos demo precargados (helper `e2e/fixtures.ts` que escribe `localStorage['finanza-demo']`): ve Disponible `$ 180.000`, barra de Ocio en estado alerta (`data-status="alerta"`), Spotify en próximos pagos; en viewport 390×844 la barra inferior es visible, en 1280×800 el menú lateral.
- [ ] **Step 2:** FAIL. **Step 3:** Implementar. **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat(ui): estructura e Inicio`.

### Task 10: Registro rápido (+)

**Files:**
- Create: `src/ui/components/{Sheet,Keypad,CategoryChip}.tsx`, `src/app/(app)/quick-add.tsx`
- Test: `e2e/quick-add.spec.ts`

**Interfaces:**
- Consumes: `keypadPress`, `keypadToMoney` (Task 2); `useFinanceMutation`, `addTransaction` (Task 7); `useQuickAdd` (Task 9).
- Produces: `QuickAddSheet`. Arriba toggle **Gasto / Ingreso**; monto grande; teclado (1–9, `00`, `0`, `,` solo si la moneda tiene decimales, borrar); chips de categoría (gasto) o de tipo de ingreso (ingreso); fecha (hoy por defecto); nota opcional; botón **Guardar** deshabilitado con monto 0 o sin categoría/tipo. Tras guardar un ingreso, abre el reparto (Task 11) con ese ingreso.

- [ ] **Step 1: Test E2E:** (+) → teclear `18000` → elegir Comida → Guardar → Inicio muestra Comida con $ 18.000 más gastado, en menos de 4 toques tras el monto. Ingreso `200000` "Ingreso ocasional" → se abre "Repartir".
- [ ] **Step 2:** FAIL. **Step 3:** Implementar. **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat(ui): registro rápido`.

### Task 11: Repartir y mover plata entre categorías

**Files:**
- Create: `src/app/(app)/repartir/distribute-sheet.tsx`, `src/app/(app)/inicio/move-money-sheet.tsx`
- Test: `e2e/repartir.spec.ts`

**Interfaces:**
- Consumes: `buildDistributionDraft` (Task 5), `simulateExtraPayment`, `debtBalance` (Task 4), `addAllocations`, `addTransaction` (Task 7).
- Produces: `DistributeSheet({ income?: {amount, isExtra} })` — pasos en una sola vista desplazable: **Pagos fijos** (apartados sugeridos, editables), **Abono a deuda** (solo si el borrador lo trae: monto editable, texto "Terminas {n} meses antes y ahorras {monto} en intereses", opción Reducir plazo/Reducir cuota, botón Omitir), **Colchón** (si > 0, editable, Omitir), **Categorías** (campo por categoría; botón "Repetir lo del mes pasado" que copia los asignados del periodo anterior recortados a lo disponible). Contador fijo arriba: "Por asignar: {monto}" que nunca permite confirmar en negativo. Confirmar crea las allocations (`fijo`, `colchon`, `categoria`) del periodo actual y, si hay abono, una transacción `abono` (modo `cuota` también actualiza `installment` de la deuda con `installmentFor` y el monto del pago fijo ligado).
- `MoveMoneySheet`: de categoría A a B (o a/desde Por asignar) un monto ≤ restante de A → dos allocations con signo.

- [ ] **Step 1: Test E2E:** demo con préstamo y modo `sugerir`; ingreso extra 1.000.000 → reparto muestra préstamo apartado, sugerencia de abono 300.000 con texto de meses; confirmar con 200.000 a Comida → Inicio: Comida asignado +200.000, Por asignar correcto, deuda con saldo menor. Intentar asignar más de lo disponible → botón Confirmar deshabilitado. Mover 50.000 de Comida a Ocio → barras actualizadas.
- [ ] **Step 2:** FAIL. **Step 3:** Implementar. **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat(ui): repartir ingreso y mover plata`.

### Task 12: Movimientos

**Files:**
- Create: `src/app/(app)/movimientos/page.tsx`, `src/app/(app)/movimientos/edit-sheet.tsx`
- Test: `e2e/movimientos.spec.ts`

**Interfaces:**
- Consumes: `useFinanceData`, `updateTransaction`, `removeTransaction` (Task 7).
- Produces: lista agrupada por día (Hoy, Ayer, fecha), cada fila con ícono de categoría/tipo, nombre, nota y monto (ingresos con `+` en color acento). Filtros: mes (selector), tipo (Todos/Gastos/Ingresos/Fijos/Abonos), categoría. Tocar abre edición (monto, categoría, fecha, nota) y **Eliminar** con confirmación. Los `saldo_inicial` se muestran como "Saldo inicial".

- [ ] **Step 1: Test E2E:** filtrar por Comida muestra solo gastos de Comida; editar monto de un gasto actualiza Inicio; eliminar un ingreso ya repartido → Inicio muestra Por asignar en rojo sin errores (Review Focus 3).
- [ ] **Step 2:** FAIL. **Step 3:** Implementar. **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat(ui): movimientos`.

### Task 13: Pagos fijos

**Files:**
- Create: `src/app/(app)/ajustes/pagos-fijos/page.tsx`, `src/app/(app)/inicio/pay-fixed-sheet.tsx`
- Test: `e2e/pagos-fijos.spec.ts`

**Interfaces:**
- Consumes: `FixedLine` (Task 3), `splitInstallment`, `debtBalance` (Task 4), `upsertFixedPayment`, `removeFixedPayment`, `addTransaction` (Task 7).
- Produces: pantalla de Ajustes para crear/editar/desactivar pagos fijos (nombre, monto, día 1–31, categoría, deuda ligada opcional). En Inicio, tocar un pago "Por pagar" abre `PayFixedSheet`: monto prellenado (editable), **Confirmar pago** crea `pago_fijo` con `periodStart` del periodo actual y, si está ligado a deuda, `interest/principal` de `splitInstallment(debtBalance(...), rate, monto)`.

- [ ] **Step 1: Test E2E:** crear "Spotify" $16.900 día 12; en reparto se aparta; con hoy ≥ 12 aparece "Por pagar"; confirmar con $18.900 → desaparece de próximos pagos y Por asignar baja $2.000 extra.
- [ ] **Step 2:** FAIL. **Step 3:** Implementar. **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat(ui): pagos fijos`.

### Task 14: Deudas

**Files:**
- Create: `src/app/(app)/deudas/page.tsx`, `src/app/(app)/deudas/[id]/page.tsx`, `src/app/(app)/deudas/debt-form.tsx`
- Test: `e2e/deudas.spec.ts`

**Interfaces:**
- Consumes: todo `src/domain/debts.ts` (Task 4); `upsertDebt`, `removeDebt`, `addDebtAdjustment`, `addTransaction`, `upsertFixedPayment` (Task 7).
- Produces:
  - Lista: tarjeta por deuda con saldo, barra de avance (`1 − saldo/startingBalance`), "Faltan {n} cuotas" o el aviso de Review Focus 4. Botón "Agregar deuda".
  - Formulario: nombre, entidad, saldo actual, tasa (campo + selector **Efectiva anual / Mensual**, guardada con `toMonthlyRate`), cuota, día de pago; al crear, ofrece crear el pago fijo ligado (casilla marcada por defecto).
  - Detalle: datos, simulador (campo "¿Cuánto abonarías?" → resultado de `simulateExtraPayment` para ambas opciones, con la nota "Es una estimación; tu banco puede calcular distinto."), botones **Registrar abono** (monto + plazo/cuota) y **Ajustar saldo** (crea `DebtAdjustment` con fecha de hoy).

- [ ] **Step 1: Test E2E:** crear préstamo 10.000.000, 24% EA, cuota 450.000 → tarjeta con cuotas restantes; simular 1.000.000 → muestra meses ahorrados; ajustar saldo a 9.000.000 → tarjeta lo refleja; cuota 100.000 → aparece el aviso de intereses.
- [ ] **Step 2:** FAIL. **Step 3:** Implementar. **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat(ui): deudas y simulador`.

### Task 15: Resumen

**Files:**
- Create: `src/app/(app)/resumen/page.tsx`
- Test: `e2e/resumen.spec.ts`

**Interfaces:**
- Consumes: `buildSummary` (Task 5).
- Produces: barras agrupadas de los últimos 6 meses (entró vs salió, acento vs gris neutro, con etiquetas de monto compacto), y debajo "En qué se fue más" del mes elegido: categorías con su color, monto y % del total. SVG propio, sin librería de gráficas; leyenda directa, sin colores de categoría en las barras mensuales.

- [ ] **Step 1: Test E2E:** con 2 meses demo, aparecen 6 grupos (meses vacíos en 0) y la categoría con más gasto está primera.
- [ ] **Step 2:** FAIL. **Step 3:** Implementar. **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat(ui): resumen mensual`.

### Task 16: Ajustes y personalización

**Files:**
- Create: `src/app/(app)/ajustes/page.tsx`, `src/app/(app)/ajustes/categorias/page.tsx`, `src/ui/components/{IconPicker,ColorPicker}.tsx`
- Test: `e2e/ajustes.spec.ts`

**Interfaces:**
- Consumes: `ICONS`, `ICON_GROUPS`, `searchIcons`, `CATEGORY_COLORS` (Task 7); `saveProfile`, `upsertCategory`, `removeCategory`, `upsertIncomeType`, `exportAll`, `deleteAccount` (Task 7); `ThemeProvider` (Task 1).
- Produces secciones: **Categorías** (lista reordenable con flechas, crear/editar con `IconPicker` — buscador arriba y pestañas por grupo — y `ColorPicker` de 12 colores; eliminar → archiva si tiene movimientos); **Pagos fijos** (enlace a Task 13); **Tipos de ingreso** (nombre + "¿Es ingreso extra?"); **Deudas**: modo **Seguimiento / Sugerir abonos** y % sugerido (10–100, pasos de 5); **Colchón**: saldo actual y botón "Pasar a Por asignar" (allocation `colchon` negativa); **Apariencia**: Sistema/Claro/Oscuro y color principal (6 opciones de la paleta + esmeralda); **Regional**: moneda (aviso: "Cambiar la moneda no convierte tus montos"), formato (locale), día de inicio de mes, idioma (solo Español); **Cuenta**: cerrar sesión, **Exportar mis datos** (descarga JSON de `exportAll`), **Borrar cuenta** (confirmación escribiendo "BORRAR").

- [ ] **Step 1: Test E2E:** crear categoría "Mascotas" buscando "perro" en íconos y color 5 → aparece en Inicio y en el registro rápido; cambiar a modo oscuro → `html[data-theme="dark"]`; cambiar modo de deudas a Sugerir → el reparto de un ingreso extra muestra sugerencia; exportar descarga un JSON con `categories`.
- [ ] **Step 2:** FAIL. **Step 3:** Implementar. **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat(ui): ajustes y personalización`.

### Task 17: App instalable y guía de publicación

**Files:**
- Create: `src/app/manifest.ts`, `public/icons/icon-192.png`, `public/icons/icon-512.png`, `public/sw.js`, `src/app/sw-register.tsx`
- Modify: `README.md`
- Test: `e2e/pwa.spec.ts`

**Interfaces:**
- Produces: manifest (`name: 'Finanza'`, `display: 'standalone'`, `theme_color '#10B981'`, `background_color '#FAF8F5'`, `start_url '/inicio'`), service worker mínimo (cachea el shell estático; sin datos offline). README en español: crear proyecto Supabase, aplicar la migración, insertar correos en `allowed_emails`, activar Google en Auth, variables `NEXT_PUBLIC_SUPABASE_URL`/`NEXT_PUBLIC_SUPABASE_ANON_KEY`, desplegar en Vercel, instalar en el celular ("Agregar a pantalla de inicio"), y cómo correr el modo demo.

- [ ] **Step 1: Test E2E:** `/manifest.webmanifest` responde 200 con `display: standalone`; el service worker queda registrado.
- [ ] **Step 2:** FAIL. **Step 3:** Implementar. **Step 4:** Run `pnpm lint && pnpm test && pnpm test:db && pnpm build && pnpm e2e --trace off` → todo PASS.
- [ ] **Step 5:** Commit `feat: app instalable y guía de publicación`.
