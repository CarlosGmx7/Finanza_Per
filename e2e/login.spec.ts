import { expect, test, type Page } from '@playwright/test'

// Estas pruebas corren contra una exportación SIN modo demo y con un Supabase falso
// (`https://fake-supabase.test`), ver el proyecto `login` en playwright.config.ts.
// Todas las llamadas a `/auth/v1/**` se interceptan: no sale nada a la red.

async function mockOtp(page: Page, respond: { status: number; body: unknown } = { status: 200, body: {} }) {
  const bodies: Record<string, unknown>[] = []
  await page.route('**/auth/v1/**', async (route) => {
    const url = new URL(route.request().url())
    if (url.pathname.endsWith('/otp')) {
      bodies.push({ ...JSON.parse(route.request().postData() ?? '{}'), _redirect_to: url.searchParams.get('redirect_to') })
      await route.fulfill({ status: respond.status, contentType: 'application/json', body: JSON.stringify(respond.body) })
      return
    }
    await route.fulfill({ status: 200, contentType: 'application/json', body: '{}' })
  })
  return bodies
}

async function sendLink(page: Page) {
  await page.goto('/login/')
  await page.getByLabel('Correo electrónico').fill('ana@correo.com')
  await page.getByRole('button', { name: 'Enviarme el enlace' }).click()
}

test('enviar el correo muestra "Revisa tu correo" y el botón de reenvío deshabilitado', async ({ page }) => {
  await mockOtp(page)
  await sendLink(page)
  await expect(page.getByRole('status')).toContainText('Revisa tu correo y abre el enlace en este dispositivo')
  const resend = page.getByRole('button', { name: /Enviar otro enlace/ })
  await expect(resend).toBeDisabled()
  await expect(resend).toContainText(/\d+\s?s/)
})

test('en web el redirect_to es /auth/callback sin barra final', async ({ page }) => {
  const bodies = await mockOtp(page)
  await sendLink(page)
  await expect(page.getByRole('status')).toBeVisible()
  expect(bodies).toHaveLength(1)
  expect(bodies[0]._redirect_to).toBe('http://localhost:3101/auth/callback')
})

test('en la app nativa el redirect_to es el enlace profundo', async ({ page }) => {
  // `@capacitor/core` (lo carga NativeShell en nativo) recalcula `isNativePlatform` con la plataforma:
  // se declara Android con `CapacitorCustomPlatform` para que el simulacro sobreviva a esa carga.
  await page.addInitScript(() => {
    const w = window as unknown as { Capacitor: unknown; CapacitorCustomPlatform: unknown }
    w.Capacitor = { isNativePlatform: () => true }
    w.CapacitorCustomPlatform = { name: 'android', plugins: {} }
  })
  const bodies = await mockOtp(page)
  await sendLink(page)
  await expect(page.getByRole('status')).toBeVisible()
  expect(bodies[0]._redirect_to).toBe('com.finanza.app://auth/callback')
})

test('un 429 muestra el mensaje de límite de envíos y no el de "enviado"', async ({ page }) => {
  await mockOtp(page, { status: 429, body: { code: 'over_email_send_rate_limit', error_code: 'over_email_send_rate_limit', msg: 'email rate limit exceeded' } })
  await sendLink(page)
  await expect(page.locator('p[role="alert"]')).toContainText('Ya enviamos varios correos; espera unos minutos')
  await expect(page.getByRole('status')).toHaveCount(0)
})

test('/login/?error=link muestra el mensaje de enlace vencido', async ({ page }) => {
  await mockOtp(page)
  await page.goto('/login/?error=link')
  await expect(page.locator('p[role="alert"]')).toContainText('El enlace venció o ya se usó. Pide otro.')
})

test('/login/?error=closed muestra que no se pudo crear la cuenta', async ({ page }) => {
  await mockOtp(page)
  await page.goto('/login/?error=closed')
  await expect(page.locator('p[role="alert"]')).toContainText('No pudimos crear tu cuenta.')
})

test('la política de privacidad abre sin sesión desde el login', async ({ page }) => {
  await page.goto('/login/')
  await page.getByRole('link', { name: 'Política de privacidad' }).click()
  await expect(page).toHaveURL(/\/privacidad\/$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Política de privacidad' })).toBeVisible()
})
