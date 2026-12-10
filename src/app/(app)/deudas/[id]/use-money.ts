'use client'
import { formatMoney } from '@/domain/money'
import type { Money } from '@/domain/types'
import { useFinanceData } from '@/data/use-finance'

/** Formateador de montos con la moneda y el locale del perfil. */
export function useMoney(): (m: Money) => string {
  const { data } = useFinanceData()
  return (m) => (data ? formatMoney(m, data.profile.currency, data.profile.locale) : '')
}
