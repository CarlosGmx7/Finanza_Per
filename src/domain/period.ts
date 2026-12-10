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

const dayNumber = (d: ISODate) => {
  const [y, m, day] = parse(d)
  return Date.UTC(y, m - 1, day) / 86400000
}

/**
 * Lleva un inicio de periodo guardado (de asignaciones o pagos fijos) al periodo vigente con el día de inicio actual.
 * Si el día de inicio cambió, el periodo viejo `[start, start + 1 mes)` se asigna al periodo nuevo con el que más días
 * comparte; en empate, al que empieza dentro del periodo viejo. Con el mismo día de inicio devuelve `start` tal cual.
 */
export function normalizePeriodStart(start: ISODate, monthStartDay: number): ISODate {
  const [y, m, d] = parse(start)
  const [ey, em] = addMonths(y, m, 1)
  const oldEnd = fmt(ey, em, Math.min(d, daysInMonth(ey, em)))
  const a = getPeriod(start, monthStartDay)
  const overlapA = dayNumber(a.end) - dayNumber(start)
  const overlapB = dayNumber(oldEnd) - dayNumber(a.end)
  return overlapB >= overlapA ? a.end : a.start
}

/** Fecha de hoy en hora local (YYYY-MM-DD). */
export function localToday(): ISODate {
  const d = new Date()
  return fmt(d.getFullYear(), d.getMonth() + 1, d.getDate())
}
