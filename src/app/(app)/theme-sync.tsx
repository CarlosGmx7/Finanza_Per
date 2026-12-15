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
  const accentDark = data?.profile.accentDark
  useEffect(() => {
    if (theme && accent && accentDark) setPrefs(theme, accent, accentDark)
  }, [theme, accent, accentDark, setPrefs])
  return null
}
