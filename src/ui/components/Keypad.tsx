'use client'
import { useTranslations } from 'next-intl'
import type { KeypadKey } from '@/domain/money'

const BASE: KeypadKey[] = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '00', '0', 'del']

/** Teclado numérico en pantalla; el estado lo maneja quien lo usa con keypadPress. */
export function Keypad({ decimals, onKey }: { decimals: number; onKey: (key: KeypadKey) => void }) {
  const t = useTranslations('keypad')
  const keys: KeypadKey[] = decimals > 0 ? [...BASE, ','] : BASE
  return (
    <div className="grid grid-cols-3 gap-2">
      {keys.map((k) => (
        <button
          key={k}
          type="button"
          onClick={() => onKey(k)}
          className={`num rounded-xl bg-card py-3 text-xl font-medium shadow-[var(--shadow-card)] active:opacity-70 ${k === ',' ? 'col-span-3' : ''}`}
        >
          {k === 'del' ? t('delete') : k}
        </button>
      ))}
    </div>
  )
}
