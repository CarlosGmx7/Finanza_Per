'use client'
import { NextIntlClientProvider } from 'next-intl'
import messages from '../../messages/es.json'

/**
 * Textos en español sin funciones de servidor: los mensajes van dentro del paquete (exportación estática).
 * Zona horaria fija UTC, igual que las fechas que la app formatea con `Intl` (y sin diferencias al hidratar).
 */
export function IntlProvider({ children }: { children: React.ReactNode }) {
  return (
    <NextIntlClientProvider locale="es" messages={messages} timeZone="UTC">
      {children}
    </NextIntlClientProvider>
  )
}
