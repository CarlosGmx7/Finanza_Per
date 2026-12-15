'use client'
import { useEffect } from 'react'
import { useFinanceData } from '@/data/use-finance'
import { DEFAULT_ACCENT_DARK } from '@/ui/theme/tokens'
import { useTheme } from '@/ui/theme/ThemeProvider'

/** Aplica el tema y el color principal guardados en el perfil. */
export function ThemeSync() {
  const { data } = useFinanceData()
  const { setPrefs } = useTheme()
  const theme = data?.profile.theme
  const accent = data?.profile.accent
  const accentDark = data?.profile.accentDark
  useEffect(() => {
    if (theme && accent) setPrefs(theme, accent, accentDark ?? DEFAULT_ACCENT_DARK)
  }, [theme, accent, accentDark, setPrefs])
  return null
}
