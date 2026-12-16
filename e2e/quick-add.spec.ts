import { expect, test } from '@playwright/test'
import { seedDemo } from './fixtures'

test('registrar un gasto: monto, categoría, Guardar', async ({ page }) => {
  await seedDemo(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/inicio')
  await expect(page.getByTestId('por-asignar')).toHaveText(/\$\s?650\.000/)

  await page.getByTestId('bottom-bar').getByRole('button', { name: 'Registrar' }).click()
  const dialog = page.getByRole('dialog', { name: 'Registrar' })
  await expect(dialog).toBeVisible()
  const save = dialog.getByRole('button', { name: 'Guardar' })
  await expect(save).toBeDisabled()

  for (const k of ['1', '8', '00', '0']) await dialog.getByRole('button', { name: k, exact: true }).click()
  await expect(dialog.getByTestId('quick-amount')).toHaveText(/\$\s?18\.000/)
  await expect(save).toBeDisabled()

  // tras el monto: elegir categoría (1 toque) + Guardar (1 toque)
  await dialog.getByRole('button', { name: 'Comida' }).click()
  await expect(save).toBeEnabled()
  await save.click()

  await expect(page.getByRole('dialog')).toHaveCount(0)
  // Comida: 50.000 + 18.000 gastado de 200.000 asignado
  await expect(page.getByTestId('cat-Comida')).toContainText('$ 68.000')
  await expect(page.getByTestId('por-asignar')).toHaveText(/\$\s?632\.000/)
})

test('registrar un ingreso ocasional abre Repartir', async ({ page }) => {
  await seedDemo(page)
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/inicio')
  await page.getByTestId('side-menu').getByRole('button', { name: 'Registrar' }).click()
  const dialog = page.getByRole('dialog', { name: 'Registrar' })
  await dialog.getByRole('button', { name: 'Ingreso', exact: true }).click()
  for (const k of ['2', '00', '00', '0']) await dialog.getByRole('button', { name: k, exact: true }).click()
  await expect(dialog.getByTestId('quick-amount')).toHaveText(/\$\s?200\.000/)
  await dialog.getByRole('button', { name: 'Ingreso ocasional' }).click()
  await dialog.getByRole('button', { name: 'Guardar' }).click()

  await expect(page.getByRole('dialog', { name: 'Repartir' })).toBeVisible()
  await expect(page.getByRole('dialog', { name: 'Registrar' })).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByTestId('por-asignar')).toHaveText(/\$\s?850\.000/)
})

test('el panel se cierra con Escape y con el fondo', async ({ page }) => {
  await seedDemo(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/inicio')
  await page.getByTestId('bottom-bar').getByRole('button', { name: 'Registrar' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.getByTestId('bottom-bar').getByRole('button', { name: 'Registrar' }).click()
  await page.getByTestId('sheet-backdrop').click({ position: { x: 5, y: 5 } })
  await expect(page.getByRole('dialog')).toHaveCount(0)
})
