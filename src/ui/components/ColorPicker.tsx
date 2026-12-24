'use client'
import { Check } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { CATEGORY_COLORS, onColor, type CategoryColor } from '@/ui/icons/palette'

/** Selector de color: `value` y `onChange` usan el valor claro (`light`) de la paleta. */
export function ColorPicker({ value, onChange, colors = CATEGORY_COLORS, label }: { value: string; onChange: (light: string) => void; colors?: CategoryColor[]; label?: string }) {
  const t = useTranslations('colors')
  const tp = useTranslations('colorPicker')
  return (
    <div role="group" aria-label={label ?? tp('label')} className="flex flex-wrap gap-2">
      {colors.map((c) => {
        const selected = (value ?? '').toLowerCase() === c.light.toLowerCase()
        return (
          <button
            key={c.id}
            type="button"
            aria-label={t(c.id)}
            aria-pressed={selected}
            onClick={() => onChange(c.light)}
            style={{ backgroundColor: c.light, color: onColor(c.light) }}
            className={`flex size-11 items-center justify-center rounded-full border border-text/30 ${selected ? 'ring-2 ring-text ring-offset-2 ring-offset-card' : ''}`}
          >
            {selected && <Check size={18} aria-hidden="true" />}
          </button>
        )
      })}
    </div>
  )
}
