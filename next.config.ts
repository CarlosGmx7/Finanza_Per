import type { NextConfig } from 'next'

// Exportación estática (`out/`): la sirve Vercel y la empaqueta Capacitor en la app Android.
// No hay servidor en tiempo de petición: sesión, guard y enlace mágico se resuelven en el navegador.
const nextConfig: NextConfig = {
  output: 'export',
  trailingSlash: true,
  images: { unoptimized: true },
}

export default nextConfig
