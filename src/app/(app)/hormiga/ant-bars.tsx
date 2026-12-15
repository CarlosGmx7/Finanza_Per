'use client'
import { useTranslations } from 'next-intl'
import type { AntTypeTotal } from '@/domain/ants'
import type { AntType } from '@/domain/types'
import { CATEGORY_COLORS } from '@/ui/icons/palette'
import { MoneyText } from '@/ui/components/MoneyText'

const NEUTRAL = CATEGORY_COLORS.find((c) => c.id === 'pizarra') ?? { id: 'pizarra', light: '#475569', dark: '#94A3B8' }

export const antColors = (type: AntType | undefined) => {
  const light = type?.color ?? NEUTRAL.light
  const dark = CATEGORY_COLORS.find((x) => x.light === type?.color)?.dark ?? type?.color ?? NEUTRAL.dark
  return { ['--cat-l' as string]: light, ['--cat-d' as string]: dark }
}

const barColors = (type: AntType | undefined) => {
  const c = antColors(type)
  return { ['--bar-l' as string]: c['--cat-l'], ['--bar-d' as string]: c['--cat-d'] }
}

/** Barras horizontales por tipo de hormiga (el de más gasto primero); incluye tipos archivados. */
export function AntBars({ rows, types }: { rows: AntTypeTotal[]; types: AntType[] }) {
  const t = useTranslations('ants')
  const byId = new Map(types.map((a) => [a.id, a]))
  return (
    <ul className="flex flex-col gap-4">
      {rows.map((row) => {
        const type = byId.get(row.antTypeId)
        const pct = Math.round(row.pct)
        return (
          <li key={row.antTypeId} data-testid="ant-bar" className="flex flex-col gap-1.5">
            <div className="flex items-center gap-3">
              <span className="cat-dot size-3 shrink-0 rounded-full" style={antColors(type)} aria-hidden="true" />
              <span className="min-w-0 flex-1 truncate text-sm">{type?.name ?? t('unknownType')}</span>
              <MoneyText amount={row.total} className="text-sm font-medium" />
              <span className="num w-12 text-right text-sm text-muted">{pct < 1 && row.total > 0 ? t('lessThanOne') : `${pct}%`}</span>
            </div>
            <div data-cat="" className="bar h-2 w-full overflow-hidden rounded-full" style={barColors(type)} aria-hidden="true">
              <div className="bar-fill h-full rounded-full" style={{ width: `${Math.max(row.total > 0 ? 2 : 0, row.pct)}%` }} />
            </div>
          </li>
        )
      })}
    </ul>
  )
}
