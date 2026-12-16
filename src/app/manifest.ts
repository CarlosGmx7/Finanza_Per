import type { MetadataRoute } from 'next'
import messages from '../../messages/es.json'

// Se genera una sola vez al exportar (`out/manifest.webmanifest`).
export const dynamic = 'force-static'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: messages.app.name,
    short_name: messages.app.name,
    description: messages.app.tagline,
    lang: 'es',
    start_url: '/inicio/',
    scope: '/',
    display: 'standalone',
    theme_color: '#10B981',
    background_color: '#FAF8F5',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  }
}
