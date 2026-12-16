import type { NextConfig } from 'next'

// Exportación estática (`out/`): la sirve Vercel y la empaqueta Capacitor en la app Android.
// No hay servidor en tiempo de petición: sesión, guard y enlace mágico se resuelven en el navegador.
// `NEXT_DIST_DIR` solo la usa la segunda exportación de las pruebas E2E de login (ver playwright.config.ts).
const nextConfig: NextConfig = {
  output: 'export',
  ...(process.env.NEXT_DIST_DIR ? { distDir: process.env.NEXT_DIST_DIR } : {}),
  trailingSlash: true,
  images: { unoptimized: true },
}

export default nextConfig
