import { expect, test } from '@playwright/test'
import { demoData, seedDemo } from './fixtures'

test('Inicio muestra Disponible, categorías y próximos pagos', async ({ page }) => {
  await seedDemo(page)
  await page.goto('/inicio')

  await expect(page.getByText('Hola, Carlos')).toBeVisible()
  await expect(page.getByTestId('disponible')).toHaveText(/\$\s?180\.000/)
  await expect(page.getByText('Disponible para gastar')).toBeVisible()
  await expect(page.getByTestId('por-asignar')).toHaveText(/\$\s?650\.000/)
  await expect(page.getByRole('button', { name: 'Repartir ingreso' })).toBeVisible()

  await expect(page.getByTestId('cat-Ocio').getByRole('progressbar')).toHaveAttribute('data-status', 'alerta')
  await expect(page.getByTestId('cat-Comida').getByRole('progressbar')).toHaveAttribute('data-status', 'ok')

  await expect(page.getByRole('heading', { name: 'Próximos pagos' })).toBeVisible()
  await expect(page.getByTestId('fixed-Spotify')).toContainText('Spotify')
})

test('el selector de mes cambia el periodo visto', async ({ page }) => {
  await seedDemo(page)
  await page.goto('/inicio')
  const label = page.getByTestId('month-label')
  const current = await label.textContent()
  await page.getByRole('button', { name: 'Mes anterior' }).click()
  await expect(label).not.toHaveText(current!)
  await expect(page.getByTestId('disponible')).toHaveText(/^\$\s?0$/)
  await page.getByRole('button', { name: 'Mes siguiente' }).click()
  await expect(label).toHaveText(current!)
})

test('móvil: barra inferior visible, menú lateral oculto', async ({ page }) => {
  await seedDemo(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/inicio')
  await expect(page.getByTestId('bottom-bar')).toBeVisible()
  await expect(page.getByTestId('side-menu')).toBeHidden()
  for (const n of ['Inicio', 'Movimientos', 'Deudas', 'Resumen']) await expect(page.getByTestId('bottom-bar').getByRole('link', { name: n })).toBeVisible()
  await expect(page.getByTestId('bottom-bar').getByRole('button', { name: 'Registrar' })).toBeVisible()
})

test('escritorio: menú lateral con Ajustes, sin barra inferior', async ({ page }) => {
  await seedDemo(page)
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/inicio')
  await expect(page.getByTestId('side-menu')).toBeVisible()
  await expect(page.getByTestId('bottom-bar')).toBeHidden()
  await expect(page.getByTestId('side-menu').getByRole('link', { name: 'Ajustes' })).toBeVisible()
})

test('estado vacío amable cuando no hay nada repartido', async ({ page }) => {
  await seedDemo(page, { allocations: [], transactions: [] })
  await page.goto('/inicio')
  await expect(page.getByText('Aún no hay nada repartido')).toBeVisible()
})

test('muestra "Por pagar" en un fijo vencido', async ({ page }) => {
  const base = demoData()
  await seedDemo(page, { fixedPayments: [{ ...base.fixedPayments[0], dayOfMonth: 1 }] })
  await page.goto('/inicio')
  await expect(page.getByTestId('fixed-Spotify')).toContainText('Por pagar')
})

test('oculta Repartir ingreso cuando Por asignar no es positivo', async ({ page }) => {
  const ingreso = demoData().transactions[0]
  await seedDemo(page, { transactions: [{ ...ingreso, amount: 350000 }] })
  await page.goto('/inicio')
  await expect(page.getByTestId('por-asignar')).toHaveText(/^\$\s?0$/)
  await expect(page.getByRole('button', { name: 'Repartir ingreso' })).toHaveCount(0)
})

test('si falla la carga muestra el error y Reintentar recupera', async ({ page }) => {
  await seedDemo(page)
  await page.addInitScript(() => ((window as unknown as { __failNext: string }).__failNext = 'loadAll'))
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/inicio')
  await expect(page.getByText('No pudimos cargar tus datos. Revisa tu conexión e inténtalo de nuevo.')).toBeVisible()
  await page.getByRole('button', { name: 'Reintentar' }).click()
  await expect(page.getByRole('heading', { name: 'Hola, Carlos' })).toBeVisible()
})

test('barras con color de categoría y aviso en alerta', async ({ page }) => {
  await seedDemo(page)
  await page.goto('/inicio')
  const comida = page.getByTestId('cat-Comida').getByRole('progressbar')
  const ocio = page.getByTestId('cat-Ocio').getByRole('progressbar')
  await expect(comida).toHaveAttribute('data-status', 'ok')
  const fill = (l: typeof comida) => l.locator('div').first().evaluate((e) => getComputedStyle(e).backgroundColor)
  const hex = demoData().categories.find((c) => c.name === 'Comida')!.color
  const rgb = `rgb(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ')})`
  expect(await fill(comida)).toBe(rgb)
  await expect(ocio).toHaveAttribute('data-status', 'alerta')
  expect(await fill(ocio)).toBe('rgb(217, 119, 6)') // --warn claro
})
