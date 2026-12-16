import { Client } from 'pg'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import { randomUUID } from 'node:crypto'
import { getPeriod, remapPeriodStart, shiftPeriod } from '../../src/domain/period'

const db = new Client({ connectionString: process.env.DATABASE_URL })
const A = randomUUID()
const B = randomUUID()

beforeAll(async () => {
  await db.connect()
  await db.query('insert into auth.users(id, email) values ($1, $2), ($3, $4)', [A, 'A@x.com', B, 'b@x.com'])
})
afterAll(async () => { await db.end() })

/** Runs fn as an authenticated request from `uid`; always rolls back. */
async function asUser<T>(uid: string, fn: () => Promise<T>): Promise<T> {
  await db.query('begin')
  try {
    await db.query('set local role authenticated')
    await db.query("select set_config('request.jwt.claims', json_build_object('sub', $1::text)::text, true)", [uid])
    return await fn()
  } finally {
    await db.query('rollback')
  }
}

/** Expects the statement to fail; uses a savepoint so the transaction stays usable. */
async function fails(sql: string, params: unknown[] = []): Promise<string> {
  await db.query('savepoint s')
  try {
    await db.query(sql, params)
  } catch (e) {
    await db.query('rollback to savepoint s')
    return (e as Error).message
  }
  throw new Error('expected failure: ' + sql)
}

describe('registro abierto', () => {
  test('cualquier correo puede registrarse y la lista de invitados ya no existe', async () => {
    const id = randomUUID()
    await db.query("insert into auth.users(id, email) values ($1, 'nuevo@x.com')", [id])
    try {
      expect((await db.query('select 1 from profiles where user_id = $1', [id])).rows).toHaveLength(1)
      expect((await db.query("select to_regclass('public.allowed_emails') as t")).rows[0].t).toBeNull()
    } finally {
      await db.query('delete from auth.users where id = $1', [id])
    }
  })

  test('el nuevo usuario crea cuenta y recibe perfil por defecto', async () => {
    const { rows } = await db.query('select * from profiles where user_id = $1', [A])
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({
      currency: 'COP', locale: 'es-CO', month_start_day: 1, theme: 'system',
      accent: '#10B981', accent_dark: '#4DA8FF', debt_mode: 'seguimiento', onboarded: false,
    })
    expect(Number(rows[0].debt_suggest_pct)).toBeCloseTo(0.3)
  })

  test('una categoría nueva no es gasto fijo por defecto', async () => {
    const { rows } = await db.query("insert into categories(user_id, name, icon, color) values ($1, 'Arriendo', 'x', '#fff') returning fixed", [A])
    expect(rows[0].fixed).toBe(false)
    await db.query("delete from categories where user_id = $1 and name = 'Arriendo'", [A])
  })
})

describe('aislamiento entre usuarios', () => {
  test('un usuario no ve ni modifica datos de otro', async () => {
    const cat = await asUser(A, async () => {
      const c = await db.query("insert into categories(name, icon, color) values ('Mercado','shopping-cart','#fff') returning id")
      await db.query(
        "insert into transactions(kind, date, amount, category_id) values ('gasto', '2026-01-05', 1000, $1)", [c.rows[0].id])
      return c.rows[0].id as string
    })
    // commit data for A so B can try to reach it
    await db.query("insert into categories(id, user_id, name, icon, color) values ($1, $2, 'Mercado','x','#fff')", [cat, A])
    await db.query("insert into transactions(user_id, kind, date, amount, category_id) values ($1,'gasto','2026-01-05',1000,$2)", [A, cat])
    try {
      await asUser(B, async () => {
        expect((await db.query('select * from categories')).rows).toHaveLength(0)
        expect((await db.query('select * from transactions')).rows).toHaveLength(0)
        expect((await db.query("update categories set name = 'x' where id = $1", [cat])).rowCount).toBe(0)
        expect((await db.query('delete from categories where id = $1', [cat])).rowCount).toBe(0)
        expect((await db.query("update transactions set amount = 1 where category_id = $1", [cat])).rowCount).toBe(0)
        expect((await db.query('delete from transactions where category_id = $1', [cat])).rowCount).toBe(0)
        const msg = await fails("insert into categories(user_id, name, icon, color) values ($1, 'Hack','x','#fff')", [A])
        expect(msg).toMatch(/row-level security/)
        expect((await db.query('select * from profiles')).rows.map(r => r.user_id)).toEqual([B])
      })
      await asUser(A, async () => {
        expect((await db.query('select * from categories')).rows).toHaveLength(1)
        expect((await db.query('select * from transactions')).rows).toHaveLength(1)
      })
    } finally {
      await db.query('delete from transactions where user_id = $1', [A])
      await db.query('delete from categories where user_id = $1', [A])
    }
  })
})

describe('claves foráneas por usuario', () => {
  test('B no puede referenciar la categoría de A', async () => {
    const cat = randomUUID()
    await db.query("insert into categories(id, user_id, name, icon, color) values ($1, $2, 'C','x','#fff')", [cat, A])
    try {
      await asUser(B, async () => {
        expect(await fails("insert into transactions(kind, date, amount, category_id) values ('gasto','2026-01-01',100,$1)", [cat]))
          .toMatch(/foreign key/)
      })
    } finally {
      await db.query('delete from categories where id = $1', [cat])
    }
  })
})

describe('tipos de gasto hormiga', () => {
  test('RLS: otro usuario no ve ni inserta con user ajeno', async () => {
    const at = randomUUID()
    await db.query("insert into ant_types(id, user_id, name, icon, color) values ($1, $2, 'Café','Coffee','#fff')", [at, A])
    try {
      await asUser(B, async () => {
        expect((await db.query('select * from ant_types')).rows).toHaveLength(0)
        expect((await db.query("update ant_types set name = 'x' where id = $1", [at])).rowCount).toBe(0)
        expect((await db.query('delete from ant_types where id = $1', [at])).rowCount).toBe(0)
        expect(await fails("insert into ant_types(user_id, name, icon, color) values ($1, 'Hack','x','#fff')", [A])).toMatch(/row-level security/)
      })
      await asUser(A, async () => {
        expect((await db.query('select * from ant_types')).rows).toHaveLength(1)
      })
    } finally {
      await db.query('delete from ant_types where user_id in ($1, $2)', [A, B])
    }
  })

  test('FK compuesta: B no puede apuntar al tipo de A', async () => {
    const at = randomUUID()
    const cat = randomUUID()
    await db.query("insert into ant_types(id, user_id, name, icon, color) values ($1, $2, 'Café','Coffee','#fff')", [at, A])
    await db.query("insert into categories(id, user_id, name, icon, color) values ($1, $2, 'C','x','#fff')", [cat, B])
    try {
      await asUser(B, async () => {
        expect(await fails("insert into transactions(kind, date, amount, category_id, ant_type_id) values ('gasto','2026-01-01',100,$1,$2)", [cat, at]))
          .toMatch(/foreign key/)
      })
    } finally {
      await db.query('delete from categories where id = $1', [cat])
      await db.query('delete from ant_types where id = $1', [at])
    }
  })

  test('ant_type_id solo en gastos; el propio dueño sí puede usarlo', async () => {
    await asUser(A, async () => {
      const cid = (await db.query("insert into categories(name, icon, color) values ('C','x','#fff') returning id")).rows[0].id
      const tid = (await db.query("insert into ant_types(name, icon, color) values ('Café','Coffee','#fff') returning id")).rows[0].id
      await db.query("insert into transactions(kind, date, amount, category_id, ant_type_id) values ('gasto','2026-01-01',100,$1,$2)", [cid, tid])
      const it = (await db.query("insert into income_types(name) values ('Salario') returning id")).rows[0].id
      expect(await fails("insert into transactions(kind, date, amount, income_type_id, ant_type_id) values ('ingreso','2026-01-01',100,$1,$2)", [it, tid]))
        .toMatch(/violates/)
      expect(await fails('delete from ant_types where id = $1', [tid])).toMatch(/foreign key/)
    })
  })
})

describe('checks', () => {
  test('checks de montos y tipos', async () => {
    await asUser(A, async () => {
      expect(await fails('update profiles set month_start_day = 31')).toMatch(/month_start_day/)
      const c = await db.query("insert into categories(name, icon, color) values ('C','x','#fff') returning id")
      const cid = c.rows[0].id
      expect(await fails("insert into transactions(kind, date, amount) values ('gasto','2026-01-01',100)")).toMatch(/violates check/)
      expect(await fails("insert into transactions(kind, date, amount, category_id) values ('gasto','2026-01-01',0,$1)", [cid])).toMatch(/violates check/)
      expect(await fails("insert into transactions(kind, date, amount) values ('ingreso','2026-01-01',100)")).toMatch(/violates check/)
      expect(await fails("insert into transactions(kind, date, amount) values ('abono','2026-01-01',100)")).toMatch(/violates check/)
      expect(await fails("insert into allocations(date, period_start, bucket, amount) values ('2026-01-01','2026-01-01','categoria', 5)")).toMatch(/violates check/)
      expect(await fails("insert into fixed_payments(name, amount, day_of_month, category_id) values ('Renta', 0, 5, $1)", [cid])).toMatch(/violates check/)
      expect(await fails("insert into fixed_payments(name, amount, day_of_month, category_id) values ('Renta', 100, 32, $1)", [cid])).toMatch(/violates check/)
      const fp = await db.query("insert into fixed_payments(name, amount, day_of_month, category_id) values ('Renta', 100, 5, $1) returning id", [cid])
      const pf = "insert into transactions(kind, date, amount, fixed_payment_id, period_start, interest, principal) values ('pago_fijo','2026-01-05',100,$1,'2026-01-01',$2,$3)"
      expect(await fails(pf, [fp.rows[0].id, null, 50])).toMatch(/violates check/)
      expect(await fails(pf, [fp.rows[0].id, 80, 50])).toMatch(/violates check/)
      expect(await fails(pf, [fp.rows[0].id, -1, 50])).toMatch(/violates check/)
      await db.query(pf, [fp.rows[0].id, 30, 70])
      expect(await fails("update profiles set currency = 'XXX'")).toMatch(/profiles_currency_check/)
      expect(await fails("update profiles set accent = 'red'")).toMatch(/accent/)
      // valid cases still work
      await db.query("insert into transactions(kind, date, amount) values ('saldo_inicial','2026-01-01',500)")
      await db.query("insert into allocations(date, period_start, bucket, amount) values ('2026-01-01','2026-01-01','colchon', -5)")
      await db.query("insert into allocations(date, period_start, bucket, bucket_id, amount) values ('2026-01-01','2026-01-01','categoria', $1, -5)", [cid])
    })
  })
})

describe('change_month_start_day', () => {
  const TODAY = '2026-12-10'
  const fmt = (r: { period_start: Date | string }) => {
    const v = r.period_start
    return typeof v === 'string' ? v : `${v.getFullYear()}-${String(v.getMonth() + 1).padStart(2, '0')}-${String(v.getDate()).padStart(2, '0')}`
  }

  test('remap_period_start sigue la misma regla que remapPeriodStart', async () => {
    const cases: [string, number, number, string][] = []
    for (const today of ['2026-01-03', '2026-02-20', '2026-12-10', '2027-01-05']) {
      for (const [o, n] of [[1, 15], [1, 16], [15, 1], [28, 1], [1, 28], [10, 3], [5, 5]]) {
        let p = shiftPeriod(getPeriod(today, o), o, -14)
        for (let i = 0; i < 16; i++, p = shiftPeriod(p, o, 1)) cases.push([p.start, o, n, today])
      }
      cases.push(['2026-11-07', 1, 15, today]) // no es inicio de un periodo viejo
    }
    const { rows } = await db.query(
      `select to_char(public.remap_period_start(c.s::date, c.o::int, c.n::int, c.t::date), 'YYYY-MM-DD') as r
       from unnest($1::text[], $2::int[], $3::int[], $4::text[]) with ordinality as c(s, o, n, t, i) order by c.i`,
      [cases.map((c) => c[0]), cases.map((c) => c[1]), cases.map((c) => c[2]), cases.map((c) => c[3])],
    )
    expect(rows.map((r) => r.r)).toEqual(cases.map(([s, o, n, t]) => remapPeriodStart(s, o, n, t)))
  })

  async function seed() {
    for (const u of [A, B]) {
      const cat = (await db.query("insert into categories(user_id, name, icon, color) values ($1, 'C','x','#fff') returning id", [u])).rows[0].id
      const fp = (await db.query("insert into fixed_payments(user_id, name, amount, day_of_month, category_id) values ($1, 'Luz', 100, 20, $2) returning id", [u, cat])).rows[0].id
      await db.query(
        `insert into allocations(user_id, date, period_start, bucket, bucket_id, amount) values
         ($1, '2026-12-01', '2026-12-01', 'categoria', $2, 300), ($1, '2026-11-01', '2026-11-01', 'categoria', $2, 200),
         ($1, '2026-12-01', '2026-12-01', 'fijo', $3, 100), ($1, '2026-12-01', '2026-12-01', 'colchon', null, 50)`,
        [u, cat, fp],
      )
      await db.query(
        `insert into transactions(user_id, kind, date, amount, fixed_payment_id, period_start, interest, principal)
         values ($1, 'pago_fijo', '2026-11-20', 100, $2, '2026-11-01', 0, 0)`,
        [u, fp],
      )
      await db.query("insert into transactions(user_id, kind, date, amount) values ($1, 'saldo_inicial', '2026-11-01', 1000)", [u])
    }
  }
  async function cleanup() {
    for (const t of ['allocations', 'transactions', 'fixed_payments', 'categories', 'ant_types']) await db.query(`delete from ${t} where user_id in ($1, $2)`, [A, B])
    await db.query('update profiles set month_start_day = 1 where user_id in ($1, $2)', [A, B])
  }
  const snapshot = async (uid: string) => ({
    day: (await db.query('select month_start_day from profiles where user_id = $1', [uid])).rows[0].month_start_day,
    alloc: (await db.query('select id, period_start from allocations where user_id = $1 order by id', [uid])).rows.map((r) => `${r.id}:${fmt(r)}`),
    tx: (await db.query('select id, period_start, date from transactions where user_id = $1 order by id', [uid])).rows.map((r) => `${r.id}:${r.period_start ? fmt(r) : '-'}`),
  })

  test('reescribe solo las filas de quien llama, en el periodo que les corresponde', async () => {
    await seed()
    try {
      const otherBefore = await snapshot(B)
      const after = await asUser(A, async () => {
        await db.query('select public.change_month_start_day($1, $2)', [15, TODAY])
        return {
          day: (await db.query('select month_start_day from profiles')).rows[0].month_start_day,
          alloc: (await db.query("select bucket, to_char(period_start, 'YYYY-MM-DD') as p, amount from allocations order by bucket, amount")).rows,
          tx: (await db.query("select kind, to_char(period_start, 'YYYY-MM-DD') as p from transactions order by kind")).rows,
          other: await (async () => {
            await db.query('reset role')
            return snapshot(B)
          })(),
        }
      })
      expect(after.day).toBe(15)
      expect(after.alloc).toEqual([
        { bucket: 'categoria', p: '2026-10-15', amount: '200' },
        { bucket: 'categoria', p: '2026-11-15', amount: '300' },
        { bucket: 'colchon', p: '2026-11-15', amount: '50' },
        { bucket: 'fijo', p: '2026-11-15', amount: '100' },
      ])
      expect(after.tx).toEqual([{ kind: 'pago_fijo', p: '2026-10-15' }, { kind: 'saldo_inicial', p: null }])
      expect(after.other).toEqual(otherBefore)
    } finally {
      await cleanup()
    }
  })

  /**
   * Llama a la función como `uid` en autocommit (fuera de asUser, que siempre hace rollback): lo que escriba queda
   * guardado, así que comparar antes/después sí prueba que un fallo no deja nada a medias. Devuelve el error o null.
   */
  async function callCommitted(uid: string, newDay: number): Promise<string | null> {
    await db.query('set role authenticated')
    await db.query("select set_config('request.jwt.claims', json_build_object('sub', $1::text)::text, false)", [uid])
    try {
      await db.query('select public.change_month_start_day($1, $2)', [newDay, TODAY])
      return null
    } catch (e) {
      return (e as Error).message
    } finally {
      await db.query('reset role')
      await db.query("select set_config('request.jwt.claims', '', false)")
    }
  }

  test('mismo día no cambia nada; día 29 falla y no cambia nada (con commit)', async () => {
    await seed()
    try {
      const before = await snapshot(A)
      expect(await callCommitted(A, 1)).toBeNull()
      expect(await snapshot(A)).toEqual(before)
      expect(await callCommitted(A, 29)).toMatch(/month_start_day/)
      expect(await snapshot(A)).toEqual(before)
    } finally {
      await cleanup()
    }
  })

  test('todo o nada: si falla en el último paso no queda nada reescrito; sin el fallo, el cambio se guarda', async () => {
    await seed()
    // Falla al reescribir los pagos fijos, el último paso: el perfil y las asignaciones ya se reescribieron.
    await db.query(`create function public.boom_test() returns trigger language plpgsql as $$ begin raise exception 'boom'; end $$`)
    await db.query('create trigger boom before update on transactions for each row execute function public.boom_test()')
    try {
      const before = await snapshot(A)
      expect(await callCommitted(A, 15)).toMatch(/boom/)
      expect(await snapshot(A)).toEqual(before)
      // contraprueba con el mismo arnés: sin el trigger, el cambio queda guardado
      await db.query('drop trigger boom on transactions')
      expect(await callCommitted(A, 15)).toBeNull()
      const after = await snapshot(A)
      expect(after.day).toBe(15)
      expect(after.alloc).not.toEqual(before.alloc)
      expect(after.tx).not.toEqual(before.tx)
    } finally {
      await db.query('drop trigger if exists boom on transactions')
      await db.query('drop function public.boom_test()')
      await cleanup()
    }
  })

  test('una llave de periodo que no usa el día de inicio del perfil se rechaza (cliente desactualizado)', async () => {
    const cat = (await db.query("insert into categories(user_id, name, icon, color) values ($1, 'C','x','#fff') returning id", [A])).rows[0].id
    const fp = (await db.query("insert into fixed_payments(user_id, name, amount, day_of_month, category_id) values ($1, 'Luz', 100, 20, $2) returning id", [A, cat])).rows[0].id
    const alloc = "insert into allocations(date, period_start, bucket, bucket_id, amount) values ('2026-12-01', $1, 'categoria', $2, 10)"
    const pf = "insert into transactions(kind, date, amount, fixed_payment_id, period_start, interest, principal) values ('pago_fijo', '2026-12-20', 100, $1, $2, 0, 0)"
    try {
      await asUser(A, async () => {
        expect(await fails(alloc, ['2026-11-15', cat])).toMatch(/period_start/)
        expect(await fails(pf, [fp, '2026-11-15'])).toMatch(/period_start/)
        await db.query(alloc, ['2026-12-01', cat])
        const ok = (await db.query(pf + ' returning id', [fp, '2026-12-01'])).rows[0].id
        expect(await fails("update allocations set period_start = '2026-11-15'")).toMatch(/period_start/)
        expect(await fails("update transactions set period_start = '2026-11-15' where id = $1", [ok])).toMatch(/period_start/)
        // los otros movimientos no llevan llave de periodo y no se revisan
        await db.query("insert into transactions(kind, date, amount) values ('saldo_inicial', '2026-12-03', 5)")
        // tras cambiar el día, la llave vieja se rechaza y la nueva se acepta
        await db.query('select public.change_month_start_day($1, $2)', [15, TODAY])
        expect(await fails(alloc, ['2026-12-01', cat])).toMatch(/period_start/)
        await db.query(alloc, ['2026-11-15', cat])
      })
    } finally {
      await cleanup()
    }
  })

  test('anon no puede llamarla', async () => {
    await db.query('begin')
    try {
      await db.query('set local role anon')
      expect(await fails('select public.change_month_start_day($1, $2)', [15, TODAY])).toMatch(/permission denied/)
    } finally {
      await db.query('rollback')
    }
  })
})
