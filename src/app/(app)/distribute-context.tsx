'use client'
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import type { Money } from '@/domain/types'
import { DistributeSheet } from './repartir/distribute-sheet'

export interface DistributeIncome { amount: Money; isExtra: boolean }
export interface Distribute {
  open(income?: DistributeIncome): void
}

const DistributeContext = createContext<Distribute>({ open: () => {} })

export const useDistribute = () => useContext(DistributeContext)

export function DistributeProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{ income?: DistributeIncome } | null>(null)
  const open = useCallback((income?: DistributeIncome) => setState({ income }), [])
  const value = useMemo<Distribute>(() => ({ open }), [open])
  return (
    <DistributeContext.Provider value={value}>
      {children}
      {state && <DistributeSheet income={state.income} onClose={() => setState(null)} />}
    </DistributeContext.Provider>
  )
}
