'use client'
import { useEffect } from 'react'
import { useFinanceData } from '@/data/use-finance'
import { useTheme } from '@/ui/theme/ThemeProvider'

/** Aplica el tema y el color principal guardados en el perfil. */
export function ThemeSync() {
  const { data } = useFinanceData()
  const { setPrefs } = useTheme()
  const theme = data?.profile.theme
  const accent = data?.profile.accent
  useEffect(() => {
    if (theme && accent) setPrefs(theme, accent)
  }, [theme, accent, setPrefs])
  return null
}
