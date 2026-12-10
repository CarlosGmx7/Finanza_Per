'use client'
import { useEffect, useState } from 'react'
import { keypadToMoney } from '@/domain/money'
import type { Money } from '@/domain/types'

const MAX_DIGITS = 12

export function moneyToText(amount: Money, decimals: number): string {
  if (amount <= 0) return ''
  if (decimals === 0) return String(amount)
  const s = String(amount).padStart(decimals + 1, '0')
  const int = s.slice(0, -decimals)
  const frac = s.slice(-decimals).replace(/0+$/, '')
  return frac ? `${int},${frac}` : int
}

function sanitize(raw: string, decimals: number): string {
  let s = raw.replace(/\./g, ',').replace(/[^\d,]/g, '')
  const comma = s.indexOf(',')
  if (decimals === 0 || comma < 0) s = s.replace(/,/g, '')
  else s = s.slice(0, comma + 1) + s.slice(comma + 1).replace(/,/g, '').slice(0, decimals)
  s = s.replace(/^0+(?=\d)/, '')
  while (s.replace(',', '').length > MAX_DIGITS) s = s.slice(0, -1)
  return s
}

/** Campo de monto entero en unidad mínima; el texto local se resincroniza si `value` cambia desde fuera. */
export function AmountInput({ value, onChange, label, decimals, className = '' }: { value: Money; onChange: (m: Money) => void; label: string; decimals: number; className?: string }) {
  const [text, setText] = useState(() => moneyToText(value, decimals))
  useEffect(() => {
    if (keypadToMoney(text, decimals) !== value) setText(moneyToText(value, decimals))
  }, [value, decimals, text])
  return (
    <input
      type="text"
      inputMode={decimals === 0 ? 'numeric' : 'decimal'}
      aria-label={label}
      placeholder="0"
      value={text}
      onChange={(e) => {
        const next = sanitize(e.target.value, decimals)
        setText(next)
        onChange(keypadToMoney(next, decimals))
      }}
      className={`num min-h-11 w-32 rounded-xl border border-border bg-bg px-3 py-2 text-right text-sm text-text ${className}`}
    />
  )
}
