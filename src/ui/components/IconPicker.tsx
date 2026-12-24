'use client'
import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { ICON_GROUPS, searchIcons } from '@/ui/icons/catalog'
import { ICON_REGISTRY } from '@/ui/icons/registry'

const ALL = '__all__'

/** Selector de ícono: buscador arriba y pestañas por grupo. El valor es el nombre del ícono del catálogo. */
export function IconPicker({ value, onChange }: { value: string; onChange: (name: string) => void }) {
  const t = useTranslations('iconPicker')
  const [query, setQuery] = useState('')
  const [group, setGroup] = useState<string>(ALL)

  const icons = searchIcons(query).filter((i) => (group === ALL || i.group === group) && ICON_REGISTRY[i.name])
  const tab = (id: string, label: string) => (
    <button
      key={id}
      type="button"
      role="tab"
      aria-selected={group === id}
      onClick={() => setGroup(id)}
      className={`min-h-11 shrink-0 rounded-full border px-3 text-sm ${group === id ? 'border-accent bg-accent/10 font-medium text-text' : 'border-border text-muted'}`}
    >
      {label}
    </button>
  )

  return (
    <div className="flex flex-col gap-2">
      <input
        type="search"
        aria-label={t('search')}
        placeholder={t('search')}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        className="min-h-11 rounded-xl border border-border bg-bg px-3 py-2 text-sm text-text"
      />
      <div role="tablist" aria-label={t('groups')} className="flex gap-2 overflow-x-auto pb-1">
        {tab(ALL, t('all'))}
        {ICON_GROUPS.map((g) => tab(g, g))}
      </div>
      {icons.length === 0 ? (
        <p className="text-sm text-muted">{t('none')}</p>
      ) : (
        <div className="grid max-h-64 grid-cols-5 gap-1 overflow-y-auto">
          {icons.map((i) => {
            const Icon = ICON_REGISTRY[i.name]
            const selected = value === i.name
            return (
              <button
                key={i.name}
                type="button"
                aria-label={i.name}
                aria-pressed={selected}
                onClick={() => onChange(i.name)}
                className={`flex min-h-11 items-center justify-center rounded-xl border ${selected ? 'border-accent bg-accent/10 text-accent-text' : 'border-transparent text-text'}`}
              >
                <Icon size={20} aria-hidden="true" />
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
