import { expect, test } from '@playwright/test'

test('la portada carga con el título Finanza', async ({ page }) => {
  await page.goto('/')
  await expect(page).toHaveTitle('Finanza')
})

import { contrastRatio } from '../src/ui/icons/palette'
import { seedDemo } from './fixtures'

for (const path of ['/movimientos', '/hormiga', '/deudas', '/resumen', '/ajustes', '/ajustes/categorias', '/ajustes/hormiga', '/ajustes/pagos-fijos']) {
  test(`franja en ${path}`, async ({ page }) => {
    await seedDemo(page)
    await page.goto(path)
    await expect(page.getByTestId('page-band')).toBeVisible()
    await expect(page.getByTestId('page-band').getByRole('heading', { level: 1 })).toBeVisible()
  })
}

test('franja en el detalle de una deuda, con la vuelta en la franja', async ({ page }) => {
  await seedDemo(page, { debts: [{ id: 'd1', name: 'Préstamo', lender: 'Banco', monthlyRate: 0.02, installment: 450000, paymentDay: 5, startDate: '2026-01-01', startingBalance: 10000000 }] })
  await page.goto('/deudas')
  await page.getByTestId('debt-Préstamo').click()
  await expect(page.getByTestId('debt-balance')).toBeVisible()
  const band = page.getByTestId('page-band')
  await expect(band.getByRole('heading', { level: 1 })).toBeVisible()
  const back = band.getByRole('link')
  await expect(back).toHaveCount(1)
  expect((await back.boundingBox())!.height).toBeGreaterThanOrEqual(44)
})

test('contraste en oscuro: texto atenuado y de acento sobre tarjeta', async ({ page }) => {
  await seedDemo(page)
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto('/inicio')
  await expect(page.getByTestId('page-band')).toBeVisible()
  // Resuelve cualquier color CSS (incluido color-mix) a #rrggbb con un canvas.
  const hex = (prop: 'color' | 'background-color', varName: string) =>
    page.evaluate(([p, v]) => {
      const el = document.createElement('div')
      el.style.setProperty(p, `var(${v})`)
      document.body.appendChild(el)
      const css = getComputedStyle(el).getPropertyValue(p)
      el.remove()
      const ctx = document.createElement('canvas').getContext('2d')!
      ctx.fillStyle = '#000'
      ctx.fillStyle = css
      ctx.fillRect(0, 0, 1, 1)
      const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data
      return '#' + [r, g, b].map((n) => n.toString(16).padStart(2, '0')).join('')
    }, [prop, varName] as const)
  const card = await hex('background-color', '--card')
  expect(contrastRatio(await hex('color', '--muted'), card)).toBeGreaterThanOrEqual(4.5)
  expect(contrastRatio(await hex('color', '--accent-text'), card)).toBeGreaterThanOrEqual(4.5)
})
