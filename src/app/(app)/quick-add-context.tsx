'use client'
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import { QuickAddSheet } from './quick-add'

export type QuickAddKind = 'gasto' | 'ingreso'
export interface QuickAdd {
  /** `ant: true` abre en gasto con el interruptor "Gasto hormiga" encendido. */
  open(kind?: QuickAddKind, opts?: { ant?: boolean }): void
}

const QuickAddContext = createContext<QuickAdd>({ open: () => {} })

export const useQuickAdd = () => useContext(QuickAddContext)

export function QuickAddProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{ kind: QuickAddKind; ant: boolean } | null>(null)
  const open = useCallback((k: QuickAddKind = 'gasto', opts?: { ant?: boolean }) => setState({ kind: opts?.ant ? 'gasto' : k, ant: !!opts?.ant }), [])
  const value = useMemo<QuickAdd>(() => ({ open }), [open])
  return (
    <QuickAddContext.Provider value={value}>
      {children}
      {state && <QuickAddSheet initialKind={state.kind} initialAnt={state.ant} onClose={() => setState(null)} />}
    </QuickAddContext.Provider>
  )
}
