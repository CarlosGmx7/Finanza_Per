import { expect, test } from '@playwright/test'

test('la portada carga con el título Finanza', async ({ page }) => {
  await page.goto('/')
  await expect(page).toHaveTitle('Finanza')
})
