import { describe, expect, it } from 'vitest'
import { isClosedSignupError } from '@/lib/supabase/errors'

describe('isClosedSignupError', () => {
  it('detecta registro_cerrado', () => expect(isClosedSignupError('P0001: registro_cerrado')).toBe(true))
  it('detecta el error genérico del trigger', () => expect(isClosedSignupError('Database error saving new user')).toBe(true))
  it('otros mensajes no son cierre de registro', () => expect(isClosedSignupError('Invalid login')).toBe(false))
  it('null o vacío no lo son', () => {
    expect(isClosedSignupError(null)).toBe(false)
    expect(isClosedSignupError(undefined)).toBe(false)
  })
})
