export type BarStatus = 'ok' | 'alerta' | 'excedido'

const COLORS: Record<BarStatus, string> = {
  ok: 'var(--accent)',
  alerta: 'var(--warn)',
  excedido: 'var(--danger)',
}

/** Barra de progreso. `value` es una fracción 0–1; el color sale del estado. */
export function ProgressBar({ value, status = 'ok', label }: { value: number; status?: BarStatus; label?: string }) {
  const pct = Math.round(Math.min(1, Math.max(0, value)) * 100)
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct}
      data-status={status}
      className="h-2 w-full overflow-hidden rounded-full bg-border"
    >
      <div className="h-full rounded-full transition-[width]" style={{ width: `${pct}%`, background: COLORS[status] }} />
    </div>
  )
}
