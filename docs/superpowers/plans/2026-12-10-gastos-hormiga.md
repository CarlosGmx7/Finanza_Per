# Gastos hormiga Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Marcar gastos como "hormiga" con tipos propios y verlos en una pestaña aparte con gráfica de en qué se gasta más.

**Architecture:** Un `gasto` gana `antTypeId` opcional; tabla nueva `ant_types` con el mismo patrón que `categories` (RLS, FK compuesta, archivar si está en uso). La agregación es una función pura en `src/domain/ants.ts`; la pestaña `/hormiga` solo la muestra. El presupuesto (`computeBudget`) no cambia.

**Tech Stack:** Next.js 15 App Router, React 19, TS strict, Tailwind v4, TanStack Query, next-intl, Supabase + LocalRepo (demo), Vitest, Playwright 1.63.0.

**Spec:** `docs/superpowers/specs/2026-12-10-gastos-hormiga-design.md`

## Global Constraints

- Dinero siempre en enteros de unidades menores; nada de floats en montos.
- Textos solo en `messages/es.json` (namespace nuevo `ants`), nada de español quemado en componentes.
- Íconos solo vía el registro (`src/ui/icons/registry.ts`); colores de `CATEGORY_COLORS` (12).
- Migración nueva `supabase/migrations/20261211000000_ant_types.sql`; no editar la inicial.
- No cambiar `computeBudget` ni ningún cálculo de presupuesto.
- Interruptor "Gasto hormiga" apagado por defecto y visible solo para `gasto`.
- Escrituras múltiples a prueba de reintento con guardas en refs (patrón existente).
- Playwright: nunca `playwright install`; siempre `--trace off`; servidor en 3100 con `NEXT_PUBLIC_DEMO=1`.

## Review Focus

- Un gasto hormiga editado a `ingreso` (u otro tipo) debe perder `antTypeId`; la BD lo rechaza si no → probado en Task 1 (DB) y Task 3 (e2e).
- Tipo archivado: no aparece en los selectores, pero sus gastos siguen contando en la gráfica con su nombre/color → Task 2 (unit) y Task 3.
- Mes sin gastos hormiga y mes anterior en 0: cambio % es `null` (no `NaN`/`Infinity`), pantalla muestra estado vacío → Task 2 y Task 4.
- Doble toque en "Crear tipos sugeridos" o reintento tras fallo: nunca duplica tipos → Task 1 (`seedAntTypes` idempotente) y Task 4.
- Tipo con % que redondea a 0 muestra "<1%" (como Resumen) → Task 4.

---

### Task 0: Cambio del día de inicio de mes atómico (arrastre de la revisión final)

Contexto: la revisión final encontró que la normalización sin estado `normalizePeriodStart` deja huérfano el periodo actual en ~26% de los casos (p. ej. cambiar 1→15 el 10 de diciembre) y no es inyectiva (1→16 manda enero y febrero al mismo periodo). Decisión: reescribir las llaves de periodo en el momento del cambio, en una sola transacción.

**Files:**
- Create: `supabase/migrations/20261210120000_change_month_start_day.sql`
- Modify: `src/domain/period.ts`, `src/domain/budget.ts`, `src/app/(app)/repartir/distribute-sheet.tsx`, `src/data/repo.ts`, `src/data/supabase-repo.ts`, `src/data/local-repo.ts`, `src/app/(app)/ajustes/personalization-sections.tsx`, `src/app/(app)/onboarding-guard.tsx`
- Test: `tests/domain/period.test.ts`, `tests/domain/local-repo.test.ts`, `tests/db/rls.test.ts`, e2e de Ajustes/Repartir

**Interfaces:**
- Produces:
  - `remapPeriodStart(start: ISODate, oldDay: number, newDay: number, today: ISODate): ISODate` en `period.ts`: `k` = meses entre `getPeriod(today, oldDay).start` y `start` (por año/mes); resultado = `shiftPeriod(getPeriod(today, newDay), newDay, k).start`. Periodo actual → periodo actual; monótona e inyectiva.
  - `FinanceRepo.changeMonthStartDay(newDay: number, today: ISODate): Promise<void>`: actualiza `profiles.month_start_day` y reescribe `allocations.period_start` y `transactions.period_start` (`pago_fijo`) del usuario con `remapPeriodStart`, todo o nada. Supabase: función SQL `public.change_month_start_day(new_day int, today date)` `security invoker` (RLS aplica), en plpgsql con la misma regla, llamada por `rpc`; no-op si el día no cambia. LocalRepo: dentro de un solo `mutate`.
  - Se elimina `normalizePeriodStart` y su uso en `budget.ts` y `distribute-sheet.tsx` (las llaves vuelven a compararse directo).

- [ ] **Step 1: Pruebas que fallan:** unit `remapPeriodStart` — 1→15 con hoy 2026-12-10: `2026-12-01`→`2026-11-15`, `2026-11-01`→`2026-10-15`; 1→16 con hoy 2026-02-20: enero y febrero van a periodos distintos; fuerza bruta 1..28×1..28 sobre 48 meses: actual→actual, inyectiva, mismo día → identidad. LocalRepo: tras `changeMonthStartDay` el presupuesto del periodo actual conserva lo asignado por categoría y las reservas de fijos. DB: la función reescribe solo filas del usuario que llama y deja todo igual si falla a mitad (p. ej. día 29 → error del check y nada cambia).
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Implementar; Ajustes usa `changeMonthStartDay` en vez de `saveProfile({ monthStartDay })`.
- [ ] **Step 4: Menores del mismo arrastre:** (a) en Repartir, si el abono salda la deuda (`plan.closes`), no escribir la reserva `fijo` del pago fijo ligado y quitarla del contador; e2e. (b) `onboarding-guard.tsx`: no mostrar la pantalla de error antes de redirigir a `/login` (calcular "verificando sesión" de forma síncrona).
- [ ] **Step 5:** `pnpm lint && pnpm exec tsc --noEmit && pnpm test && pnpm test:db && pnpm build && pnpm e2e --trace off` → PASS.
- [ ] **Step 6:** Commit `fix: cambio de día de inicio de mes atómico`.

### Task 1: Datos de tipos hormiga

**Files:**
- Create: `supabase/migrations/20261211000000_ant_types.sql`
- Modify: `src/domain/types.ts`, `src/data/repo.ts`, `src/data/supabase-repo.ts`, `src/data/local-repo.ts`, `src/data/defaults.ts`
- Test: `tests/db/rls.test.ts`, `tests/domain/local-repo.test.ts`

**Interfaces:**
- Produces:
  - `interface AntType { id: Id; name: string; icon: string; color: string; sortOrder: number; archived: boolean }`
  - variante `gasto` de `Transaction` gana `antTypeId?: Id | null`
  - `FinanceData.antTypes: AntType[]` (también en `exportAll`)
  - `FinanceRepo.upsertAntType(t: New<AntType> & { id?: Id }): Promise<AntType>`
  - `FinanceRepo.removeAntType(id: Id): Promise<void>` — archiva si algún gasto lo usa, si no borra
  - `FinanceRepo.seedAntTypes(): Promise<void>` — crea los sugeridos solo si el usuario no tiene ningún tipo (activo o archivado); idempotente
  - `DEFAULT_ANT_TYPES` en `src/data/defaults.ts`: Café, Snacks, Domicilios, Antojos, Transporte por app (íconos del registro, colores distintos de la paleta)

- [ ] **Step 1: Pruebas que fallan.** DB (`pnpm test:db`): `ant_types` con RLS (otro usuario no ve ni inserta con user ajeno); `transactions.ant_type_id` con FK compuesta (no se puede apuntar al tipo de otro usuario); check `ant_type_id is null or kind = 'gasto'` (insertar `ingreso` con `ant_type_id` → error /violates/). LocalRepo (Vitest): `seedAntTypes` dos veces → 5 tipos; `removeAntType` de tipo usado → `archived: true`, de tipo sin uso → desaparece; `deleteAccount` limpia tipos.
- [ ] **Step 2:** Correr y ver FAIL.
- [ ] **Step 3: Migración.** Tabla `ant_types` igual a `categories` (id, user_id default auth.uid(), name, icon, color, sort_order, archived, created_at, unique (id,user_id)), índice por user_id, RLS + política `ant_types_owner` + grants igual al bucle de la inicial; `alter table transactions add column ant_type_id uuid`, FK `(ant_type_id, user_id) references ant_types (id, user_id) on delete restrict`, check `transactions_ant_type_only_gasto`.
- [ ] **Step 4: Repos.** SupabaseRepo: listar con paginación existente, mapear `ant_type_id` ↔ `antTypeId` en `txFrom/txTo`, añadir `ant_type_id: null` al reseteo de columnas de `updateTransaction`, y borrar `ant_types` en `deleteAccount` justo después de `transactions` (por la FK). LocalRepo: mismo comportamiento; al actualizar una transacción que deja de ser `gasto`, se quita `antTypeId`.
- [ ] **Step 5:** `pnpm test`, `pnpm test:db`, `pnpm exec tsc --noEmit` → PASS.
- [ ] **Step 6:** Commit `feat(datos): tipos de gasto hormiga`.

### Task 2: Agregación de gastos hormiga

**Files:**
- Create: `src/domain/ants.ts`
- Test: `tests/domain/ants.test.ts`

**Interfaces:**
- Consumes: `AntType`, `Transaction`, `Period`, `inPeriod` (`src/domain/period.ts`).
- Produces:
  ```ts
  export interface AntTypeTotal { antTypeId: Id; total: Money; count: number; pct: number } // pct 0–100 sin redondear
  export interface AntSummary { total: Money; prevTotal: Money; changePct: number | null; count: number; byType: AntTypeTotal[]; items: Transaction[] }
  export function buildAntSummary(transactions: Transaction[], period: Period, prevPeriod: Period): AntSummary
  ```
  Solo cuenta `kind === 'gasto'` con `antTypeId` no nulo. `byType` ordenado por `total` desc (empate: `antTypeId` asc). `items` del periodo ordenados por fecha desc. `changePct = prevTotal === 0 ? null : (total − prevTotal) / prevTotal × 100`.

- [ ] **Step 1: Pruebas que fallan:** `orders types by total desc` (café 30.000 en 3 gastos, snacks 12.000 en 1 → café primero, count 3, pct 71.43…); `ignores non-ant and other periods` (gasto sin tipo, ingreso, gasto hormiga del mes anterior no cuentan en `total`); `changePct` 25.000 vs 20.000 → 25; `prev 0 → changePct null`; `empty month → total 0, byType [], changePct null`; un tipo archivado sigue apareciendo en `byType` (la función no filtra por archivado).
- [ ] **Step 2:** `pnpm test tests/domain/ants.test.ts` → FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** → PASS.
- [ ] **Step 5:** Commit `feat(dominio): resumen de gastos hormiga`.

### Task 3: Marcar gastos como hormiga y administrar tipos

**Files:**
- Modify: `src/app/(app)/quick-add.tsx`, `src/app/(app)/quick-add-context.tsx`, `src/app/(app)/movimientos/edit-sheet.tsx`, `src/app/(app)/movimientos/page.tsx`, `src/app/(app)/ajustes/page.tsx`, `messages/es.json`
- Create: `src/app/(app)/ajustes/hormiga/page.tsx`, `src/ui/components/AntTypeChips.tsx`
- Test: `e2e/hormiga-registro.spec.ts`, `e2e/fixtures.ts` (tipos demo)

**Interfaces:**
- Consumes: Task 1 repo methods; `IconPicker`, `ColorPicker`, `Sheet`.
- Produces:
  - `QuickAddContext.open(kind?: QuickAddKind, opts?: { ant?: boolean }): void` — `ant: true` abre en `gasto` con el interruptor encendido.
  - `<AntTypeChips types={AntType[]} value={Id | null} onChange={(id: Id) => void} />` — solo tipos no archivados, en `sortOrder`; radiogroup accesible.
  - Ruta `/ajustes/hormiga` (crear, editar, reordenar con flechas, eliminar → `removeAntType`), enlazada desde Ajustes como "Tipos de hormiga", siguiendo `ajustes/categorias/page.tsx`.

- [ ] **Step 1: E2E que falla:** con tipos demo, en registro rápido el interruptor "Gasto hormiga" no aparece para ingreso, aparece apagado para gasto; encenderlo sin elegir tipo deshabilita Guardar; guardar con "Café" → en Movimientos la fila tiene el indicador hormiga y en Inicio sigue descontando de su categoría; editar ese gasto y quitar el interruptor → sin indicador; editarlo a ingreso → `antTypeId` ausente en localStorage; en `/ajustes/hormiga` crear "Chicles" y eliminar un tipo usado → queda archivado y no sale en los chips.
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Implementar. El interruptor solo existe en la variante gasto; apagarlo o cambiar de tipo de movimiento deja `antTypeId: null`.
- [ ] **Step 4:** `pnpm e2e e2e/hormiga-registro.spec.ts --trace off`, `pnpm lint`, `pnpm exec tsc --noEmit` → PASS.
- [ ] **Step 5:** Commit `feat(ui): marcar gastos hormiga y administrar sus tipos`.

### Task 4: Pestaña Hormiga

**Files:**
- Create: `src/app/(app)/hormiga/page.tsx`, `src/app/(app)/hormiga/ant-bars.tsx`
- Modify: `src/ui/components/AppNav.tsx`, `messages/es.json`
- Test: `e2e/hormiga.spec.ts`

**Interfaces:**
- Consumes: `buildAntSummary` (Task 2), `AntTypeChips`/`open(…, { ant: true })` (Task 3), `seedAntTypes` (Task 1), `MonthSelector`, `MoneyText`, `getPeriod`/`shiftPeriod`.
- Produces: ruta `/hormiga`; ítem de menú `ants` (ícono del registro, p. ej. `Bug` o `Coffee`) entre Movimientos y Deudas en móvil y escritorio.

- [ ] **Step 1: E2E que falla:** sin tipos → estado vacío con "Crear tipos sugeridos"; tocarlo dos veces rápido → exactamente 5 tipos; botón "Agregar gasto hormiga" abre el registro con el interruptor encendido; con datos demo de 2 meses: el tipo con más gasto es la primera barra, se ve el total del mes, el # de gastos y el cambio vs. mes anterior; un tipo con <0,5% muestra "<1%"; mes sin gastos hormiga muestra estado vacío y no "NaN"/"Infinity"; un gasto de tipo archivado sigue en las barras; el menú inferior tiene 5 enlaces + botón central y a 360 px no se desborda (captura a deviceScaleFactor 1).
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Implementar. Barras horizontales HTML/SVG propias (como Resumen, sin librería): color del tipo, nombre, `MoneyText`, % del total. Resumen arriba: total, cambio % con flecha y texto (subir = `--warn`, bajar = acento), número de gastos. Debajo, lista de gastos del mes (fecha, tipo, categoría, monto). "Crear tipos sugeridos" con guarda en ref + `seedAntTypes` idempotente.
- [ ] **Step 4:** `pnpm lint && pnpm test && pnpm build && pnpm e2e --trace off` → todo PASS.
- [ ] **Step 5:** Commit `feat(ui): pestaña de gastos hormiga`.
