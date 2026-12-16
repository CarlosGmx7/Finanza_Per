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

test('crear una suscripción desde el botón +', async ({ page }) => {
  await seedDemo(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/inicio')
  await page.getByTestId('bottom-bar').getByRole('button', { name: 'Registrar' }).click()
  await page.getByRole('dialog', { name: 'Registrar' }).getByRole('button', { name: 'Suscripción' }).click()
  const dialog = page.getByRole('dialog', { name: 'Nueva suscripción' })
  await expect(dialog.getByRole('switch', { name: /Es una suscripción/ })).toHaveAttribute('aria-checked', 'true')
  await dialog.getByLabel('Nombre').fill('Netflix')
  await dialog.getByLabel('Monto').fill('27000')
  await dialog.getByLabel('Día del mes').fill('15')
  await dialog.getByRole('button', { name: 'Ocio' }).click()
  await dialog.getByRole('button', { name: 'Guardar' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.getByRole('button', { name: /Suscripciones/ }).click()
  await expect(page.getByTestId('fixed-Netflix')).toBeVisible()
})

test('crear un pago fijo desde el botón +', async ({ page }) => {
  await seedDemo(page)
  await page.goto('/inicio')
  await page.getByRole('button', { name: 'Registrar' }).first().click()
  await page.getByRole('dialog', { name: 'Registrar' }).getByRole('button', { name: 'Pago fijo' }).click()
  const dialog = page.getByRole('dialog', { name: 'Nuevo pago fijo' })
  await expect(dialog.getByRole('switch', { name: /Es una suscripción/ })).toHaveAttribute('aria-checked', 'false')
  await dialog.getByLabel('Nombre').fill('Arriendo')
  await dialog.getByLabel('Monto').fill('900000')
  await dialog.getByLabel('Día del mes').fill('1')
  await dialog.getByRole('button', { name: 'Hogar' }).click()
  await dialog.getByRole('button', { name: 'Guardar' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByTestId('fixed-Arriendo')).toBeVisible()
})

test('el botón + queda en el centro de la barra inferior', async ({ page }) => {
  await seedDemo(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/inicio')
  const bar = (await page.getByTestId('bottom-bar').boundingBox())!
  const plus = (await page.getByTestId('bottom-bar').getByRole('button', { name: 'Registrar' }).boundingBox())!
  expect(Math.abs(plus.x + plus.width / 2 - (bar.x + bar.width / 2))).toBeLessThan(2)
})

test('cerrar Pago fijo o Suscripción vuelve al menú del botón +', async ({ page }) => {
  await seedDemo(page)
  await page.goto('/inicio')
  await page.getByRole('button', { name: 'Registrar' }).first().click()
  const menu = page.getByRole('dialog', { name: 'Registrar' })
  await menu.getByRole('button', { name: 'Ingreso', exact: true }).click()
  await menu.getByRole('button', { name: 'Suscripción' }).click()
  await page.getByRole('dialog', { name: 'Nueva suscripción' }).getByRole('button', { name: 'Cerrar' }).click()
  // De vuelta en el menú, en la misma pestaña (Ingreso)
  await expect(menu).toBeVisible()
  await expect(menu.getByRole('button', { name: 'Ingreso', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await menu.getByRole('button', { name: 'Pago fijo' }).click()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog', { name: 'Registrar' })).toBeVisible()
})
