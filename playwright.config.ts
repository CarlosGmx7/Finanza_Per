import { defineConfig } from '@playwright/test'

// Las pruebas E2E corren sobre la exportación estática (`out/`), igual que la sirven Vercel y la app Android.
// Dos exportaciones, porque `NEXT_PUBLIC_*` se fija al compilar:
//  - `out/` (puerto 3100): modo demo, sin Supabase. Es la de todas las pruebas.
//  - `out-login/` (puerto 3101): sin demo y con un Supabase falso; solo `login.spec.ts`, que intercepta
//    `/auth/v1/**` con `page.route`.
export default defineConfig({
  testDir: 'e2e',
  projects: [
    { name: 'demo', testIgnore: /login\.spec\.ts/, use: { baseURL: 'http://localhost:3100' } },
    { name: 'login', testMatch: /login\.spec\.ts/, use: { baseURL: 'http://localhost:3101' } },
  ],
  webServer: [
    {
      command: 'pnpm build && pnpm serve:out 3100',
      url: 'http://localhost:3100',
      reuseExistingServer: !process.env.CI,
      timeout: 300_000,
      env: { NEXT_PUBLIC_DEMO: '1' },
    },
    {
      command: 'pnpm build && pnpm serve:out 3101',
      url: 'http://localhost:3101',
      reuseExistingServer: !process.env.CI,
      timeout: 300_000,
      env: {
        NEXT_DIST_DIR: 'out-login',
        OUT_DIR: 'out-login',
        NEXT_PUBLIC_DEMO: '',
        NEXT_PUBLIC_SUPABASE_URL: 'https://fake-supabase.test',
        NEXT_PUBLIC_SUPABASE_ANON_KEY: 'sb_publishable_fake',
      },
    },
  ],
})
