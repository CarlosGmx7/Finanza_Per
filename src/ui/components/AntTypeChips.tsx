'use client'
import { useTranslations } from 'next-intl'
import type { AntType, Id } from '@/domain/types'
import { CATEGORY_COLORS } from '@/ui/icons/palette'
import { CategoryChip } from './CategoryChip'

const darkOf = (color: string) => CATEGORY_COLORS.find((x) => x.light === color)?.dark ?? color

/** Selector de tipo de hormiga (radiogroup). Solo muestra tipos no archivados, en `sortOrder`. */
export function AntTypeChips({ types, value, onChange }: { types: AntType[]; value: Id | null; onChange: (id: Id) => void }) {
  const t = useTranslations('ants')
  const list = types.filter((a) => !a.archived || a.id === value).sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name))
  return (
    <div role="radiogroup" aria-label={t('types')} className="flex flex-wrap gap-2">
      {list.map((a) => {
        const selected = value === a.id
        return (
          <button
            key={a.id}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(a.id)}
            className={`flex min-h-11 items-center gap-2 rounded-full border px-3 py-1.5 text-sm ${selected ? 'border-accent bg-accent/10 font-semibold' : 'border-border'}`}
          >
            <CategoryChip icon={a.icon} color={a.color} darkColor={darkOf(a.color)} />
            {a.name}
          </button>
        )
      })}
    </div>
  )
}
