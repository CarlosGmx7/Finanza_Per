import { defineConfig } from '@playwright/test'

// Las pruebas E2E corren sobre la exportación estática (`out/`), igual que la sirven Vercel y la app Android.
export default defineConfig({
  testDir: 'e2e',
  use: { baseURL: 'http://localhost:3100' },
  webServer: {
    command: 'pnpm build && pnpm serve:out 3100',
    url: 'http://localhost:3100',
    reuseExistingServer: !process.env.CI,
    timeout: 300_000,
    env: { NEXT_PUBLIC_DEMO: '1' },
  },
})
