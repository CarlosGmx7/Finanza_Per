'use client'
import { createContext, useContext, useMemo, type ReactNode } from 'react'

export interface QuickAdd {
  open(kind?: 'gasto' | 'ingreso'): void
}

const QuickAddContext = createContext<QuickAdd>({ open: () => {} })

export const useQuickAdd = () => useContext(QuickAddContext)

// Marcador: la Tarea 10 reemplaza `open` por la apertura del registro rápido.
export function QuickAddProvider({ children }: { children: ReactNode }) {
  const value = useMemo<QuickAdd>(() => ({ open: () => {} }), [])
  return <QuickAddContext.Provider value={value}>{children}</QuickAddContext.Provider>
}
