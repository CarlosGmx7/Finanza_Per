import { expect, test } from '@playwright/test'
import { demoData, seedDemo } from './fixtures'

test('Inicio muestra lo disponible, lo gastado, categorías y próximos pagos', async ({ page }) => {
  await seedDemo(page)
  await page.goto('/inicio')

  await expect(page.getByText('Hola, Carlos')).toBeVisible()
  await expect(page.getByTestId('gastado-mes')).toHaveText(/\$\s?170\.000/)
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
  await expect(page.getByTestId('gastado-mes')).toHaveText(/^\$\s?0$/)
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

test('oculta Repartir ingreso cuando lo disponible no es positivo', async ({ page }) => {
  const ingreso = demoData().transactions[0]
  await seedDemo(page, { transactions: [{ ...ingreso, amount: 170000 }, ...demoData().transactions.slice(1)] })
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

test('inicio: franja, anillo y pestaña activa', async ({ page }) => {
  await seedDemo(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/inicio')
  await expect(page.getByTestId('page-band')).toBeVisible()
  await expect(page.getByTestId('free-ring')).toHaveAttribute('data-pct', '51') // quedan 180.000 de 350.000 en topes
  await expect(page.getByTestId('free-ring')).toHaveAttribute('aria-label', '51% de tus topes libre')
  await expect(page.getByTestId('bottom-bar').getByRole('link', { name: 'Inicio' })).toHaveAttribute('aria-current', 'page')
})

test('anillo con disponible negativo queda en 0% y el monto en rojo', async ({ page }) => {
  const tx = demoData().transactions
  const start = tx[0].date
  await seedDemo(page, { transactions: [...tx, { id: 'tx-big', kind: 'gasto', date: start, amount: 900000, categoryId: 'cat-Comida', note: null }] })
  await page.goto('/inicio')
  await expect(page.getByTestId('free-ring')).toHaveAttribute('data-pct', '0')
  await expect(page.getByTestId('por-asignar')).toHaveClass(/text-danger/)
})

test('nombre largo y monto grande no se montan sobre el chip a 390px', async ({ page }) => {
  const base = demoData()
  const name = 'Mercado y cosas de la casa del mes, más gastos varios de la familia'
  const cats = base.categories.map((c) => (c.name === 'Comida' ? { ...c, name } : c))
  const alloc = base.allocations.map((a) => (a.bucketId === 'cat-Comida' ? { ...a, amount: 12500000 } : a))
  const tx = base.transactions.map((t) => (t.id === 'tx-ingreso' ? { ...t, amount: 30000000 } : t.id === 'tx-g1' ? { ...t, amount: 11000000 } : t))
  await seedDemo(page, { categories: cats, allocations: alloc, transactions: tx })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/inicio')
  const row = page.getByTestId(`cat-${name}`)
  const nameEl = row.locator('span.truncate')
  await expect(nameEl).toHaveText(name)
  expect(await nameEl.evaluate((e) => e.scrollWidth > e.clientWidth)).toBe(true)
  const amount = row.locator('p.num')
  const chip = row.locator('> :first-child')
  const [a, c, card] = [await amount.boundingBox(), await chip.boundingBox(), await row.locator('xpath=..').boundingBox()]
  expect(a!.x).toBeGreaterThanOrEqual(c!.x + c!.width)
  expect(a!.x + a!.width).toBeLessThanOrEqual(card!.x + card!.width)
  expect(await row.evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true)
})

test('a 390px los nombres cortos se ven completos y el saludo cabe en una línea', async ({ page }) => {
  await seedDemo(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/inicio')
  for (const n of ['Comida', 'Transporte', 'Servicios']) {
    const el = page.getByTestId(`cat-${n}`).locator('span.truncate')
    await expect(el).toHaveText(n)
    expect(await el.evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true)
  }
  const h1 = page.getByRole('heading', { level: 1 })
  expect((await h1.boundingBox())!.height).toBeLessThan(40)
  expect(await h1.evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true)
})
