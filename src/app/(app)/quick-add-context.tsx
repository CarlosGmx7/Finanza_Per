'use client'
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import { QuickAddSheet } from './quick-add'

export type QuickAddKind = 'gasto' | 'ingreso'
export interface QuickAdd {
  open(kind?: QuickAddKind): void
}

const QuickAddContext = createContext<QuickAdd>({ open: () => {} })

export const useQuickAdd = () => useContext(QuickAddContext)

export function QuickAddProvider({ children }: { children: ReactNode }) {
  const [kind, setKind] = useState<QuickAddKind | null>(null)
  const open = useCallback((k: QuickAddKind = 'gasto') => setKind(k), [])
  const value = useMemo<QuickAdd>(() => ({ open }), [open])
  return (
    <QuickAddContext.Provider value={value}>
      {children}
      {kind && <QuickAddSheet initialKind={kind} onClose={() => setKind(null)} />}
    </QuickAddContext.Provider>
  )
}
