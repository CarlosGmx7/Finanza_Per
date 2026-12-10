import { describe, expect, it } from 'vitest'
import { ICONS } from '@/ui/icons/catalog'
import { ICON_REGISTRY } from '@/ui/icons/registry'

describe('ICON_REGISTRY', () => {
  it('resuelve todos los íconos del catálogo', () => {
    for (const i of ICONS) expect(ICON_REGISTRY[i.name], i.name).toBeDefined()
  })
  it('no tiene nombres extra aparte de Tag', () => {
    const extra = Object.keys(ICON_REGISTRY).filter((n) => !ICONS.some((i) => i.name === n))
    expect(extra.filter((n) => n !== 'Tag')).toEqual([])
  })
})
