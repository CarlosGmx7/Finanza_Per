'use client'
import { useMemo } from 'react'
import { useMutation, useQuery, useQueryClient, type UseMutationResult, type UseQueryResult } from '@tanstack/react-query'
import { computeBudget, type BudgetSnapshot } from '@/domain/budget'
import type { ISODate } from '@/domain/types'
import { getRepo, type FinanceData, type FinanceRepo } from './repo'

export { FinanceQueryProvider } from './query-provider'

const KEY = ['finance'] as const

export function useFinanceData(): UseQueryResult<FinanceData> {
  return useQuery({ queryKey: KEY, queryFn: () => getRepo().loadAll() })
}

const localToday = (): ISODate => {
  const d = new Date()
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

export function useBudget(viewDate?: ISODate): BudgetSnapshot | undefined {
  const { data } = useFinanceData()
  return useMemo(
    () =>
      data
        ? computeBudget({
            transactions: data.transactions,
            allocations: data.allocations,
            categories: data.categories,
            fixedPayments: data.fixedPayments,
            today: localToday(),
            monthStartDay: data.profile.monthStartDay,
            viewDate,
          })
        : undefined,
    [data, viewDate],
  )
}

export function useFinanceMutation<A>(fn: (repo: FinanceRepo, args: A) => Promise<unknown>): UseMutationResult<unknown, Error, A> {
  const qc = useQueryClient()
  return useMutation<unknown, Error, A>({
    mutationFn: (args) => fn(getRepo(), args),
    onSettled: () => qc.invalidateQueries({ queryKey: KEY }),
  })
}
