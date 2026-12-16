import { expect, test } from '@playwright/test'
import { demoData, seedDemo } from './fixtures'
import { getPeriod, localToday, shiftPeriod } from '../src/domain/period'

const num = (s: string | null) => Number((s ?? '').replace(/[^\d-]/g, ''))

test('crear Spotify, apartarlo, pagarlo con 18.900 baja Por asignar 2.000 extra', async ({ page }) => {
  await seedDemo(page, { fixedPayments: [] })
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/ajustes/pagos-fijos')
  await page.getByRole('button', { name: 'Nuevo pago fijo' }).click()
  const form = page.getByRole('dialog', { name: 'Nuevo pago fijo' })
  await form.getByLabel('Nombre').fill('Spotify')
  await form.getByLabel('Monto').fill('16900')
  // día de inicio del periodo: la fecha de vencimiento ya pasó (o es hoy) y aparece "Por pagar"
  await form.getByLabel('Día del mes').fill(String(Number(getPeriod(localToday(), 1).start.slice(8))))
  await form.getByRole('button', { name: 'Ocio' }).click()
  await form.getByRole('button', { name: 'Guardar' }).click()
  await expect(page.getByTestId('fixedpay-Spotify')).toContainText('16.900')

  await page.goto('/inicio')
  await page.getByRole('button', { name: 'Repartir ingreso' }).click()
  const dist = page.getByRole('dialog', { name: 'Repartir' })
  await expect(dist.getByLabel('Apartar para Spotify')).toHaveValue('16900')
  const porAsignar = async () => num(await page.getByTestId('por-asignar').textContent())
  const beforeDistribute = await porAsignar()
  await dist.getByRole('button', { name: 'Confirmar' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByTestId('fixed-Spotify')).toContainText('Por pagar')
  // El monto se actualiza después de cerrar el panel: se espera a que refleje lo apartado antes de leerlo.
  await expect.poll(porAsignar).not.toBe(beforeDistribute)
  const before = await porAsignar()

  await page.getByTestId('fixed-Spotify').click()
  const pay = page.getByRole('dialog', { name: 'Pagar Spotify' })
  await expect(pay.getByLabel('Monto')).toHaveValue('16900')
  await pay.getByLabel('Monto').fill('18900')
  await pay.getByRole('button', { name: 'Confirmar pago' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByTestId('fixed-Spotify')).toHaveCount(0)
  await expect.poll(porAsignar).toBe(before - 2000)
})

test('desactivar pide confirmación y se puede reactivar', async ({ page }) => {
  await seedDemo(page)
  await page.goto('/ajustes/pagos-fijos')
  await page.getByTestId('fixedpay-Spotify').getByRole('button').click()
  const form = page.getByRole('dialog', { name: 'Editar pago fijo' })
  await form.getByRole('button', { name: 'Desactivar' }).click()
  await expect(form.getByText('¿Desactivar este pago fijo?')).toBeVisible()
  await form.getByRole('button', { name: 'Cancelar' }).click()
  await form.getByRole('button', { name: 'Desactivar' }).click()
  await form.getByRole('button', { name: 'Sí, desactivar' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByTestId('fixedpay-Spotify')).toHaveCount(0)
  await page.getByRole('button', { name: /Inactivos/ }).click()
  await page.getByRole('button', { name: 'Reactivar' }).click()
  await expect(page.getByTestId('fixedpay-Spotify')).toContainText('20.000')
})

test('tocar un fijo aún no vencido permite pagarlo antes de tiempo', async ({ page }) => {
  await seedDemo(page, { fixedPayments: [{ ...demoData().fixedPayments[0], dayOfMonth: 28 }] })
  await page.goto('/inicio')
  await page.getByTestId('fixed-Spotify').click()
  await page.getByRole('dialog', { name: 'Pagar Spotify' }).getByRole('button', { name: 'Confirmar pago' }).click()
  await expect(page.getByTestId('fixed-Spotify')).toHaveCount(0)
})

test('pago de un fijo ligado a deuda guarda interés y capital', async ({ page }) => {
  const start = getPeriod(localToday(), 1).start
  await seedDemo(page, {
    debts: [{ id: 'debt-1', name: 'Préstamo', lender: null, monthlyRate: 0.02, installment: 450000, paymentDay: 28, startDate: start, startingBalance: 1000000 }],
    fixedPayments: [{ id: 'fx-cuota', name: 'Cuota Préstamo', amount: 100000, dayOfMonth: 28, categoryId: 'cat-Otros', debtId: 'debt-1', active: true }],
  })
  await page.goto('/inicio')
  await page.getByTestId('fixed-Cuota Préstamo').click()
  await page.getByRole('dialog', { name: 'Pagar Cuota Préstamo' }).getByRole('button', { name: 'Confirmar pago' }).click()
  await expect(page.getByTestId('fixed-Cuota Préstamo')).toHaveCount(0)
  const tx = await page.evaluate(() => (JSON.parse(localStorage.getItem('finanza-demo')!).transactions as { kind: string; interest?: number; principal?: number; periodStart?: string }[]).find((t) => t.kind === 'pago_fijo'))
  expect(tx).toMatchObject({ interest: 20000, principal: 80000, periodStart: start })
})

test('en un mes pasado solo aparecen los fijos apartados ahí y el pago dice de qué mes es', async ({ page }) => {
  const prev = shiftPeriod(getPeriod(localToday(), 1), 1, -1).start
  const base = demoData()
  await seedDemo(page, {
    fixedPayments: [...base.fixedPayments, { id: 'fx-gym', name: 'Gym', amount: 50000, dayOfMonth: 2, categoryId: 'cat-Otros', debtId: null, active: true }],
    allocations: [...base.allocations, { id: 'al-gym', date: prev, periodStart: prev, bucket: 'fijo', bucketId: 'fx-gym', amount: 50000 }],
  })
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/inicio')
  await expect(page.getByTestId('fixed-Spotify')).toBeVisible()
  await page.getByRole('button', { name: 'Mes anterior' }).click()
  await expect(page.getByTestId('fixed-Spotify')).toHaveCount(0)
  await page.getByTestId('fixed-Gym').click()
  const pay = page.getByRole('dialog', { name: 'Pagar Gym' })
  await expect(pay.getByTestId('pay-fixed-period')).toHaveText(await page.getByTestId('month-label').textContent().then((m) => `Pago de ${m}`))
})
