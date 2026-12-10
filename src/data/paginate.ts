/** Tamaño de página: PostgREST corta cada respuesta en 1000 filas por defecto. */
export const PAGE_SIZE = 1000

type PageResult<T> = { data: T[] | null; error: { message: string } | null }

/** Pide rangos `[from, to]` (inclusivos) hasta recibir una página corta. La consulta debe tener un orden estable. */
export async function fetchAllPages<T>(page: (from: number, to: number) => PromiseLike<PageResult<T>>, size = PAGE_SIZE): Promise<T[]> {
  const all: T[] = []
  for (let from = 0; ; from += size) {
    const { data, error } = await page(from, from + size - 1)
    if (error) throw new Error(error.message)
    const rows = data ?? []
    all.push(...rows)
    if (rows.length < size) return all
  }
}
