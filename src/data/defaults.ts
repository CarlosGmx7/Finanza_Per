import type { Profile } from '@/domain/types'
import { CATEGORY_COLORS } from '@/ui/icons/palette'

const color = (id: string) => {
  const c = CATEGORY_COLORS.find((x) => x.id === id)
  if (!c) throw new Error(`color desconocido: ${id}`)
  return c.light
}

/** Ícono de la categoría "Otros" sembrada: identifica la categoría de respaldo aunque el usuario la renombre. */
export const OTHER_CATEGORY_ICON = 'Tag'

export const DEFAULT_CATEGORIES: { name: string; icon: string; color: string }[] = [
  { name: 'Comida', icon: 'Utensils', color: color('naranja') },
  { name: 'Mercado', icon: 'ShoppingCart', color: color('verde') },
  { name: 'Transporte', icon: 'Bus', color: color('azul') },
  { name: 'Hogar', icon: 'House', color: color('ambar') },
  { name: 'Servicios', icon: 'Zap', color: color('cielo') },
  { name: 'Salud', icon: 'HeartPulse', color: color('rojo') },
  { name: 'Ocio', icon: 'Clapperboard', color: color('violeta') },
  { name: 'Ropa', icon: 'Shirt', color: color('rosa') },
  { name: 'Educación', icon: 'GraduationCap', color: color('indigo') },
  { name: 'Otros', icon: OTHER_CATEGORY_ICON, color: color('pizarra') },
]

export const DEFAULT_ANT_TYPES: { name: string; icon: string; color: string }[] = [
  { name: 'Café', icon: 'Coffee', color: color('ambar') },
  { name: 'Snacks', icon: 'Cookie', color: color('naranja') },
  { name: 'Domicilios', icon: 'Package', color: color('violeta') },
  { name: 'Antojos', icon: 'Pizza', color: color('rosa') },
  { name: 'Transporte por app', icon: 'Car', color: color('azul') },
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
  accentDark: '#4DA8FF',
  debtMode: 'seguimiento',
  debtSuggestPct: 0.3,
  language: 'es',
  onboarded: false,
}
