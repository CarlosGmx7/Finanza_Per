'use client'

import { useEffect } from 'react'
import { isNative } from '@/lib/native'

// Se registra en producción y en modo demo (así también se puede probar en local y en E2E).
const ENABLED = process.env.NODE_ENV === 'production' || process.env.NEXT_PUBLIC_DEMO === '1'

export function SwRegister() {
  useEffect(() => {
    // En la app Android los archivos ya vienen dentro del .apk: el service worker sobra.
    if (!ENABLED || isNative() || !('serviceWorker' in navigator)) return
    navigator.serviceWorker.register('/sw.js').catch(() => {})
  }, [])
  return null
}
