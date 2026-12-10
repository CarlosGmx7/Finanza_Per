import type { Metadata, Viewport } from 'next'
import { Inter } from 'next/font/google'
import { NextIntlClientProvider } from 'next-intl'
import { getMessages, getTranslations } from 'next-intl/server'
import { ThemeProvider } from '@/ui/theme/ThemeProvider'
import { FinanceQueryProvider } from '@/data/query-provider'
import { SwRegister } from './sw-register'
import './globals.css'

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' })

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('app')
  return {
    title: t('name'),
    applicationName: t('name'),
    appleWebApp: { capable: true, title: t('name'), statusBarStyle: 'default' },
    icons: { icon: '/icons/icon-192.png', apple: '/icons/apple-touch-icon.png' },
  }
}

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#FAF8F5' },
    { media: '(prefers-color-scheme: dark)', color: '#17181A' },
  ],
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const messages = await getMessages()
  return (
    <html lang="es" className={inter.variable} suppressHydrationWarning>
      <body>
        <NextIntlClientProvider locale="es" messages={messages}>
          <ThemeProvider>
            <FinanceQueryProvider>{children}</FinanceQueryProvider>
          </ThemeProvider>
          <SwRegister />
        </NextIntlClientProvider>
      </body>
    </html>
  )
}
