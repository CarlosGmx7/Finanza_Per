'use client'
import { createContext, useContext, useMemo, type ReactNode } from 'react'

export interface Distribute {
  open(): void
}

const DistributeContext = createContext<Distribute>({ open: () => {} })

export const useDistribute = () => useContext(DistributeContext)

// Marcador: las Tareas 10/11 reemplazan `open` por la apertura del reparto.
export function DistributeProvider({ children }: { children: ReactNode }) {
  const value = useMemo<Distribute>(() => ({ open: () => {} }), [])
  return <DistributeContext.Provider value={value}>{children}</DistributeContext.Provider>
}
