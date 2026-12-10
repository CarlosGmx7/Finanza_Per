import type { CurrencyCode, Money } from './types'

export const CURRENCIES: Record<CurrencyCode, { decimals: number; defaultLocale: string; label: string }> = {
  COP: { decimals: 0, defaultLocale: 'es-CO', label: 'Peso colombiano' },
  USD: { decimals: 2, defaultLocale: 'en-US', label: 'Dólar estadounidense' },
  MXN: { decimals: 2, defaultLocale: 'es-MX', label: 'Peso mexicano' },
  EUR: { decimals: 2, defaultLocale: 'es-ES', label: 'Euro' },
  ARS: { decimals: 2, defaultLocale: 'es-AR', label: 'Peso argentino' },
  CLP: { decimals: 0, defaultLocale: 'es-CL', label: 'Peso chileno' },
  PEN: { decimals: 2, defaultLocale: 'es-PE', label: 'Sol peruano' },
}

export function formatMoney(amount: Money, currency: CurrencyCode, locale: string, opts?: { compact?: boolean }): string {
  const decimals = CURRENCIES[currency].decimals
  const value = amount / 10 ** decimals
  if (opts?.compact) {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      currencyDisplay: 'narrowSymbol',
      notation: 'compact',
      maximumFractionDigits: 1,
    }).format(value)
  }
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    currencyDisplay: 'narrowSymbol',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value)
}

const MAX_DIGITS = 12

export type KeypadKey = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '00' | ',' | 'del'

const digitCount = (s: string) => s.replace(',', '').length

// El estado es una cadena con coma como separador decimal.
export function keypadPress(state: string, key: KeypadKey, decimals: number): string {
  if (key === 'del') return state.slice(0, -1)
  if (key === ',') {
    if (decimals === 0 || state.includes(',')) return state
    return state === '' ? '0,' : state + ','
  }
  let next = state
  for (const ch of key) {
    if (digitCount(next) >= MAX_DIGITS) break
    const comma = next.indexOf(',')
    if (comma >= 0 && next.length - comma - 1 >= decimals) break
    // evita ceros a la izquierda ("0" seguido de dígito reemplaza al cero)
    next = next === '0' ? ch : next + ch
  }
  return next
}

export function keypadToMoney(state: string, decimals: number): Money {
  const [intPart, fracPart = ''] = state.split(',')
  const frac = fracPart.slice(0, decimals).padEnd(decimals, '0')
  const digits = (intPart + frac).replace(/\D/g, '')
  return digits === '' ? 0 : parseInt(digits, 10)
}
