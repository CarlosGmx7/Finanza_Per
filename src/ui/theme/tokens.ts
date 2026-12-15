export type ThemeMode = 'system' | 'light' | 'dark'

export const DEFAULT_ACCENT = '#10B981'
export const DEFAULT_ACCENT_DARK = '#4DA8FF'
export const DEFAULT_THEME: ThemeMode = 'system'

export const lightTokens = {
  bg: '#F3F6F4',
  card: '#FFFFFF',
  text: '#1F2024',
  muted: '#6B6F76',
  border: '#ECE8E2',
  warn: '#D97706',
  danger: '#DC2626',
} as const

export const darkTokens = {
  bg: '#000000',
  card: '#121418',
  text: '#F2F2F3',
  muted: '#9A9DA3',
  border: '#1C1E24',
  warn: '#FBBF24',
  danger: '#F87171',
} as const

export const CARD_RADIUS = 16
