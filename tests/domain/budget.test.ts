import { describe, it, expect } from 'vitest'
import { computeBudget } from '@/domain/budget'
import type { Allocation, Category, FixedPayment, Transaction } from '@/domain/types'

const DEC = '2026-12-01'
const NOV = '2026-11-01'
let n = 0
const id = () => `id${++n}`

const comida: Category = { id: 'comida', name: 'Comida', icon: 'x', color: '#000', sortOrder: 1, archived: false }
const ocio: Category = { id: 'ocio', name: 'Ocio', icon: 'x', color: '#000', sortOrder: 2, archived: false }
const spotify: FixedPayment = { id: 'spotify', name: 'Spotify', amount: 16900, dayOfMonth: 5, categoryId: 'ocio', debtId: null, active: true }

const saldo = (amount: number): Transaction => ({ id: id(), kind: 'saldo_inicial', date: '2026-11-01', amount, note: null })
const ingreso = (amount: number, date = '2026-12-02'): Transaction => ({ id: id(), kind: 'ingreso', date, amount, incomeTypeId: 'sal', note: null })
const gasto = (amount: number, date = '2026-12-05', categoryId = 'comida'): Transaction => ({ id: id(), kind: 'gasto', date, amount, categoryId, note: null })
const pagoFijo = (amount: number, periodStart = DEC): Transaction => ({ id: id(), kind: 'pago_fijo', date: '2026-12-05', amount, fixedPaymentId: 'spotify', periodStart, interest: 0, principal: 0, note: null })
const abono = (amount: number): Transaction => ({ id: id(), kind: 'abono', date: '2026-12-06', amount, debtId: 'd1', mode: 'plazo', note: null })
const alloc = (bucket: Allocation['bucket'], bucketId: string | null, amount: number, periodStart = DEC): Allocation => ({ id: id(), date: periodStart, periodStart, bucket, bucketId, amount })

function mk(o: { tx?: Transaction[]; al?: Allocation[]; view?: string } = {}) {
  return computeBudget({
    transactions: o.tx ?? [],
    allocations: o.al ?? [],
    categories: [comida, ocio],
    fixedPayments: [spotify],
    today: '2026-12-10',
    monthStartDay: 1,
    viewDate: o.view,
  })
}
const base = [saldo(100000), ingreso(900000)]

describe('computeBudget', () => {
  it('ingreso sin repartir queda en Por asignar', () => {
    const b = mk({ tx: base })
    expect(b.porAsignar).toBe(1000000)
    expect(b.disponible).toBe(0)
  })

  it('asignar a categorías mueve a Disponible', () => {
    const al = [alloc('categoria', 'comida', 300000)]
    let b = mk({ tx: base, al })
    expect(b.porAsignar).toBe(700000)
    expect(b.disponible).toBe(300000)
    b = mk({ tx: [...base, gasto(120000)], al })
    expect(b.disponible).toBe(180000)
    expect(b.categories[0]).toEqual({ categoryId: 'comida', assigned: 300000, spent: 120000, remaining: 180000, status: 'ok' })
  })

  it('alerta al 90% y excedido', () => {
    const al = [alloc('categoria', 'comida', 300000)]
    expect(mk({ tx: [...base, gasto(270000)], al }).categories[0].status).toBe('alerta')
    const b = mk({ tx: [...base, gasto(310000)], al })
    expect(b.categories[0].status).toBe('excedido')
    expect(b.categories[0].remaining).toBe(-10000)
    expect(b.disponible).toBe(-10000)
  })

  it('sobrante del mes pasado vuelve a Por asignar', () => {
    const tx = [saldo(100000), ingreso(900000, '2026-11-02'), gasto(200000, '2026-11-10')]
    const b = mk({ tx, al: [alloc('categoria', 'comida', 300000, NOV)] })
    expect(b.porAsignar).toBe(1000000 - 200000)
  })

  it('apartado para fijos no cuenta como Disponible', () => {
    const al = [alloc('categoria', 'comida', 300000)]
    const b = mk({ tx: base, al: [...al, alloc('fijo', 'spotify', 16900)] })
    expect(b.disponible).toBe(300000)
    expect(b.apartadoFijos).toBe(16900)
    expect(b.porAsignar).toBe(700000 - 16900)
    expect(b.fixed[0].status).toBe('apartado')
  })

  it('pago fijo distinto a lo apartado ajusta Por asignar', () => {
    const al = [alloc('fijo', 'spotify', 16900)]
    let b = mk({ tx: [...base, pagoFijo(18900)], al })
    expect(b.porAsignar).toBe(1000000 - 18900)
    expect(b.apartadoFijos).toBe(0)
    expect(b.fixed[0].status).toBe('pagado')
    expect(b.fixed[0].paid).toBe(18900)
    b = mk({ tx: [...base, pagoFijo(15000)], al })
    expect(b.porAsignar).toBe(1000000 - 15000)
  })

  it('colchón y abono salen de Por asignar', () => {
    const b = mk({ tx: [...base, abono(200000)], al: [alloc('colchon', null, 50000)] })
    expect(b.porAsignar).toBe(1000000 - 250000)
    expect(b.colchon).toBe(50000)
  })

  it('borrar un ingreso ya repartido deja Por asignar negativo', () => {
    const b = mk({ tx: [], al: [alloc('categoria', 'comida', 500000)] })
    expect(b.porAsignar).toBe(-500000)
  })

  it('ver mes pasado', () => {
    const tx = [...base, gasto(50000, '2026-11-05')]
    const al = [alloc('categoria', 'comida', 80000, NOV), alloc('categoria', 'comida', 300000)]
    const today = mk({ tx, al })
    const b = mk({ tx, al, view: '2026-11-05' })
    expect(b.period.start).toBe(NOV)
    expect(b.categories[0]).toMatchObject({ assigned: 80000, spent: 50000, remaining: 30000 })
    expect(b.disponible).toBe(30000)
    expect(b.porAsignar).toBe(today.porAsignar)
  })

  it('estados parcial, sin apartar y vencido; archivadas y libreRatio', () => {
    expect(mk().fixed[0]).toMatchObject({ status: 'sin_apartar', dueDate: '2026-12-05', isDue: true })
    expect(mk({ al: [alloc('fijo', 'spotify', 100)] }).fixed[0].status).toBe('parcial')
    const arch = { ...ocio, archived: true }
    const b = computeBudget({ transactions: [gasto(1000, '2026-12-03', 'ocio')], allocations: [], categories: [comida, arch], fixedPayments: [], today: '2026-12-10', monthStartDay: 1 })
    expect(b.categories.map((c) => c.categoryId)).toEqual(['comida', 'ocio'])
    expect(b.libreRatio).toBe(0)
    const c = mk({ tx: [...base, gasto(100000)], al: [alloc('categoria', 'comida', 400000)] })
    // libre 600.000 frente a 300.000 que quedan en el tope de Comida
    expect(c.libreRatio).toBeCloseTo(600000 / 900000)
  })

  it('un ingreso con fecha futura no cuenta en Por asignar hasta su fecha', () => {
    expect(mk({ tx: [...base, ingreso(500000, '2026-12-20')] }).porAsignar).toBe(1000000)
    expect(mk({ tx: [...base, ingreso(500000, '2026-12-10')] }).porAsignar).toBe(1500000)
  })

  it('en un mes pasado solo aparecen los fijos apartados o pagados en ese mes', () => {
    const gym: FixedPayment = { ...spotify, id: 'gym', name: 'Gym' }
    const b = computeBudget({
      transactions: base,
      allocations: [alloc('fijo', 'spotify', 16900, NOV)],
      categories: [comida, ocio],
      fixedPayments: [spotify, gym],
      today: '2026-12-10',
      monthStartDay: 1,
      viewDate: '2026-11-05',
    })
    expect(b.fixed.map((f) => f.fixedPaymentId)).toEqual(['spotify'])
    // el mes actual sigue mostrando todos los activos
    expect(mk().fixed).toHaveLength(1)
    const cur = computeBudget({ transactions: [], allocations: [], categories: [], fixedPayments: [spotify, gym], today: '2026-12-10', monthStartDay: 1 })
    expect(cur.fixed).toHaveLength(2)
  })

  describe('topes por categoría', () => {
    const salud: Category = { id: 'salud', name: 'Salud', icon: 'x', color: '#000', sortOrder: 3, archived: false }
    const run = (tx: Transaction[], al: Allocation[]) =>
      computeBudget({ transactions: [ingreso(955000), ...tx], allocations: al, categories: [comida, ocio, salud], fixedPayments: [], today: '2026-12-10', monthStartDay: 1 })
    const tope = [alloc('categoria', 'salud', 500000)]

    it('fijar un tope de 500.000 con 955.000 deja 455.000 libres y 500.000 en topes', () => {
      const b = run([], tope)
      expect(b.porAsignar).toBe(455000)
      expect(b.enTopes).toBe(500000)
    })

    it('gastar dentro del tope no cambia lo libre, solo lo que queda en el tope', () => {
      const b = run([gasto(100000, '2026-12-05', 'salud')], tope)
      expect(b.porAsignar).toBe(455000)
      expect(b.enTopes).toBe(400000)
    })

    it('gastar en una categoría sin tope sale de lo libre', () => {
      expect(run([gasto(50000, '2026-12-05', 'comida')], tope).porAsignar).toBe(405000)
    })

    it('pasarse del tope descuenta el exceso de lo libre y el tope queda en 0', () => {
      const b = run([gasto(550000, '2026-12-05', 'salud')], tope)
      expect(b.porAsignar).toBe(405000)
      expect(b.enTopes).toBe(0)
      expect(b.categories.find((c) => c.categoryId === 'salud')!.status).toBe('excedido')
    })

    it('bajar el tope devuelve la diferencia a lo libre', () => {
      const b = run([gasto(100000, '2026-12-05', 'salud')], [...tope, alloc('categoria', 'salud', -300000)])
      expect(b.porAsignar).toBe(755000)
      expect(b.enTopes).toBe(100000)
    })

    it('el mes siguiente el tope vuelve a 0 y lo gastado ya no se cuenta dos veces', () => {
      const b = computeBudget({
        transactions: [ingreso(955000), gasto(100000, '2026-12-05', 'salud')],
        allocations: tope,
        categories: [salud],
        fixedPayments: [],
        today: '2027-01-10',
        monthStartDay: 1,
      })
      expect(b.porAsignar).toBe(855000)
      expect(b.enTopes).toBe(0)
    })
  })
})
