export type BarStatus = 'ok' | 'alerta' | 'excedido'

const STATUS_FILL: Partial<Record<BarStatus, string>> = {
  alerta: 'var(--warn)',
  excedido: 'var(--danger)',
}

/** Barra de progreso. `value` es una fracción 0–1. Con `color`/`darkColor` (categoría) el estado `ok` usa ese color; sin ellos, el acento. */
export function ProgressBar({ value, status = 'ok', label, color, darkColor }: { value: number; status?: BarStatus; label?: string; color?: string; darkColor?: string }) {
  const pct = Math.round(Math.min(1, Math.max(0, value)) * 100)
  const cat = status === 'ok' && color !== undefined
  const style: Record<string, string> = {}
  if (cat) {
    style['--bar-l'] = color
    style['--bar-d'] = darkColor ?? color
  } else if (STATUS_FILL[status]) {
    style['--bar-fill'] = STATUS_FILL[status]!
  }
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct}
      data-status={status}
      data-cat={cat ? '' : undefined}
      className="bar h-2 w-full overflow-hidden rounded-full"
      style={style}
    >
      <div className="bar-fill h-full rounded-full transition-[width]" style={{ width: `${pct}%` }} />
    </div>
  )
}
