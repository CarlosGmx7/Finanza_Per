import type { ISODate, Period } from './types'

const parse = (d: ISODate): [number, number, number] => {
  const [y, m, day] = d.split('-').map(Number)
  return [y, m, day]
}
const pad = (n: number) => String(n).padStart(2, '0')
const fmt = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`
const daysInMonth = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate()

// Suma meses a (año, mes 1-12) y devuelve el par normalizado.
function addMonths(y: number, m: number, delta: number): [number, number] {
  const idx = y * 12 + (m - 1) + delta
  return [Math.floor(idx / 12), (idx % 12 + 12) % 12 + 1]
}

export function getPeriod(date: ISODate, monthStartDay: number): Period {
  const [y, m, d] = parse(date)
  const [sy, sm] = d >= monthStartDay ? [y, m] : addMonths(y, m, -1)
  const [ey, em] = addMonths(sy, sm, 1)
  return { start: fmt(sy, sm, monthStartDay), end: fmt(ey, em, monthStartDay) }
}

export function shiftPeriod(p: Period, monthStartDay: number, delta: number): Period {
  const [y, m] = parse(p.start)
  const [sy, sm] = addMonths(y, m, delta)
  const [ey, em] = addMonths(sy, sm, 1)
  return { start: fmt(sy, sm, monthStartDay), end: fmt(ey, em, monthStartDay) }
}

export function inPeriod(date: ISODate, p: Period): boolean {
  return date >= p.start && date < p.end
}

export function dueDateInPeriod(p: Period, dayOfMonth: number): ISODate {
  const [y, m] = parse(p.start)
  for (const delta of [0, 1]) {
    const [cy, cm] = addMonths(y, m, delta)
    const candidate = fmt(cy, cm, Math.min(dayOfMonth, daysInMonth(cy, cm)))
    if (inPeriod(candidate, p)) return candidate
  }
  return p.start
}

/**
 * Lleva un inicio de periodo guardado (de asignaciones o pagos fijos) del día de inicio `oldDay` al `newDay`, al cambiarlo
 * con fecha `today`: el periodo que está `k` meses (por año/mes) del periodo actual viejo va al que está `k` meses del
 * periodo actual nuevo. El periodo actual sigue siendo el actual; es monótona e inyectiva. Con el mismo día, identidad.
 * La función SQL `public.remap_period_start` aplica la misma regla.
 */
export function remapPeriodStart(start: ISODate, oldDay: number, newDay: number, today: ISODate): ISODate {
  if (oldDay === newDay) return start
  const [cy, cm] = parse(getPeriod(today, oldDay).start)
  const [sy, sm] = parse(start)
  const k = sy * 12 + sm - (cy * 12 + cm)
  return shiftPeriod(getPeriod(today, newDay), newDay, k).start
}

/** Fecha de hoy en hora local (YYYY-MM-DD). */
export function localToday(): ISODate {
  const d = new Date()
  return fmt(d.getFullYear(), d.getMonth() + 1, d.getDate())
}
