'use client'

import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { onColor } from '@/ui/icons/palette'
import { DEFAULT_ACCENT, DEFAULT_ACCENT_DARK, DEFAULT_THEME, type ThemeMode } from './tokens'

type ThemeContextValue = {
  theme: ThemeMode
  accent: string
  accentDark: string
  setPrefs: (theme: ThemeMode, accent: string, accentDark: string) => void
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: DEFAULT_THEME,
  accent: DEFAULT_ACCENT,
  accentDark: DEFAULT_ACCENT_DARK,
  setPrefs: () => {},
})

export const useTheme = () => useContext(ThemeContext)

const QUERY = '(prefers-color-scheme: dark)'

export function ThemeProvider({
  theme: initialTheme = DEFAULT_THEME,
  accent: initialAccent = DEFAULT_ACCENT,
  accentDark: initialAccentDark = DEFAULT_ACCENT_DARK,
  children,
}: {
  theme?: ThemeMode
  accent?: string
  accentDark?: string
  children: React.ReactNode
}) {
  const [prefs, setPrefsState] = useState({ theme: initialTheme, accent: initialAccent, accentDark: initialAccentDark })
  // null hasta leer la preferencia del sistema: así no se fuerza "claro" y el CSS (prefers-color-scheme) evita el destello.
  const [systemDark, setSystemDark] = useState<boolean | null>(null)

  useEffect(() => {
    const mql = window.matchMedia(QUERY)
    setSystemDark(mql.matches)
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches)
    mql.addEventListener('change', onChange)
    return () => mql.removeEventListener('change', onChange)
  }, [])

  const resolved = prefs.theme === 'system' ? (systemDark === null ? null : systemDark ? 'dark' : 'light') : prefs.theme

  useEffect(() => {
    const root = document.documentElement
    if (resolved === null) delete root.dataset.theme
    else root.dataset.theme = resolved
    if (resolved === null) {
      // Antes de resolver el modo, mandan los valores por defecto del CSS.
      root.style.removeProperty('--accent')
      root.style.removeProperty('--on-accent')
    } else {
      const active = resolved === 'dark' ? prefs.accentDark : prefs.accent
      root.style.setProperty('--accent', active)
      root.style.setProperty('--on-accent', onColor(active))
    }
  }, [resolved, prefs.accent, prefs.accentDark])

  const value = useMemo(
    () => ({
      ...prefs,
      setPrefs: (theme: ThemeMode, accent: string, accentDark: string) =>
        setPrefsState((p) => (p.theme === theme && p.accent === accent && p.accentDark === accentDark ? p : { theme, accent, accentDark })),
    }),
    [prefs],
  )
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}
