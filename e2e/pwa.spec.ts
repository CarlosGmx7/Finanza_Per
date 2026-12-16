import { expect, test } from '@playwright/test'

test('el manifiesto es accesible y describe una app instalable', async ({ request }) => {
  const res = await request.get('/manifest.webmanifest')
  expect(res.status()).toBe(200)
  const m = await res.json()
  expect(m).toMatchObject({
    name: 'Finanza',
    display: 'standalone',
    theme_color: '#10B981',
    background_color: '#FAF8F5',
    start_url: '/inicio/',
  })
  for (const icon of m.icons as { src: string }[]) {
    expect((await request.get(icon.src)).status()).toBe(200)
  }
})

test('el service worker queda registrado', async ({ page }) => {
  await page.goto('/')
  const scope = await page.evaluate(async () => (await navigator.serviceWorker.ready).scope)
  expect(scope).toMatch(/\/$/)
  expect((await page.request.get('/sw.js')).status()).toBe(200)
})
