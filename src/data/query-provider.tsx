'use client'
import { useState, type ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

export function FinanceQueryProvider({ children }: { children: ReactNode }) {
  const [client] = useState(() => new QueryClient({
    // 'always': la cola sin conexión decide qué hacer sin internet; si no, React Query deja los guardados en pausa.
    defaultOptions: { queries: { staleTime: 30_000, retry: false, networkMode: 'always' }, mutations: { networkMode: 'always' } },
  }))
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>
}
