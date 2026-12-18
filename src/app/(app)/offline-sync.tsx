'use client'
import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { CloudOff, RefreshCw } from 'lucide-react'
import { getOfflineRepo } from '@/data/repo'
import type { OfflineStatus } from '@/data/offline'

/**
 * Sube los cambios guardados sin conexión cuando vuelve el internet (o al volver a la app) y avisa en pantalla:
 * sin conexión, cambios por subir, o cambios que el servidor no aceptó.
 */
export function OfflineSync() {
  const t = useTranslations('offline')
  const qc = useQueryClient()
  const [online, setOnline] = useState(true)
  const [status, setStatus] = useState<OfflineStatus>({ pending: 0, failed: 0 })

  useEffect(() => {
    const repo = getOfflineRepo()
    setOnline(navigator.onLine !== false)
    if (!repo) return
    setStatus(repo.status())
    const unsubscribe = repo.subscribe(setStatus)
    const sync = () => {
      if (navigator.onLine === false || repo.status().pending === 0) return
      void repo.flush().then(() => qc.invalidateQueries({ queryKey: ['finance'] }))
    }
    const onOnline = () => {
      setOnline(true)
      sync()
    }
    const onOffline = () => setOnline(false)
    const onVisible = () => {
      if (document.visibilityState === 'visible') sync()
    }
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    document.addEventListener('visibilitychange', onVisible)
    sync()
    return () => {
      unsubscribe()
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [qc])

  const bar = 'flex items-center gap-2 px-4 py-2 text-sm md:rounded-xl'
  if (!online) {
    return (
      <div role="status" data-testid="offline-banner" className={`${bar} bg-warn/15 text-text`}>
        <CloudOff size={16} aria-hidden="true" className="shrink-0 text-warn" />
        <span>{status.pending > 0 ? t('offlinePending', { count: status.pending }) : t('offline')}</span>
      </div>
    )
  }
  if (status.pending > 0) {
    return (
      <div role="status" data-testid="offline-banner" className={`${bar} bg-accent/10 text-text`}>
        <RefreshCw size={16} aria-hidden="true" className="shrink-0 animate-spin text-accent-text" />
        <span>{t('syncing', { count: status.pending })}</span>
      </div>
    )
  }
  if (status.failed > 0) {
    return (
      <div role="alert" data-testid="offline-banner" className={`${bar} bg-danger/10 text-text`}>
        <span className="flex-1">{t('failed', { count: status.failed })}</span>
        <button type="button" onClick={() => getOfflineRepo()?.clearFailed()} className="min-h-11 px-2 font-medium text-accent-text">
          {t('ok')}
        </button>
      </div>
    )
  }
  return null
}
