import { expect, test } from '@playwright/test'
import { DEMO_ANT_TYPES, demoData, seedDemo } from './fixtures'
import { getPeriod, localToday, shiftPeriod } from '../src/domain/period'

const cur = () => getPeriod(localToday(), 1).start
const prev = () => shiftPeriod(getPeriod(localToday(), 1), 1, -1).start

const ant = (id: string, date: string, amount: number, antTypeId: string, categoryId = 'cat-Comida') => ({
  id,
  kind: 'gasto' as const,
  date,
  amount,
  categoryId,
  antTypeId,
  note: null,
})

test('sin tipos: estado vacío y crear sugeridos con doble toque deja exactamente 5', async ({ page }) => {
  await seedDemo(page)
  await page.goto('/hormiga')
  await expect(page.getByRole('heading', { name: 'Hormiga', exact: true })).toBeVisible()
  const seed = page.getByRole('button', { name: 'Crear tipos sugeridos' })
  await seed.evaluate((el: HTMLButtonElement) => { el.click(); el.click() })
  await expect(page.getByRole('button', { name: 'Crear tipos sugeridos' })).toHaveCount(0)
  const types = await page.evaluate(() => JSON.parse(window.localStorage.getItem('finanza-demo')!).antTypes)
  expect(types).toHaveLength(5)
})

test('agregar gasto hormiga abre el registro con el interruptor encendido', async ({ page }) => {
  await seedDemo(page, { antTypes: DEMO_ANT_TYPES })
  await page.goto('/hormiga')
  await page.getByRole('button', { name: 'Agregar gasto hormiga' }).click()
  const dialog = page.getByRole('dialog', { name: 'Registrar' })
  await expect(dialog.getByRole('switch', { name: 'Gasto hormiga' })).toHaveAttribute('aria-checked', 'true')
})

test('resumen del mes: barras por tipo, total, cantidad, cambio y <1%', async ({ page }) => {
  const base = demoData()
  await seedDemo(page, {
    antTypes: DEMO_ANT_TYPES,
    transactions: [
      ...base.transactions,
      ant('a1', cur(), 10000, 'ant-snacks'),
      ant('a2', cur(), 30000, 'ant-cafe'),
      ant('a3', cur(), 20000, 'ant-cafe'),
      ant('a4', cur(), 100, 'ant-snacks'),
      ant('p1', prev(), 30000, 'ant-cafe'),
    ],
  })
  await page.goto('/hormiga')
  await expect(page.getByTestId('ant-total')).toContainText('60.100')
  await expect(page.getByTestId('ant-count')).toContainText('4 gastos')
  await expect(page.getByTestId('ant-change')).toContainText('100%')
  const bars = page.getByTestId('ant-bar')
  await expect(bars).toHaveCount(2)
  await expect(bars.first()).toContainText('Café')
  await expect(bars.first()).toContainText('83%')
  await expect(bars.nth(1)).toContainText('Snacks')
  await expect(bars.nth(1)).toContainText('17%')
  await expect(page.getByTestId('ant-item')).toHaveCount(4)

  // mes anterior: 1 gasto, sin mes previo
  await page.getByRole('button', { name: 'Mes anterior' }).click()
  await expect(page.getByTestId('ant-count')).toContainText('1 gasto')
  await expect(page.getByTestId('ant-change')).toContainText('Sin datos del mes anterior')
  await expect(page.locator('body')).not.toContainText(/NaN|Infinity/)
})

test('un tipo con menos de 0,5% muestra <1%', async ({ page }) => {
  const base = demoData()
  await seedDemo(page, {
    antTypes: DEMO_ANT_TYPES,
    transactions: [...base.transactions, ant('a1', cur(), 100000, 'ant-cafe'), ant('a2', cur(), 100, 'ant-snacks')],
  })
  await page.goto('/hormiga')
  await expect(page.getByTestId('ant-bar').nth(1)).toContainText('<1%')
})

test('mes sin gastos hormiga: estado vacío sin NaN', async ({ page }) => {
  await seedDemo(page, { antTypes: DEMO_ANT_TYPES })
  await page.goto('/hormiga')
  await expect(page.getByText('No hay gastos hormiga en este mes.')).toBeVisible()
  await expect(page.locator('body')).not.toContainText(/NaN|Infinity/)
})

test('un gasto de tipo archivado sigue en las barras', async ({ page }) => {
  const base = demoData()
  await seedDemo(page, {
    antTypes: [...DEMO_ANT_TYPES, { id: 'ant-old', name: 'Antiguo', icon: 'Coffee', color: '#F59E0B', sortOrder: 2, archived: true }],
    transactions: [...base.transactions, ant('a1', cur(), 5000, 'ant-old')],
  })
  await page.goto('/hormiga')
  await expect(page.getByTestId('ant-bar').first()).toContainText('Antiguo')
  await expect(page.getByTestId('ant-item').first()).toContainText('Antiguo')
})

for (const width of [360, 390, 430]) {
  test(`menú inferior: 5 enlaces + botón central redondo y sin desborde a ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 })
    await seedDemo(page, { antTypes: DEMO_ANT_TYPES })
    await page.goto('/hormiga')
    const bar = page.getByTestId('bottom-bar')
    await expect(bar.getByRole('link')).toHaveCount(5)
    const add = bar.getByRole('button', { name: 'Registrar' })
    await expect(add).toBeVisible()
    const box = await add.boundingBox()
    expect(box!.width).toBe(box!.height)
    await expect(bar.getByRole('link').nth(2)).toHaveText('Hormiga')
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)
    expect(overflow).toBe(false)
    const widths = await bar.getByRole('link').evaluateAll((els) => els.map((e) => [e.textContent, e.scrollWidth, e.clientWidth]))
    const clipped = await bar.getByRole('link').evaluateAll((els) => els.filter((e) => e.scrollWidth > e.clientWidth).length)
    expect(clipped, JSON.stringify(widths)).toBe(0)
    if (width === 360) await page.screenshot({ path: 'test-results/hormiga-360.png' })
  })
}

test('registrar un gasto hormiga desde la pestaña actualiza total, cantidad y barras', async ({ page }) => {
  const base = demoData()
  await seedDemo(page, { antTypes: DEMO_ANT_TYPES, transactions: [...base.transactions, ant('a1', cur(), 10000, 'ant-cafe')] })
  await page.goto('/hormiga')
  await expect(page.getByTestId('ant-bar').first()).toContainText('Café')
  await page.getByRole('button', { name: 'Agregar gasto hormiga' }).click()
  const dialog = page.getByRole('dialog', { name: 'Registrar' })
  for (const k of ['2', '00', '0', '0', '0']) await dialog.getByRole('button', { name: k, exact: true }).click()
  await dialog.getByRole('button', { name: 'Comida' }).click()
  await dialog.getByRole('radio', { name: 'Snacks' }).click()
  await dialog.getByRole('button', { name: 'Guardar' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByTestId('ant-total')).toContainText('210.000')
  await expect(page.getByTestId('ant-count')).toContainText('2 gastos')
  await expect(page.getByTestId('ant-bar').first()).toContainText('Snacks')
  await expect(page.getByTestId('ant-bar').nth(1)).toContainText('Café')
})

test('sin tipos: ofrece administrar tipos propios', async ({ page }) => {
  await seedDemo(page)
  await page.goto('/hormiga')
  await expect(page.getByRole('link', { name: 'Administrar tipos' }).first()).toHaveAttribute('href', '/ajustes/hormiga/')
})

test('todos los tipos archivados: el registro solo ofrece administrar', async ({ page }) => {
  await seedDemo(page, { antTypes: DEMO_ANT_TYPES.map((a) => ({ ...a, archived: true })) })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/hormiga')
  await page.getByRole('button', { name: 'Agregar gasto hormiga' }).click()
  const dialog = page.getByRole('dialog', { name: 'Registrar' })
  await expect(dialog.getByText('Todos tus tipos están archivados')).toBeVisible()
  await expect(dialog.getByRole('button', { name: 'Crear tipos sugeridos' })).toHaveCount(0)
  await expect(dialog.getByRole('link', { name: 'Administrar tipos' })).toBeVisible()
})
