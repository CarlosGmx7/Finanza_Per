'use client'
import type { ReactNode } from 'react'
import { AppNav } from '@/ui/components/AppNav'
import { useQuickAdd } from './quick-add-context'
import { OfflineSync } from './offline-sync'

export function AppShell({ children }: { children: ReactNode }) {
  const quickAdd = useQuickAdd()
  return (
    <>
      <AppNav onAdd={() => quickAdd.open()} />
      <div className="min-h-screen pb-28 md:pb-8 md:pl-60">
        <OfflineSync />
        {children}
      </div>
    </>
  )
}
