import type { Metadata, Viewport } from 'next'
import { Inter } from 'next/font/google'
import { ThemeProvider } from '@/ui/theme/ThemeProvider'
import { FinanceQueryProvider } from '@/data/query-provider'
import messages from '../../messages/es.json'
import { IntlProvider } from './intl-provider'
import { SwRegister } from './sw-register'
import { NativeShell } from '@/lib/native-shell'
import './globals.css'

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' })

const name = messages.app.name

// Metadatos estáticos: la app se exporta a `out/` y no hay servidor en tiempo de petición.
export const metadata: Metadata = {
  title: name,
  applicationName: name,
  appleWebApp: { capable: true, title: name, statusBarStyle: 'default' },
  icons: { icon: '/icons/icon-192.png', apple: '/icons/apple-touch-icon.png' },
}

// `viewport-fit=cover`: activa `env(safe-area-inset-*)` donde hay barras del sistema encima (en escritorio vale 0).
export const viewport: Viewport = {
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#F3F6F4' },
    { media: '(prefers-color-scheme: dark)', color: '#000000' },
  ],
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={inter.variable} suppressHydrationWarning>
      <body>
        <IntlProvider>
          <ThemeProvider>
            <FinanceQueryProvider>{children}</FinanceQueryProvider>
          </ThemeProvider>
          <SwRegister />
          <NativeShell />
        </IntlProvider>
      </body>
    </html>
  )
}
