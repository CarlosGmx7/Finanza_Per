'use client'
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import { useTranslations } from 'next-intl'
import type { Money } from '@/domain/types'
import { Sheet } from '@/ui/components/Sheet'

export interface DistributeIncome { amount: Money; isExtra: boolean }
export interface Distribute {
  open(income?: DistributeIncome): void
}

const DistributeContext = createContext<Distribute>({ open: () => {} })

export const useDistribute = () => useContext(DistributeContext)

// Marcador: la Tarea 11 reemplaza el contenido del panel por el flujo de reparto real.
export function DistributeProvider({ children }: { children: ReactNode }) {
  const t = useTranslations('distributeSheet')
  const [state, setState] = useState<{ income?: DistributeIncome } | null>(null)
  const open = useCallback((income?: DistributeIncome) => setState({ income }), [])
  const value = useMemo<Distribute>(() => ({ open }), [open])
  return (
    <DistributeContext.Provider value={value}>
      {children}
      {state && <Sheet title={t('title')} onClose={() => setState(null)}>{null}</Sheet>}
    </DistributeContext.Provider>
  )
}
