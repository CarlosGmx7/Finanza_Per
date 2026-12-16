import { expect, test } from '@playwright/test'
import { demoData, seedDemo } from './fixtures'
import { getPeriod, localToday } from '../src/domain/period'

test('lista agrupada por día con Hoy, tipos y montos', async ({ page }) => {
  await seedDemo(page)
  await page.goto('/movimientos')
  await expect(page.getByRole('heading', { name: 'Movimientos' })).toBeVisible()
  await expect(page.getByTestId('tx-ingreso')).toContainText('+')
  await expect(page.getByTestId('tx-gasto')).toHaveCount(3)
})

test('filtrar por Comida muestra solo gastos de Comida', async ({ page }) => {
  await seedDemo(page)
  await page.goto('/movimientos')
  await page.getByLabel('Categoría', { exact: true }).selectOption({ label: 'Comida' })
  await expect(page.getByTestId('tx-gasto')).toHaveCount(1)
  await expect(page.getByTestId('tx-gasto')).toContainText('Comida')
  await expect(page.getByTestId('tx-ingreso')).toHaveCount(0)
})

test('filtrar por tipo Ingresos', async ({ page }) => {
  await seedDemo(page)
  await page.goto('/movimientos')
  await page.getByLabel('Tipo', { exact: true }).selectOption({ label: 'Ingresos' })
  await expect(page.getByTestId('tx-gasto')).toHaveCount(0)
  await expect(page.getByTestId('tx-ingreso')).toHaveCount(1)
})

test('editar el monto de un gasto actualiza Inicio', async ({ page }) => {
  await seedDemo(page)
  await page.goto('/movimientos')
  await page.getByLabel('Categoría', { exact: true }).selectOption({ label: 'Comida' })
  await page.getByTestId('tx-gasto').click()
  const dialog = page.getByRole('dialog', { name: 'Editar movimiento' })
  const amount = dialog.getByLabel('Monto')
  await amount.fill('70000')
  await dialog.getByRole('button', { name: 'Guardar' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByTestId('tx-gasto')).toContainText('70.000')
  await page.getByTestId('side-menu').or(page.getByTestId('bottom-bar')).getByRole('link', { name: 'Inicio' }).first().click()
  // Disponible: 180.000 - 20.000 más gastados en Comida
  await expect(page.getByTestId('por-asignar')).toHaveText(/\$\s?630\.000/)
})

test('eliminar pide confirmación', async ({ page }) => {
  await seedDemo(page)
  await page.goto('/movimientos')
  await page.getByLabel('Categoría', { exact: true }).selectOption({ label: 'Comida' })
  await page.getByTestId('tx-gasto').click()
  const dialog = page.getByRole('dialog', { name: 'Editar movimiento' })
  await dialog.getByRole('button', { name: 'Eliminar' }).click()
  await expect(dialog.getByText('¿Eliminar este movimiento?')).toBeVisible()
  await dialog.getByRole('button', { name: 'Cancelar' }).click()
  await expect(dialog.getByText('¿Eliminar este movimiento?')).toHaveCount(0)
  await dialog.getByRole('button', { name: 'Eliminar' }).click()
  await dialog.getByRole('button', { name: 'Sí, eliminar' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByTestId('tx-gasto')).toHaveCount(0)
})

test('eliminar un ingreso ya repartido deja lo disponible en rojo, sin errores', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await seedDemo(page, { transactions: demoData().transactions })
  await page.goto('/movimientos')
  await page.getByTestId('tx-ingreso').click()
  const dialog = page.getByRole('dialog', { name: 'Editar movimiento' })
  await dialog.getByRole('button', { name: 'Eliminar' }).click()
  await dialog.getByRole('button', { name: 'Sí, eliminar' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.getByTestId('side-menu').or(page.getByTestId('bottom-bar')).getByRole('link', { name: 'Inicio' }).first().click()
  const porAsignar = page.getByTestId('por-asignar')
  await expect(porAsignar).toHaveText(/^-\$\s?170\.000$/)
  await expect(porAsignar).toHaveClass(/text-danger/)
  expect(errors).toEqual([])
})

test('encabezados Hoy y Ayer', async ({ page }) => {
  const base = demoData()
  const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  const now = new Date()
  const yesterday = iso(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1))
  const today = localToday()
  const start = getPeriod(today, 1).start
  test.skip(yesterday < start, 'ayer cae en el mes anterior')
  const g = base.transactions[1]
  await seedDemo(page, { transactions: [{ ...g, id: 'g-hoy', date: today }, { ...g, id: 'g-ayer', date: yesterday }] })
  await page.goto('/movimientos')
  await expect(page.getByRole('heading', { name: 'Hoy' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Ayer' })).toBeVisible()
})

test('editar el monto de un pago fijo ligado a deuda reajusta capital e interés', async ({ page }) => {
  const base = demoData()
  const start = getPeriod(localToday(), 1).start
  await seedDemo(page, {
    debts: [{ id: 'd1', name: 'Tarjeta', lender: null, monthlyRate: 0.02, installment: 450000, paymentDay: 5, startDate: '2020-01-01', startingBalance: 10000000 }],
    fixedPayments: [{ ...base.fixedPayments[0], id: 'fx-deuda', name: 'Cuota tarjeta', debtId: 'd1' }],
    transactions: [{ id: 'tx-pf', kind: 'pago_fijo', date: start, amount: 450000, fixedPaymentId: 'fx-deuda', periodStart: start, interest: 200000, principal: 250000, note: null }],
  })
  await page.goto('/movimientos')
  await page.getByTestId('tx-pago_fijo').click()
  const dialog = page.getByRole('dialog', { name: 'Editar movimiento' })
  await dialog.getByLabel('Monto').fill('150000')
  await dialog.getByRole('button', { name: 'Guardar' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  const saved = await page.evaluate(() => JSON.parse(window.localStorage.getItem('finanza-demo')!).transactions.find((t: { id: string }) => t.id === 'tx-pf'))
  expect([saved.amount, saved.interest, saved.principal, saved.periodStart]).toEqual([150000, 150000, 0, start])

  await page.getByTestId('tx-pago_fijo').click()
  await dialog.getByLabel('Monto').fill('500000')
  await dialog.getByRole('button', { name: 'Guardar' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  const raised = await page.evaluate(() => JSON.parse(window.localStorage.getItem('finanza-demo')!).transactions.find((t: { id: string }) => t.id === 'tx-pf'))
  expect([raised.interest, raised.principal]).toEqual([150000, 350000])
})
