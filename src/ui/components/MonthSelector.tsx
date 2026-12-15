'use client'
import { useLocale, useTranslations } from 'next-intl'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { ISODate } from '@/domain/types'

export function monthLabel(start: ISODate, lang: string): string {
  const [y, m] = start.split('-').map(Number)
  const month = new Intl.DateTimeFormat(lang, { month: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, 1))).replace('.', '')
  return `${month.charAt(0).toUpperCase()}${month.slice(1)} ${y}`
}

/** Selector de mes: flechas anterior/siguiente y la etiqueta del periodo (`start` = inicio del periodo). */
export function MonthSelector({ start, onShift, onBand = false }: { start: ISODate; onShift: (delta: number) => void; onBand?: boolean }) {
  const t = useTranslations('home')
  const lang = useLocale()
  const arrow = onBand ? 'flex size-11 items-center justify-center rounded-full bg-white/15 text-white' : 'rounded-full p-2 text-muted'
  return (
    <>
      <button type="button" aria-label={t('prevMonth')} onClick={() => onShift(-1)} className={arrow}>
        <ChevronLeft size={20} aria-hidden="true" />
      </button>
      <span data-testid="month-label" className={`min-w-20 text-center text-sm font-medium ${onBand ? 'text-white' : ''}`}>
        {monthLabel(start, lang)}
      </span>
      <button type="button" aria-label={t('nextMonth')} onClick={() => onShift(1)} className={arrow}>
        <ChevronRight size={20} aria-hidden="true" />
      </button>
    </>
  )
}
