import { expect, test } from '@playwright/test'

test('la bienvenida lleva a Inicio con el saldo inicial', async ({ page }) => {
  await page.goto('/onboarding')
  await page.evaluate(() => localStorage.clear())
  await page.goto('/')

  await expect(page).toHaveURL(/\/onboarding\/$/)
  await page.getByLabel('¿Cómo te llamas?').fill('Carlos')
  await expect(page.getByLabel('Moneda')).toHaveValue('COP')
  await expect(page.getByLabel('Día en que empieza tu mes')).toHaveValue('1')
  await page.getByRole('button', { name: 'Continuar' }).click()

  await expect(page.getByRole('heading', { name: '¿Cuánta plata tienes hoy?' })).toBeVisible()
  for (const k of ['2', '5', '0', '00', '0']) await page.getByRole('button', { name: k, exact: true }).click()
  await expect(page.getByTestId('saldo')).toContainText('250.000')
  await page.getByRole('button', { name: 'Continuar' }).click()

  await expect(page.getByText('Las puedes cambiar en Ajustes', { exact: false })).toBeVisible()
  await page.getByRole('button', { name: 'Entrar a mi plata' }).click()

  await expect(page).toHaveURL(/\/inicio\/$/)
  await expect(page.getByText('Hola, Carlos')).toBeVisible()
  await expect(page.getByText('Disponible para gastar')).toBeVisible()
  await expect(page.getByText(/\$\s?250\.000/)).toBeVisible()
})
