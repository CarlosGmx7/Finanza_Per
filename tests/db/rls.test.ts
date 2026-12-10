import { Client } from 'pg'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import { randomUUID } from 'node:crypto'

const db = new Client({ connectionString: process.env.DATABASE_URL })
const A = randomUUID()
const B = randomUUID()

beforeAll(async () => {
  await db.connect()
  await db.query('grant select on allowed_emails to authenticated') // Supabase default grants
  await db.query("insert into allowed_emails(email) values ('a@x.com'), ('b@x.com')")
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

describe('registro por invitación', () => {
  test('correo no invitado no puede registrarse', async () => {
    await expect(db.query("insert into auth.users(id, email) values ($1, 'intruso@x.com')", [randomUUID()]))
      .rejects.toThrow(/registro_cerrado/)
  })

  test('invitado crea cuenta y recibe perfil por defecto', async () => {
    const { rows } = await db.query('select * from profiles where user_id = $1', [A])
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({
      currency: 'COP', locale: 'es-CO', month_start_day: 1, theme: 'system',
      accent: '#10B981', debt_mode: 'seguimiento', onboarded: false,
    })
    expect(Number(rows[0].debt_suggest_pct)).toBeCloseTo(0.3)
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
        expect((await db.query('select * from allowed_emails')).rows).toHaveLength(0)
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
      expect(await fails("insert into profiles(user_id, currency) values (gen_random_uuid(), 'XXX')")).toMatch(/violates|row-level/)
      expect(await fails("update profiles set accent = 'red'")).toMatch(/accent/)
      // valid cases still work
      await db.query("insert into transactions(kind, date, amount) values ('saldo_inicial','2026-01-01',500)")
      await db.query("insert into allocations(date, period_start, bucket, amount) values ('2026-01-01','2026-01-01','colchon', -5)")
      await db.query("insert into allocations(date, period_start, bucket, bucket_id, amount) values ('2026-01-01','2026-01-01','categoria', $1, -5)", [cid])
    })
  })
})
