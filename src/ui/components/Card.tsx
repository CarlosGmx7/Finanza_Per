import type { HTMLAttributes } from 'react'

export function Card({ className = '', ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={`rounded-2xl bg-card p-5 shadow-[var(--shadow-card)] ${className}`} {...rest} />
}
