import type { Profile } from '@/domain/types'
import { CATEGORY_COLORS } from '@/ui/icons/palette'

const color = (i: number) => CATEGORY_COLORS[i].light

export const DEFAULT_CATEGORIES: { name: string; icon: string; color: string }[] = [
  { name: 'Comida', icon: 'Utensils', color: color(5) },
  { name: 'Mercado', icon: 'ShoppingCart', color: color(0) },
  { name: 'Transporte', icon: 'Bus', color: color(1) },
  { name: 'Hogar', icon: 'House', color: color(6) },
  { name: 'Servicios', icon: 'Zap', color: color(9) },
  { name: 'Salud', icon: 'HeartPulse', color: color(4) },
  { name: 'Ocio', icon: 'Clapperboard', color: color(2) },
  { name: 'Ropa', icon: 'Shirt', color: color(3) },
  { name: 'Educación', icon: 'GraduationCap', color: color(10) },
  { name: 'Otros', icon: 'Tag', color: color(11) },
]

export const DEFAULT_INCOME_TYPES: { name: string; isExtra: boolean }[] = [
  { name: 'Salario', isExtra: false },
  { name: 'Ingreso ocasional', isExtra: true },
]

// Mismos valores que el trigger handle_new_user de la base de datos.
export const DEFAULT_PROFILE: Profile = {
  displayName: '',
  currency: 'COP',
  locale: 'es-CO',
  monthStartDay: 1,
  theme: 'system',
  accent: '#10B981',
  debtMode: 'seguimiento',
  debtSuggestPct: 0.3,
  language: 'es',
  onboarded: false,
}
