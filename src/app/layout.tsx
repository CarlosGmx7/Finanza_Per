import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import { NextIntlClientProvider } from 'next-intl'
import { getMessages } from 'next-intl/server'
import { ThemeProvider } from '@/ui/theme/ThemeProvider'
import { FinanceQueryProvider } from '@/data/query-provider'
import './globals.css'

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' })

export const metadata: Metadata = {
  title: 'Finanza',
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
        </NextIntlClientProvider>
      </body>
    </html>
  )
}
