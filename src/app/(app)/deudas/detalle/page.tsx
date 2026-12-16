'use client'
import { Suspense } from 'react'
import { DebtDetailPage } from './debt-detail'

// Detalle de una deuda por `?id=` (la exportación estática no admite rutas dinámicas con datos del usuario).
export default function Page() {
  return (
    <Suspense>
      <DebtDetailPage />
    </Suspense>
  )
}
