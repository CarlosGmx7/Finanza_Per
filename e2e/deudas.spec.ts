import { expect, test } from '@playwright/test'
import { seedDemo } from './fixtures'

async function addDebt(page: import('@playwright/test').Page, name: string, balance: string, installment: string) {
  await page.getByRole('button', { name: 'Agregar deuda' }).click()
  const form = page.getByRole('dialog', { name: 'Agregar deuda' })
  await form.getByLabel('Nombre').fill(name)
  await form.getByLabel('Saldo actual').fill(balance)
  await form.getByLabel('Tasa de interés (%)').fill('24')
  await form.getByLabel('Tipo de tasa').selectOption({ label: 'Efectiva anual' })
  await form.getByLabel('Cuota mensual').fill(installment)
  await form.getByLabel('Día de pago').fill('5')
  await form.getByRole('button', { name: 'Guardar' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
}

test('crear préstamo, simular abono, ajustar saldo y aviso de cuota insuficiente', async ({ page }) => {
  await seedDemo(page)
  await page.goto('/deudas')
  await addDebt(page, 'Préstamo', '10000000', '450000')
  const card = page.getByTestId('debt-Préstamo')
  await expect(card).toContainText('10.000.000')
  await expect(card).toContainText(/Faltan \d+ cuotas/)

  await card.click()
  await page.getByLabel('¿Cuánto abonarías?').fill('1000000')
  await expect(page.getByTestId('sim-plazo')).toContainText(/meses? menos/)
  await expect(page.getByTestId('sim-cuota')).toContainText('Tu cuota baja a')
  await expect(page.getByText('Es una estimación; tu banco puede calcular distinto.')).toBeVisible()

  await page.getByRole('button', { name: 'Ajustar saldo' }).click()
  const adjust = page.getByRole('dialog', { name: 'Ajustar saldo' })
  await adjust.getByLabel('Nuevo saldo').fill('9000000')
  await adjust.getByRole('button', { name: 'Guardar' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.getByRole('link', { name: 'Volver a deudas' }).click()
  await expect(page.getByTestId('debt-Préstamo')).toContainText('9.000.000')

  await addDebt(page, 'Tarjeta', '10000000', '100000')
  await expect(page.getByTestId('debt-Tarjeta')).toContainText('Esta cuota no alcanza a cubrir los intereses')

  // la deuda con pago fijo ligado no se puede borrar
  await page.getByTestId('debt-Tarjeta').click()
  await page.getByRole('button', { name: 'Eliminar' }).click()
  await page.getByRole('button', { name: 'Sí, eliminar' }).click()
  await expect(page.getByText('Esta deuda tiene pagos o movimientos; desactiva su pago fijo en lugar de borrarla.')).toBeVisible()
})

test('registrar abono en modo cuota baja la cuota y el saldo', async ({ page }) => {
  await seedDemo(page)
  await page.goto('/deudas')
  await addDebt(page, 'Préstamo', '10000000', '450000')
  await page.getByTestId('debt-Préstamo').click()
  await page.getByRole('button', { name: 'Registrar abono' }).first().click()
  const pay = page.getByRole('dialog', { name: 'Registrar abono' })
  await pay.getByLabel('Monto del abono').fill('1000000')
  await pay.getByRole('button', { name: 'Cuota' }).click()
  await expect(pay.getByText('Este abono sale de tu Por asignar.')).toBeVisible()
  await pay.getByRole('button', { name: 'Confirmar abono' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByTestId('debt-balance')).toContainText('9.000.000')
  await expect(page.getByText(/^Cuota: /)).not.toContainText('450.000')
})

test('editar la cuota de una deuda actualiza su pago fijo ligado', async ({ page }) => {
  await seedDemo(page)
  await page.goto('/deudas')
  await addDebt(page, 'Préstamo', '10000000', '450000')
  await page.getByTestId('debt-Préstamo').click()
  await page.getByRole('button', { name: 'Editar' }).click()
  const form = page.getByRole('dialog', { name: 'Editar deuda' })
  await form.getByLabel('Cuota mensual').fill('500000')
  await form.getByRole('button', { name: 'Guardar' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.goto('/ajustes/pagos-fijos')
  await expect(page.getByTestId('fixedpay-Préstamo')).toContainText('500.000')
})
