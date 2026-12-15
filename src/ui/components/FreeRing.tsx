/** Anillo de 64px con el porcentaje libre del periodo; `ratio` se limita a 0–1. */
export function FreeRing({ ratio, label }: { ratio: number; label: string }) {
  const pct = Math.round(Math.min(1, Math.max(0, Number.isFinite(ratio) ? ratio : 0)) * 100)
  return (
    <div
      role="img"
      aria-label={label}
      data-testid="free-ring"
      data-pct={pct}
      className="relative size-16 shrink-0 rounded-full"
      style={{ background: `conic-gradient(var(--accent) ${pct}%, color-mix(in srgb, var(--accent) 18%, transparent) 0)` }}
    >
      <div className="num absolute inset-[7px] flex items-center justify-center rounded-full bg-card text-sm font-semibold">{pct}%</div>
    </div>
  )
}
