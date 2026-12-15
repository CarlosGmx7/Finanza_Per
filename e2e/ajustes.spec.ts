import { expect, test } from '@playwright/test'
import { getPeriod, localToday } from '../src/domain/period'
import { demoData, seedDemo } from './fixtures'

const base = demoData()
const start = base.allocations[0].periodStart

test('crear categoría Mascotas con ícono buscado y color; aparece en Inicio y en el registro rápido', async ({ page }) => {
  await seedDemo(page)
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/ajustes/categorias')
  await page.getByRole('button', { name: 'Nueva categoría' }).click()
  const dialog = page.getByRole('dialog', { name: 'Nueva categoría' })
  await dialog.getByLabel('Nombre').fill('Mascotas')
  await dialog.getByRole('searchbox', { name: 'Buscar ícono' }).fill('perro')
  await dialog.getByRole('button', { name: 'Dog', exact: true }).click()
  await dialog.getByRole('button', { name: 'Rojo', exact: true }).click()
  await dialog.getByRole('button', { name: 'Guardar' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByTestId('category-Mascotas')).toBeVisible()
  const saved = await page.evaluate(() => JSON.parse(window.localStorage.getItem('finanza-demo')!))
  expect(saved.categories.find((c: { name: string }) => c.name === 'Mascotas')).toMatchObject({ icon: 'Dog', color: '#DC2626', archived: false })

  await page.goto('/inicio')
  await expect(page.getByTestId('cat-Mascotas')).toBeVisible()
  await page.getByTestId('side-menu').getByRole('button', { name: 'Registrar' }).click()
  await expect(page.getByRole('dialog', { name: 'Registrar' }).getByRole('button', { name: 'Mascotas' })).toBeVisible()
})

test('reordenar con flechas y eliminar archiva si tiene movimientos', async ({ page }) => {
  await seedDemo(page)
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/ajustes/categorias')
  await page.getByRole('button', { name: 'Subir Mercado' }).click()
  await expect(page.getByTestId('category-Mercado')).toBeVisible()
  const names = () => page.locator('[data-testid^="category-"]').evaluateAll((els) => els.map((e) => e.getAttribute('data-testid')))
  await expect.poll(names).toEqual(expect.arrayContaining(['category-Mercado']))
  expect((await names()).slice(0, 2)).toEqual(['category-Mercado', 'category-Comida'])

  await page.getByTestId('category-Comida').getByRole('button', { name: 'Editar Comida' }).click()
  const dialog = page.getByRole('dialog', { name: 'Editar categoría' })
  await dialog.getByRole('button', { name: 'Eliminar' }).click()
  await dialog.getByRole('button', { name: 'Sí, eliminar' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  const saved = await page.evaluate(() => JSON.parse(window.localStorage.getItem('finanza-demo')!))
  expect(saved.categories.find((c: { name: string }) => c.name === 'Comida').archived).toBe(true)
  await expect(page.getByTestId('category-Comida')).toHaveCount(0)
})

test('color por modo: claro y oscuro se guardan por separado', async ({ page }) => {
  await seedDemo(page)
  await page.goto('/ajustes')
  const accent = () => page.evaluate(() => document.documentElement.style.getPropertyValue('--accent'))
  await page.getByRole('button', { name: 'Claro', exact: true }).click()
  await page.getByRole('group', { name: 'Color en modo claro' }).getByRole('button', { name: 'Violeta' }).click()
  await expect.poll(accent).toBe('#7C3AED')
  await page.getByRole('button', { name: 'Oscuro', exact: true }).click()
  await expect.poll(accent).toBe('#4DA8FF')
  await expect.poll(() => page.evaluate(() => document.documentElement.style.getPropertyValue('--on-accent'))).toBe('#04101F')
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
})

test('según el sistema: el acento sigue al cambio de modo', async ({ page }) => {
  await seedDemo(page)
  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto('/ajustes')
  await page.getByRole('button', { name: 'Sistema', exact: true }).click()
  const accent = () => page.evaluate(() => document.documentElement.style.getPropertyValue('--accent'))
  await expect.poll(accent).toBe('#10B981')
  await page.emulateMedia({ colorScheme: 'dark' })
  await expect.poll(accent).toBe('#4DA8FF')
})

test('modo de deudas Sugerir hace que el reparto de un ingreso extra sugiera un abono', async ({ page }) => {
  await seedDemo(page, {
    debts: [{ id: 'debt-1', name: 'Préstamo', lender: null, monthlyRate: 0.02, installment: 450000, paymentDay: 28, startDate: start, startingBalance: 10000000 }],
    fixedPayments: [
      ...base.fixedPayments,
      { id: 'fx-prestamo', name: 'Cuota Préstamo', amount: 450000, dayOfMonth: 28, categoryId: 'cat-Otros', debtId: 'debt-1', active: true },
    ],
  })
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/ajustes')
  await page.getByRole('radio', { name: 'Sugerir abonos' }).click()
  await expect(page.getByRole('radio', { name: 'Sugerir abonos' })).toBeChecked()
  await page.getByLabel('Porcentaje sugerido').selectOption('50')
  await expect.poll(() => page.evaluate(() => JSON.parse(window.localStorage.getItem('finanza-demo')!).profile)).toMatchObject({ debtMode: 'sugerir', debtSuggestPct: 0.5 })

  await page.getByTestId('side-menu').getByRole('link', { name: 'Inicio' }).click()
  await page.getByTestId('side-menu').getByRole('button', { name: 'Registrar' }).click()
  const quick = page.getByRole('dialog', { name: 'Registrar' })
  await quick.getByRole('button', { name: 'Ingreso', exact: true }).click()
  for (const k of ['1', '00', '00', '00']) await quick.getByRole('button', { name: k, exact: true }).click()
  await quick.getByRole('button', { name: 'Ingreso ocasional' }).click()
  await quick.getByRole('button', { name: 'Guardar' }).click()
  const dist = page.getByRole('dialog', { name: 'Repartir' })
  await expect(dist.getByLabel('Abono a Préstamo')).toHaveValue('500000')
})

test('colchón: pasar a Por asignar', async ({ page }) => {
  await seedDemo(page, {
    allocations: [...base.allocations, { id: 'al-c', date: start, periodStart: start, bucket: 'colchon', bucketId: null, amount: 100000 }],
  })
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/ajustes')
  await expect(page.getByTestId('cushion-balance')).toHaveText(/\$\s?100\.000/)
  await page.goto('/inicio')
  await expect(page.getByTestId('por-asignar')).toHaveText(/\$\s?550\.000/)
  await page.goto('/ajustes')
  await page.getByRole('button', { name: 'Pasar a Por asignar' }).click()
  await expect(page.getByTestId('cushion-balance')).toHaveText(/\$\s?0$/)
  await expect(page.getByRole('button', { name: 'Pasar a Por asignar' })).toBeDisabled()
  await page.goto('/inicio')
  await expect(page.getByTestId('por-asignar')).toHaveText(/\$\s?650\.000/)
})

test('tipos de ingreso y ajustes regionales', async ({ page }) => {
  await seedDemo(page)
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/ajustes')
  await page.getByRole('button', { name: 'Nuevo tipo de ingreso' }).click()
  const dialog = page.getByRole('dialog', { name: 'Nuevo tipo de ingreso' })
  await dialog.getByLabel('Nombre').fill('Freelance')
  await dialog.getByLabel('¿Es ingreso extra?').check()
  await dialog.getByRole('button', { name: 'Guardar' }).click()
  await expect(page.getByTestId('income-type-Freelance')).toContainText('Extra')

  await expect(page.getByText('Cambiar la moneda no convierte tus montos')).toBeVisible()
  await page.getByLabel('Día de inicio de mes').selectOption('15')
  await expect.poll(() => page.evaluate(() => JSON.parse(window.localStorage.getItem('finanza-demo')!).profile.monthStartDay)).toBe(15)
})

test('cambiar el día de inicio de mes conserva lo repartido del mes actual', async ({ page }) => {
  await seedDemo(page, {
    allocations: [...base.allocations, { id: 'al-fx', date: start, periodStart: start, bucket: 'fijo', bucketId: 'fx-spotify', amount: 20000 }],
  })
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/ajustes')
  await page.getByLabel('Día de inicio de mes').selectOption('15')
  await expect.poll(() => page.evaluate(() => JSON.parse(window.localStorage.getItem('finanza-demo')!).profile.monthStartDay)).toBe(15)
  const saved = await page.evaluate(() => JSON.parse(window.localStorage.getItem('finanza-demo')!))
  const current = getPeriod(localToday(), 15).start
  expect(saved.allocations.map((a: { periodStart: string }) => a.periodStart)).toEqual(saved.allocations.map(() => current))
  await page.goto('/inicio')
  await expect(page.getByTestId('cat-Comida')).toContainText('$ 200.000')
  await expect(page.getByTestId('cat-Ocio')).toContainText('$ 100.000')
  // la reserva de Spotify sigue en el mes actual: Repartir no pide apartarla otra vez
  await page.getByRole('button', { name: 'Repartir ingreso' }).click()
  const dialog = page.getByRole('dialog', { name: 'Repartir' })
  await expect(dialog.getByLabel('Asignar a Comida')).toBeVisible()
  await expect(dialog.getByLabel('Apartar para Spotify')).toHaveCount(0)
})

test('exportar descarga un JSON con categories', async ({ page }) => {
  await seedDemo(page)
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/ajustes')
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Exportar mis datos' }).click()])
  expect(download.suggestedFilename()).toMatch(/^finanza-datos-\d{4}-\d{2}-\d{2}\.json$/)
  const path = await download.path()
  const json = JSON.parse(await (await import('node:fs/promises')).readFile(path, 'utf8'))
  expect(Array.isArray(json.categories)).toBe(true)
  expect(json.categories.length).toBeGreaterThan(0)
})

test('borrar mis datos pide escribir BORRAR y avisa que el correo sigue autorizado', async ({ page }) => {
  await seedDemo(page)
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/ajustes')
  await page.getByRole('button', { name: 'Borrar mis datos' }).click()
  const dialog = page.getByRole('dialog', { name: 'Borrar mis datos' })
  await expect(dialog.getByText(/Tu correo sigue autorizado/)).toBeVisible()
  const confirm = dialog.getByRole('button', { name: 'Borrar todo' })
  await expect(confirm).toBeDisabled()
  await dialog.getByLabel('Escribe BORRAR para confirmar').fill('borrar')
  await expect(confirm).toBeDisabled()
  await dialog.getByLabel('Escribe BORRAR para confirmar').fill('BORRAR')
  await confirm.click()
  await expect(page).toHaveURL(/onboarding/)
  expect(await page.evaluate(() => JSON.parse(window.localStorage.getItem('finanza-demo') ?? 'null')?.categories?.length ?? 0)).toBe(0)
})
