import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { onColor } from '@/ui/icons/palette'
import { DEFAULT_ACCENT } from '@/ui/theme/tokens'

describe('--on-accent por defecto (antes de hidratar)', () => {
  it('el valor claro de globals.css coincide con onColor(DEFAULT_ACCENT)', () => {
    const css = readFileSync('src/app/globals.css', 'utf8')
    const m = css.match(/--on-accent:\s*(#[0-9a-fA-F]{6})/)
    expect(m).not.toBeNull()
    expect(m![1].toLowerCase()).toBe(onColor(DEFAULT_ACCENT).toLowerCase())
  })
})
