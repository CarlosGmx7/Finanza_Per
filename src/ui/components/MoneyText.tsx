'use client'
import type { Money } from '@/domain/types'
import { formatMoney } from '@/domain/money'
import { useFinanceData } from '@/data/use-finance'

/** Monto con la moneda y el locale del perfil. `negativeRed` lo pinta en rojo si es menor que 0. */
export function MoneyText({ amount, negativeRed = false, className = '', ...rest }: { amount: Money; negativeRed?: boolean; className?: string } & Record<`data-${string}`, string>) {
  const { data } = useFinanceData()
  if (!data) return null
  const { currency, locale } = data.profile
  const red = negativeRed && amount < 0 ? ' text-danger' : ''
  return (
    <span className={`num${red} ${className}`.trim()} {...rest}>
      {formatMoney(amount, currency, locale)}
    </span>
  )
}
