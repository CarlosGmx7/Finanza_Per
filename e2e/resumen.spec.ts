import { expect, test } from '@playwright/test'
import { demoData, seedDemo } from './fixtures'
import { getPeriod, localToday, shiftPeriod } from '../src/domain/period'

test('resumen: 6 grupos, meses vacíos sin etiqueta y desglose por mes', async ({ page }) => {
  const base = demoData()
  const prev = shiftPeriod(getPeriod(localToday(), 1), 1, -1).start
  await seedDemo(page, {
    transactions: [
      ...base.transactions,
      { id: 'tx-prev-i', kind: 'ingreso', date: prev, amount: 800000, incomeTypeId: 'inc-0', note: null },
      { id: 'tx-prev-g', kind: 'gasto', date: prev, amount: 120000, categoryId: 'cat-Transporte', note: null },
    ],
  })
  await page.goto('/resumen')
  await expect(page.getByRole('heading', { name: 'Resumen' })).toBeVisible()
  const groups = page.getByTestId('month-group')
  await expect(groups).toHaveCount(6)
  for (let i = 0; i < 4; i++) await expect(groups.nth(i).getByTestId('bar-label')).toHaveCount(0)
  await expect(groups.nth(5).getByTestId('bar-label')).toHaveCount(2)

  const top = page.getByTestId('top-category')
  await expect(top.first()).toContainText('Ocio')
  await expect(top.first()).toContainText('56%') // 95.000 de 170.000
  await expect(top).toHaveCount(3)

  await groups.nth(4).click()
  await expect(top).toHaveCount(1)
  await expect(top.first()).toContainText('Transporte')
  await expect(top.first()).toContainText('100%')

  await groups.nth(3).click()
  await expect(page.getByText('No hubo gastos en este mes.')).toBeVisible()
})

test('resumen: etiquetas de entró y salió casi iguales no se solapan; <1%', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 700 })
  const base = demoData()
  await seedDemo(page, {
    transactions: [
      { id: 'i', kind: 'ingreso', date: base.transactions[0].date, amount: 1000000, incomeTypeId: 'inc-0', note: null },
      { id: 'g1', kind: 'gasto', date: base.transactions[0].date, amount: 990000, categoryId: 'cat-Comida', note: null },
      { id: 'g2', kind: 'gasto', date: base.transactions[0].date, amount: 1000, categoryId: 'cat-Ocio', note: null },
    ],
  })
  await page.goto('/resumen')
  const labels = page.getByTestId('month-group').nth(5).getByTestId('bar-label')
  await expect(labels).toHaveCount(2)
  const [a, b] = await Promise.all([labels.nth(0).boundingBox(), labels.nth(1).boundingBox()])
  const overlap = a!.x < b!.x + b!.width && b!.x < a!.x + a!.width && a!.y < b!.y + b!.height && b!.y < a!.y + a!.height
  expect(overlap).toBe(false)
  await expect(page.getByTestId('top-category').nth(1)).toContainText('<1%')
  await page.screenshot({ path: process.env.SHOT ?? 'test-results/resumen-near-equal.png' })
})
