'use client'

import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { DEFAULT_ACCENT, DEFAULT_THEME, type ThemeMode } from './tokens'

type ThemeContextValue = { theme: ThemeMode; accent: string }

const ThemeContext = createContext<ThemeContextValue>({
  theme: DEFAULT_THEME,
  accent: DEFAULT_ACCENT,
})

export const useTheme = () => useContext(ThemeContext)

const QUERY = '(prefers-color-scheme: dark)'

export function ThemeProvider({
  theme = DEFAULT_THEME,
  accent = DEFAULT_ACCENT,
  children,
}: {
  theme?: ThemeMode
  accent?: string
  children: React.ReactNode
}) {
  const [systemDark, setSystemDark] = useState(false)

  useEffect(() => {
    const mql = window.matchMedia(QUERY)
    setSystemDark(mql.matches)
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches)
    mql.addEventListener('change', onChange)
    return () => mql.removeEventListener('change', onChange)
  }, [])

  const resolved = theme === 'system' ? (systemDark ? 'dark' : 'light') : theme

  useEffect(() => {
    const root = document.documentElement
    root.dataset.theme = resolved
    root.style.setProperty('--accent', accent)
  }, [resolved, accent])

  const value = useMemo(() => ({ theme, accent }), [theme, accent])
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}
