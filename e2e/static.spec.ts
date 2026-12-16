import { existsSync } from 'node:fs'
import path from 'node:path'
import { expect, test } from '@playwright/test'
import { seedDemo } from './fixtures'

// Playwright sirve la exportación estática (`pnpm build && pnpm serve:out`), así que `out/` ya existe.
test('la exportación estática produce las páginas y el manifiesto', () => {
  for (const file of ['index.html', 'inicio/index.html', 'movimientos/index.html', 'login/index.html', 'auth/callback/index.html', 'manifest.webmanifest', '404.html']) {
    expect(existsSync(path.join('out', file)), file).toBe(true)
  }
})

test('abrir y recargar una ruta interna muestra la pantalla, no un 404', async ({ page }) => {
  await seedDemo(page)
  await page.goto('/movimientos/')
  await expect(page.getByTestId('page-band').getByRole('heading', { level: 1, name: 'Movimientos' })).toBeVisible()
  await page.reload()
  await expect(page.getByTestId('page-band').getByRole('heading', { level: 1, name: 'Movimientos' })).toBeVisible()
})

test('la portada lleva a /inicio/', async ({ page }) => {
  await seedDemo(page)
  await page.goto('/')
  await expect(page).toHaveURL(/\/inicio\/$/)
  await expect(page.getByTestId('page-band')).toBeVisible()
})

test('una ruta sin barra final también abre la pantalla', async ({ page }) => {
  await seedDemo(page)
  await page.goto('/resumen')
  await expect(page.getByTestId('page-band').getByRole('heading', { level: 1 })).toBeVisible()
})

test('/auth/callback?code=x redirige a /auth/callback/?code=x conservando la consulta', async ({ request }) => {
  const res = await request.get('/auth/callback?code=x', { maxRedirects: 0 })
  expect(res.status()).toBe(308)
  expect(res.headers().location).toBe('/auth/callback/?code=x')
})
