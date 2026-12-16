'use client'
import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'

// Enlaces viejos `/deudas/<id>/` (antes ruta dinámica) → `/deudas/detalle/?id=<id>`.
// La exportación estática no puede resolverlos en servidor, así que se redirigen en el cliente.
const OLD_DEBT_PATH = /^\/deudas\/([^/]+)\/?$/

export default function NotFound() {
  const router = useRouter()
  const t = useTranslations('app')
  useEffect(() => {
    // Por si el hosting no redirige `/auth/callback` → `/auth/callback/`: sin esto el `code` del login se perdería.
    if (window.location.pathname === '/auth/callback') {
      router.replace(`/auth/callback/${window.location.search}${window.location.hash}`)
      return
    }
    const m = OLD_DEBT_PATH.exec(window.location.pathname)
    if (m && m[1] !== 'detalle') router.replace(`/deudas/detalle/?id=${m[1]}`)
  }, [router])
  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl items-center justify-center p-6">
      <p className="text-sm text-muted">{t('notFound')}</p>
    </main>
  )
}
