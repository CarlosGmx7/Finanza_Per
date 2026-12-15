import type { HTMLAttributes } from 'react'

/** Tarjeta elevada; `raised` usa la sombra tintada del acento (tarjeta principal). En oscuro: sin sombra y borde de 1px. */
export function Card({ raised = false, className = '', ...rest }: HTMLAttributes<HTMLDivElement> & { raised?: boolean }) {
  const shadow = raised ? 'shadow-[var(--shadow-raised)]' : 'shadow-[var(--shadow-card)]'
  return <div className={`rounded-[20px] border border-[var(--card-border)] bg-card p-5 ${shadow} ${className}`} {...rest} />
}
