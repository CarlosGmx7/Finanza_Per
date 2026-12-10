'use client'

import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { DEFAULT_ACCENT, DEFAULT_THEME, type ThemeMode } from './tokens'

type ThemeContextValue = { theme: ThemeMode; accent: string; setPrefs: (theme: ThemeMode, accent: string) => void }

const ThemeContext = createContext<ThemeContextValue>({
  theme: DEFAULT_THEME,
  accent: DEFAULT_ACCENT,
  setPrefs: () => {},
})

export const useTheme = () => useContext(ThemeContext)

const QUERY = '(prefers-color-scheme: dark)'

export function ThemeProvider({
  theme: initialTheme = DEFAULT_THEME,
  accent: initialAccent = DEFAULT_ACCENT,
  children,
}: {
  theme?: ThemeMode
  accent?: string
  children: React.ReactNode
}) {
  const [prefs, setPrefsState] = useState({ theme: initialTheme, accent: initialAccent })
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
    root.style.setProperty('--accent', prefs.accent)
  }, [resolved, prefs.accent])

  const value = useMemo(
    () => ({
      ...prefs,
      setPrefs: (theme: ThemeMode, accent: string) => setPrefsState((p) => (p.theme === theme && p.accent === accent ? p : { theme, accent })),
    }),
    [prefs],
  )
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}
