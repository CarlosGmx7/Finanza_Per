import { expect, test, type Page } from '@playwright/test'
import { debtBalance } from '../src/domain/debts'
import { getPeriod, localToday, shiftPeriod } from '../src/domain/period'
import { demoData, seedDemo } from './fixtures'

const base = demoData()
const start = base.allocations[0].periodStart

async function seedWithDebt(page: Page) {
  await seedDemo(page, {
    profile: { ...base.profile, debtMode: 'sugerir', debtSuggestPct: 0.3 },
    debts: [{ id: 'debt-1', name: 'Préstamo', lender: null, monthlyRate: 0.02, installment: 450000, paymentDay: 28, startDate: start, startingBalance: 10000000 }],
    fixedPayments: [
      ...base.fixedPayments,
      { id: 'fx-prestamo', name: 'Cuota Préstamo', amount: 450000, dayOfMonth: 28, categoryId: 'cat-Otros', debtId: 'debt-1', active: true },
    ],
  })
}

async function registerExtraIncome(page: Page) {
  await page.getByTestId('side-menu').getByRole('button', { name: 'Registrar' }).click()
  const dialog = page.getByRole('dialog', { name: 'Registrar' })
  await dialog.getByRole('button', { name: 'Ingreso', exact: true }).click()
  for (const k of ['1', '00', '00', '00']) await dialog.getByRole('button', { name: k, exact: true }).click()
  await dialog.getByRole('button', { name: 'Ingreso ocasional' }).click()
  await dialog.getByRole('button', { name: 'Guardar' }).click()
}

test('repartir un ingreso extra: fijos, abono sugerido y categoría', async ({ page }) => {
  await seedWithDebt(page)
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/inicio')
  await registerExtraIncome(page)

  const dialog = page.getByRole('dialog', { name: 'Repartir' })
  await expect(dialog).toBeVisible()
  // Por asignar 1.650.000 - fijos 470.000 - abono 300.000
  await expect(dialog.getByTestId('distribute-counter')).toHaveText(/\$\s?880\.000/)
  await expect(dialog.getByLabel('Apartar para Cuota Préstamo')).toHaveValue('450000')
  await expect(dialog.getByLabel('Abono a Préstamo')).toHaveValue('300000')
  await expect(dialog.getByTestId('debt-savings')).toContainText(/Terminas 1 mes antes y ahorras \$\s?[\d.]+ en intereses/)
  await dialog.getByRole('button', { name: 'Reducir cuota' }).click()
  await expect(dialog.getByTestId('debt-savings')).toContainText('Tu cuota baja a')
  await dialog.getByRole('button', { name: 'Reducir plazo' }).click()

  // un tope no aparta plata: no baja el contador
  const comida = dialog.getByLabel('Tope de Comida')
  const confirm = dialog.getByRole('button', { name: 'Confirmar' })
  await comida.fill('200000')
  await expect(dialog.getByTestId('distribute-counter')).toHaveText(/\$\s?880\.000/)
  await expect(confirm).toBeEnabled()
  await confirm.click()

  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByTestId('cat-Comida')).toContainText('$ 400.000')
  await expect(page.getByTestId('por-asignar')).toHaveText(/\$\s?880\.000/)
  const saved = await page.evaluate(() => JSON.parse(window.localStorage.getItem('finanza-demo')!))
  const abono = saved.transactions.find((t: { kind: string }) => t.kind === 'abono')
  expect(abono).toMatchObject({ amount: 300000, debtId: 'debt-1', mode: 'plazo' })
  expect(saved.allocations.filter((a: { bucket: string }) => a.bucket === 'fijo')).toHaveLength(2)
  expect(debtBalance(saved.debts[0], saved.transactions, saved.debtAdjustments, saved.fixedPayments)).toBe(9700000)
})

test('un fallo parcial se reintenta sin duplicar el abono ni los apartados', async ({ page }) => {
  await seedWithDebt(page)
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/inicio')
  await registerExtraIncome(page)
  const dialog = page.getByRole('dialog', { name: 'Repartir' })
  await dialog.getByLabel('Tope de Comida').fill('200000')
  await expect(dialog.getByTestId('distribute-counter')).toHaveText(/\$\s?880\.000/)

  await page.evaluate(() => ((window as unknown as { __failNext: string }).__failNext = 'addAllocations'))
  const confirm = dialog.getByRole('button', { name: 'Confirmar' })
  await confirm.click()
  await expect(dialog.getByRole('alert')).toContainText('Una parte ya quedó guardada')
  // el abono ya está descontado de Por asignar, pero el contador no lo cuenta dos veces
  await expect(dialog.getByTestId('distribute-counter')).toHaveText(/\$\s?880\.000/)
  await expect(confirm).toBeEnabled()

  await confirm.click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  const saved = await page.evaluate(() => JSON.parse(window.localStorage.getItem('finanza-demo')!))
  expect(saved.transactions.filter((t: { kind: string }) => t.kind === 'abono')).toHaveLength(1)
  expect(saved.allocations.filter((a: { bucket: string }) => a.bucket === 'fijo')).toHaveLength(2)
  await expect(page.getByTestId('por-asignar')).toHaveText(/\$\s?880\.000/)
})

test('si falla el abono, editar el monto y reintentar escribe lo que se ve', async ({ page }) => {
  await seedWithDebt(page)
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/inicio')
  await registerExtraIncome(page)
  const dialog = page.getByRole('dialog', { name: 'Repartir' })
  await page.evaluate(() => ((window as unknown as { __failNext: string }).__failNext = 'addTransaction'))
  await dialog.getByRole('button', { name: 'Confirmar' }).click()
  await expect(dialog.getByRole('alert')).toBeVisible()
  await dialog.getByLabel('Abono a Préstamo').fill('100000')
  await dialog.getByRole('button', { name: 'Reducir cuota' }).click()
  await dialog.getByRole('button', { name: 'Confirmar' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  const saved = await page.evaluate(() => JSON.parse(window.localStorage.getItem('finanza-demo')!))
  const abonos = saved.transactions.filter((t: { kind: string }) => t.kind === 'abono')
  expect(abonos).toHaveLength(1)
  expect(abonos[0]).toMatchObject({ amount: 100000, mode: 'cuota' })
  expect(saved.debts[0].installment).toBeLessThan(450000)
})

test('si falla el abono y luego se deja en 0, el reintento no escribe el abono viejo', async ({ page }) => {
  await seedWithDebt(page)
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/inicio')
  await registerExtraIncome(page)
  const dialog = page.getByRole('dialog', { name: 'Repartir' })
  await page.evaluate(() => ((window as unknown as { __failNext: string }).__failNext = 'addTransaction'))
  await dialog.getByRole('button', { name: 'Confirmar' }).click()
  await expect(dialog.getByRole('alert')).toBeVisible()
  await dialog.getByLabel('Abono a Préstamo').fill('0')
  await dialog.getByRole('button', { name: 'Confirmar' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  const saved = await page.evaluate(() => JSON.parse(window.localStorage.getItem('finanza-demo')!))
  expect(saved.transactions.filter((t: { kind: string }) => t.kind === 'abono')).toHaveLength(0)
  expect(saved.debts[0].installment).toBe(450000)
  expect(saved.allocations.some((a: { bucketId: string }) => a.bucketId === 'fx-prestamo')).toBe(true)
})

test('si el abono salda la deuda, no se aparta la cuota de su pago fijo', async ({ page }) => {
  await seedDemo(page, {
    profile: { ...base.profile, debtMode: 'sugerir', debtSuggestPct: 0.3 },
    debts: [{ id: 'debt-1', name: 'Préstamo', lender: null, monthlyRate: 0, installment: 450000, paymentDay: 28, startDate: start, startingBalance: 400000 }],
    fixedPayments: [
      ...base.fixedPayments,
      { id: 'fx-prestamo', name: 'Cuota Préstamo', amount: 450000, dayOfMonth: 28, categoryId: 'cat-Otros', debtId: 'debt-1', active: true },
    ],
  })
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/inicio')
  await registerExtraIncome(page)
  const dialog = page.getByRole('dialog', { name: 'Repartir' })
  // abono sugerido 300.000 no salda: se aparta la cuota (1.650.000 - 470.000 - 300.000)
  await expect(dialog.getByTestId('distribute-counter')).toHaveText(/\$\s?880\.000/)
  await expect(dialog.getByLabel('Apartar para Cuota Préstamo')).toBeVisible()
  await dialog.getByLabel('Abono a Préstamo').fill('400000')
  // salda la deuda: la cuota ya no se aparta (1.650.000 - 20.000 - 400.000)
  await expect(dialog.getByLabel('Apartar para Cuota Préstamo')).toHaveCount(0)
  await expect(dialog.getByText('Este abono salda la deuda')).toBeVisible()
  await expect(dialog.getByTestId('distribute-counter')).toHaveText(/\$\s?1\.230\.000/)
  await dialog.getByRole('button', { name: 'Confirmar' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  const saved = await page.evaluate(() => JSON.parse(window.localStorage.getItem('finanza-demo')!))
  expect(saved.allocations.some((a: { bucketId: string }) => a.bucketId === 'fx-prestamo')).toBe(false)
  expect(saved.allocations.some((a: { bucketId: string }) => a.bucketId === 'fx-spotify')).toBe(true)
  expect(saved.fixedPayments.find((f: { id: string }) => f.id === 'fx-prestamo').active).toBe(false)
  await expect(page.getByTestId('por-asignar')).toHaveText(/\$\s?1\.230\.000/)
})

test('abono reduciendo cuota actualiza la cuota de la deuda y del pago fijo', async ({ page }) => {
  await seedWithDebt(page)
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/inicio')
  await registerExtraIncome(page)
  const dialog = page.getByRole('dialog', { name: 'Repartir' })
  await dialog.getByRole('button', { name: 'Reducir cuota' }).click()
  await dialog.getByRole('button', { name: 'Confirmar' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  const saved = await page.evaluate(() => JSON.parse(window.localStorage.getItem('finanza-demo')!))
  expect(saved.debts[0].installment).toBeLessThan(450000)
  expect(saved.fixedPayments.find((f: { id: string }) => f.id === 'fx-prestamo').amount).toBe(saved.debts[0].installment)
})

test('Repetir lo del mes pasado copia los topes tal cual', async ({ page }) => {
  const msd = base.profile.monthStartDay
  const prev = shiftPeriod(getPeriod(localToday(), msd), msd, -1).start
  const old = (name: string, amount: number, n: number) => ({ id: `old-${n}`, date: prev, periodStart: prev, bucket: 'categoria' as const, bucketId: `cat-${name}`, amount })
  await seedDemo(page, { allocations: [...base.allocations, old('Comida', 500000, 1), old('Ocio', 300000, 2)] })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/inicio')
  await page.getByRole('button', { name: 'Repartir ingreso' }).click()
  const dialog = page.getByRole('dialog', { name: 'Repartir' })
  // Disponible 650.000 - Spotify 20.000 = 630.000; los topes copiados no lo cambian
  await expect(dialog.getByTestId('distribute-counter')).toHaveText(/\$\s?630\.000/)
  await dialog.getByRole('button', { name: 'Repetir lo del mes pasado' }).click()
  await expect(dialog.getByLabel('Tope de Comida')).toHaveValue('500000')
  await expect(dialog.getByLabel('Tope de Ocio')).toHaveValue('300000')
  await expect(dialog.getByTestId('distribute-counter')).toHaveText(/Disponible: \$\s?630\.000$/)
  await expect(dialog.getByRole('button', { name: 'Confirmar' })).toBeEnabled()
})

test('cambiar el tope de Comida no cambia lo disponible', async ({ page }) => {
  await seedDemo(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/inicio')
  // Comida: tope 200.000, gastado 50.000. Disponible 650.000.
  await page.getByRole('button', { name: 'Editar tope de Comida' }).click()
  const dialog = page.getByRole('dialog', { name: 'Tope de Comida' })
  const save = dialog.getByRole('button', { name: 'Guardar tope' })
  await expect(dialog.getByLabel('Tope del mes')).toHaveValue('200000')
  await expect(save).toBeDisabled()
  await dialog.getByLabel('Tope del mes').fill('300000')
  await expect(dialog.getByTestId('cap-left')).toContainText('$ 250.000')
  await save.click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByTestId('por-asignar')).toHaveText(/\$\s?650\.000/)
  await expect(page.getByTestId('cat-Comida')).toContainText('$ 300.000')

  // Por debajo de lo gastado: avisa el exceso y la categoría queda excedida; lo disponible no cambia.
  await page.getByRole('button', { name: 'Editar tope de Comida' }).click()
  await dialog.getByLabel('Tope del mes').fill('20000')
  await expect(dialog.getByTestId('cap-left')).toContainText('$ 30.000')
  await save.click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByTestId('por-asignar')).toHaveText(/\$\s?650\.000/)
  await expect(page.getByTestId('cat-Comida').getByRole('progressbar')).toHaveAttribute('data-status', 'excedido')
})

test('el panel atrapa el foco con Tab y bloquea el scroll del fondo', async ({ page }) => {
  await seedDemo(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/inicio')
  await page.getByRole('button', { name: 'Editar tope de Comida' }).click()
  const dialog = page.getByRole('dialog', { name: 'Tope de Comida' })
  await expect(page.locator('body')).toHaveCSS('overflow', 'hidden')
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press('Tab')
    expect(await dialog.evaluate((el) => el.contains(document.activeElement))).toBe(true)
  }
  await page.keyboard.press('Shift+Tab')
  expect(await dialog.evaluate((el) => el.contains(document.activeElement))).toBe(true)
  await page.keyboard.press('Escape')
  await expect(page.locator('body')).not.toHaveCSS('overflow', 'hidden')
})

test('marcar una categoría como gasto fijo muestra el saldo después de fijos', async ({ page }) => {
  await seedDemo(page)
  await page.goto('/inicio')
  // Solo Spotify (20.000) pendiente: 650.000 - 20.000
  await expect(page.getByTestId('tras-fijos')).toHaveText(/\$\s?630\.000/)
  await page.getByRole('button', { name: 'Editar tope de Comida' }).click()
  const dialog = page.getByRole('dialog', { name: 'Tope de Comida' })
  await dialog.getByRole('switch', { name: /Es un gasto fijo/ }).click()
  await dialog.getByRole('button', { name: 'Guardar tope' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  // Comida: tope 200.000, gastado 50.000 → faltan 150.000. Lo disponible no cambia.
  await expect(page.getByTestId('por-asignar')).toHaveText(/\$\s?650\.000/)
  await expect(page.getByTestId('tras-fijos')).toHaveText(/\$\s?480\.000/)
  await expect(page.getByTestId('cat-Comida')).toContainText('Fijo')
  // Se guarda en la categoría
  const saved = await page.evaluate(() => JSON.parse(window.localStorage.getItem('finanza-demo')!))
  expect(saved.categories.find((c: { name: string }) => c.name === 'Comida').fixed).toBe(true)
})

function seedFixedPaid(page: Page) {
  const d = demoData()
  const start = d.transactions[0].date
  return seedDemo(page, {
    categories: d.categories.map((c) => (c.name === 'Comida' ? { ...c, fixed: true } : c)),
    // Comida: tope 200.000; con este gasto llega a 200.000 → el gasto fijo se cumplió
    transactions: [...d.transactions, { id: 'tx-comida-2', kind: 'gasto', date: start, amount: 150000, categoryId: 'cat-Comida', note: null }],
  })
}

test('al cumplirse un gasto fijo pregunta si quitarlo de fijos', async ({ page }) => {
  await seedFixedPaid(page)
  await page.goto('/inicio')
  const row = page.getByTestId('cat-Comida')
  await expect(row.getByTestId('fixed-done')).toContainText('Ya cumpliste este gasto fijo')
  await row.getByRole('button', { name: 'Quitar de fijos' }).click()
  await expect(row.getByTestId('fixed-done')).toHaveCount(0)
  await expect(row).not.toContainText('Fijo')
  const saved = await page.evaluate(() => JSON.parse(window.localStorage.getItem('finanza-demo')!))
  expect(saved.categories.find((c: { name: string }) => c.name === 'Comida').fixed).toBe(false)
})

test('mantener un gasto fijo cumplido oculta la pregunta ese mes', async ({ page }) => {
  await seedFixedPaid(page)
  await page.goto('/inicio')
  const row = page.getByTestId('cat-Comida')
  await row.getByRole('button', { name: 'Mantener' }).click()
  await expect(row.getByTestId('fixed-done')).toHaveCount(0)
  await expect(row).toContainText('Fijo')
  await page.reload()
  await expect(page.getByTestId('cat-Comida')).toContainText('Fijo')
  await expect(page.getByTestId('cat-Comida').getByTestId('fixed-done')).toHaveCount(0)
})
