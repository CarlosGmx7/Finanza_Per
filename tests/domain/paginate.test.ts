import { describe, expect, it } from 'vitest'
import { fetchAllPages } from '@/data/paginate'

const fakeTable = (n: number) => {
  const rows = Array.from({ length: n }, (_, i) => ({ id: i }))
  const calls: [number, number][] = []
  const page = async (from: number, to: number) => {
    calls.push([from, to])
    return { data: rows.slice(from, to + 1), error: null }
  }
  return { page, calls }
}

describe('fetchAllPages', () => {
  it('trae más de 1000 filas pidiendo rangos hasta una página corta', async () => {
    const t = fakeTable(2500)
    const rows = await fetchAllPages(t.page)
    expect(rows).toHaveLength(2500)
    expect(t.calls).toEqual([[0, 999], [1000, 1999], [2000, 2999]])
  })
  it('múltiplo exacto: pide una página vacía y termina', async () => {
    const t = fakeTable(1000)
    expect(await fetchAllPages(t.page)).toHaveLength(1000)
    expect(t.calls).toEqual([[0, 999], [1000, 1999]])
  })
  it('propaga el error', async () => {
    await expect(fetchAllPages(async () => ({ data: null, error: { message: 'boom' } }))).rejects.toThrow('boom')
  })
})
