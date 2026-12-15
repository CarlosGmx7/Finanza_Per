import { describe, expect, it } from 'vitest'
import { DEFAULT_PROFILE } from '@/data/defaults'
import { profileFrom } from '@/data/supabase-repo'

const row = { display_name: 'A', currency: 'EUR', locale: 'es-ES', month_start_day: 1, theme: 'system', accent: '#10B981', debt_mode: 'manual', debt_suggest_pct: '10', language: 'es', onboarded: true }

describe('profileFrom', () => {
  it('usa el acento oscuro por defecto si falta la columna accent_dark', () => {
    expect(profileFrom(row).accentDark).toBe(DEFAULT_PROFILE.accentDark)
  })
  it('respeta accent_dark cuando existe', () => {
    expect(profileFrom({ ...row, accent_dark: '#A78BFA' }).accentDark).toBe('#A78BFA')
  })
})
