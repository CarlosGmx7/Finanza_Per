'use client'
import { useTranslations } from 'next-intl'
import { formatMoney } from '@/domain/money'
import type { MonthSummary } from '@/domain/summary'
import type { CurrencyCode } from '@/domain/types'

const W = 360
const H = 220
const TOP = 38
const BOTTOM = 30
const BAR_W = 22
const GAP = 2
const BASE = H - BOTTOM
const LABEL_H = 15

/** Barra con las esquinas superiores redondeadas (radio 4) y la base plana sobre el eje. */
function barPath(x: number, bh: number): string {
  const r = Math.min(4, bh)
  return `M${x},${BASE} v${-(bh - r)} a${r},${r} 0 0 1 ${r},${-r} h${BAR_W - 2 * r} a${r},${r} 0 0 1 ${r},${r} v${bh - r} z`
}

function monthShort(start: string, lang: string): string {
  const [y, m] = start.split('-').map(Number)
  return new Intl.DateTimeFormat(lang, { month: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, 1))).replace('.', '')
}

/** Barras agrupadas (entró vs salió) de varios meses; tocar un grupo lo selecciona. */
export function MonthBars({
  months,
  currency,
  locale,
  selected,
  onSelect,
  currentYear,
}: {
  months: MonthSummary[]
  currency: CurrencyCode
  locale: string
  selected: number
  onSelect: (index: number) => void
  currentYear: number
}) {
  const t = useTranslations('summary')
  const max = Math.max(1, ...months.flatMap((m) => [m.income, m.outflow]))
  const plotH = BASE - TOP
  const slot = W / months.length
  const h = (v: number) => (v <= 0 ? 0 : Math.max(2, (v / max) * plotH))

  return (
    <div>
      <ul className="mb-2 flex gap-4 text-xs text-muted" aria-hidden="true">
        <li className="flex items-center gap-1.5"><span className="inline-block size-2.5 rounded-sm bg-accent" />{t('income')}</li>
        <li className="flex items-center gap-1.5"><span className="inline-block size-2.5 rounded-sm" style={{ background: 'var(--bar-neutral)' }} />{t('outflow')}</li>
      </ul>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="group" aria-label={t('chartLabel')} style={{ fontVariantNumeric: 'tabular-nums' }}>
        <line x1={0} x2={W} y1={BASE} y2={BASE} stroke="var(--border)" strokeWidth={1} />
        {months.map((m, i) => {
          const [y] = m.period.start.split('-').map(Number)
          const name = monthShort(m.period.start, locale)
          const label = i === 0 || y !== currentYear ? `${name} ${String(y).slice(2)}` : name
          const ariaName = `${name} ${y}`
          const x0 = i * slot
          const cx = x0 + slot / 2
          const hIn = h(m.income)
          const hOut = h(m.outflow)
          // Si las barras son casi iguales, las etiquetas (centradas a 24 unidades) chocan: la de la barra menor sube un renglón.
          const close = Math.abs(hIn - hOut) < LABEL_H + 2
          const raiseOut = close && hOut <= hIn
          const raiseIn = close && !raiseOut
          const labelY = (bh: number, raised: boolean, other: number) => BASE - (raised ? Math.max(bh, other) : bh) - 4 - (raised ? LABEL_H : 0)
          const bars = [
            { key: 'in', value: m.income, raised: raiseIn, other: hOut, x: cx - GAP / 2 - BAR_W, fill: 'var(--accent)' },
            { key: 'out', value: m.outflow, raised: raiseOut, other: hIn, x: cx + GAP / 2, fill: 'var(--bar-neutral)' },
          ]
          const isSel = i === selected
          return (
            <g
              key={m.period.start}
              data-testid="month-group"
              data-selected={isSel}
              role="button"
              tabIndex={0}
              aria-pressed={isSel}
              aria-label={t('monthAria', { month: ariaName, income: formatMoney(m.income, currency, locale), outflow: formatMoney(m.outflow, currency, locale) })}
              onClick={() => onSelect(i)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  onSelect(i)
                }
              }}
              className="cursor-pointer outline-none focus-visible:[&>rect:first-child]:stroke-[var(--accent)]"
            >
              <rect x={x0 + 2} y={0} width={slot - 4} height={H} rx={8} fill={isSel ? 'var(--text)' : 'transparent'} fillOpacity={isSel ? 0.06 : 0} stroke="transparent" strokeWidth={2} />
              {bars.map((b) => {
                const bh = h(b.value)
                return (
                  <g key={b.key}>
                    {bh > 0 && <path d={barPath(b.x, bh)} fill={b.fill} />}
                    {b.value > 0 && (
                      <text data-testid="bar-label" x={b.x + BAR_W / 2} y={labelY(bh, b.raised, b.other)} textAnchor="middle" fontSize={11} fill="var(--muted)">
                        {formatMoney(b.value, currency, locale, { compact: true })}
                      </text>
                    )}
                  </g>
                )
              })}
              <text x={cx} y={H - 10} textAnchor="middle" fontSize={11} fontWeight={isSel ? 600 : 400} fill={isSel ? 'var(--text)' : 'var(--muted)'}>
                {label}
              </text>
            </g>
          )
        })}
      </svg>
    </div>
  )
}
