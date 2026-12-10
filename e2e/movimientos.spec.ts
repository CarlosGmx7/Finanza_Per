import { expect, test } from '@playwright/test'
import { demoData, seedDemo } from './fixtures'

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
  await expect(page.getByTestId('disponible')).toHaveText(/\$\s?160\.000/)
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

test('eliminar un ingreso ya repartido deja Por asignar en rojo, sin errores', async ({ page }) => {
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
  await expect(porAsignar).toHaveText(/-\s?\$?\s?350\.000|\$\s?-?350\.000/)
  await expect(porAsignar).toHaveClass(/text-danger/)
  expect(errors).toEqual([])
})
