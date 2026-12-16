import { expect, test, type Page } from '@playwright/test'
import { DEMO_ANT_TYPES, demoData, seedDemo } from './fixtures'
import { getPeriod, localToday } from '../src/domain/period'

const stored = (page: Page) => page.evaluate(() => JSON.parse(window.localStorage.getItem('finanza-demo')!))

async function openQuickAdd(page: Page) {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/inicio')
  await page.getByTestId('bottom-bar').getByRole('button', { name: 'Registrar' }).click()
  const dialog = page.getByRole('dialog', { name: 'Registrar' })
  await expect(dialog).toBeVisible()
  return dialog
}

test('el interruptor hormiga solo existe para gasto y exige un tipo', async ({ page }) => {
  await seedDemo(page, { antTypes: DEMO_ANT_TYPES })
  const dialog = await openQuickAdd(page)
  const sw = dialog.getByRole('switch', { name: 'Gasto hormiga' })
  await expect(sw).toHaveAttribute('aria-checked', 'false')
  await expect(dialog.getByRole('radiogroup', { name: 'Tipo de gasto hormiga' })).toHaveCount(0)

  await dialog.getByRole('button', { name: 'Ingreso', exact: true }).click()
  await expect(dialog.getByRole('switch')).toHaveCount(0)
  await dialog.getByRole('button', { name: 'Gasto', exact: true }).click()
  await expect(dialog.getByRole('switch', { name: 'Gasto hormiga' })).toHaveAttribute('aria-checked', 'false')

  for (const k of ['5', '00', '0']) await dialog.getByRole('button', { name: k, exact: true }).click()
  await dialog.getByRole('button', { name: 'Comida' }).click()
  const save = dialog.getByRole('button', { name: 'Guardar' })
  await expect(save).toBeEnabled()

  await sw.click()
  await expect(sw).toHaveAttribute('aria-checked', 'true')
  await expect(save).toBeDisabled()
  const group = dialog.getByRole('radiogroup', { name: 'Tipo de gasto hormiga' })
  await expect(group.getByRole('radio')).toHaveCount(2)
  await group.getByRole('radio', { name: 'Café' }).click()
  await expect(group.getByRole('radio', { name: 'Café' })).toHaveAttribute('aria-checked', 'true')
  await expect(save).toBeEnabled()
  await save.click()
  await expect(page.getByRole('dialog')).toHaveCount(0)

  // sigue descontando de su categoría: Comida 50.000 + 5.000
  await expect(page.getByTestId('cat-Comida')).toContainText('$ 55.000')
  await expect(page.getByTestId('por-asignar')).toHaveText(/\$\s?645\.000/)

  await page.goto('/movimientos')
  await page.getByLabel('Categoría', { exact: true }).selectOption({ label: 'Comida' })
  const ant = page.getByTestId('tx-gasto').filter({ has: page.getByRole('img', { name: 'Gasto hormiga: Café' }) })
  await expect(ant).toHaveCount(1)
  await expect(page.getByTestId('tx-gasto')).toHaveCount(2)

  // quitar el interruptor al editar: sin indicador
  await ant.click()
  const edit = page.getByRole('dialog', { name: 'Editar movimiento' })
  const editSwitch = edit.getByRole('switch', { name: 'Gasto hormiga' })
  await expect(editSwitch).toHaveAttribute('aria-checked', 'true')
  await editSwitch.click()
  await edit.getByRole('button', { name: 'Guardar' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('img', { name: /Gasto hormiga/ })).toHaveCount(0)
  // La hoja de edición no cambia el tipo de movimiento: "editar a ingreso" se cubre con el cambio de tipo en el registro rápido.
  const edited = (await stored(page)).transactions.find((t: { amount: number; kind: string }) => t.kind === 'gasto' && t.amount === 5000)
  expect(edited.antTypeId ?? null).toBeNull()
})

test('cambiar a ingreso o apagar el interruptor deja el gasto sin tipo', async ({ page }) => {
  await seedDemo(page, { antTypes: DEMO_ANT_TYPES })
  const dialog = await openQuickAdd(page)
  await dialog.getByRole('switch', { name: 'Gasto hormiga' }).click()
  await dialog.getByRole('radio', { name: 'Snacks' }).click()
  await dialog.getByRole('button', { name: 'Ingreso', exact: true }).click()
  for (const k of ['3', '00', '0']) await dialog.getByRole('button', { name: k, exact: true }).click()
  await dialog.getByRole('button', { name: 'Ingreso ocasional' }).click()
  await dialog.getByRole('button', { name: 'Guardar' }).click()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  let data = await stored(page)
  const income = data.transactions.find((t: { amount: number; kind: string }) => t.kind === 'ingreso' && t.amount === 3000)
  expect(income).toBeTruthy()
  expect('antTypeId' in income).toBe(false)

  // encender, elegir y apagar: se guarda sin tipo
  await page.getByTestId('bottom-bar').getByRole('button', { name: 'Registrar' }).click()
  const d2 = page.getByRole('dialog', { name: 'Registrar' })
  await d2.getByRole('switch', { name: 'Gasto hormiga' }).click()
  await d2.getByRole('radio', { name: 'Café' }).click()
  await d2.getByRole('switch', { name: 'Gasto hormiga' }).click()
  for (const k of ['7', '00', '0']) await d2.getByRole('button', { name: k, exact: true }).click()
  await d2.getByRole('button', { name: 'Comida' }).click()
  await d2.getByRole('button', { name: 'Guardar' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  data = await stored(page)
  const g = data.transactions.find((t: { amount: number }) => t.amount === 7000)
  expect(g.antTypeId ?? null).toBeNull()
})

test('sin tipos: sugerencia de crear tipos y el flujo sigue usable', async ({ page }) => {
  await seedDemo(page)
  const dialog = await openQuickAdd(page)
  await dialog.getByRole('switch', { name: 'Gasto hormiga' }).click()
  await expect(dialog.getByText('Aún no tienes tipos de hormiga.')).toBeVisible()
  await expect(dialog.getByRole('link', { name: 'Administrar tipos' })).toHaveAttribute('href', '/ajustes/hormiga/')
  await dialog.getByRole('button', { name: 'Crear tipos sugeridos' }).click()
  await expect(dialog.getByRole('radio', { name: 'Café' })).toBeVisible()
  expect((await stored(page)).antTypes.length).toBe(5)
})

test('un gasto hormiga con tipo archivado conserva su indicador y se puede cambiar de tipo', async ({ page }) => {
  const start = getPeriod(localToday(), 1).start
  const base = demoData()
  await seedDemo(page, {
    antTypes: [...DEMO_ANT_TYPES, { id: 'ant-old', name: 'Chicles', icon: 'Cookie', color: '#F97316', sortOrder: 2, archived: true }],
    transactions: [...base.transactions, { id: 'tx-ant', kind: 'gasto', date: start, amount: 2000, categoryId: 'cat-Comida', antTypeId: 'ant-old', note: null }],
  })
  await page.goto('/movimientos')
  await expect(page.getByRole('img', { name: 'Gasto hormiga: Chicles' })).toBeVisible()
  await page.getByTestId('tx-gasto').filter({ has: page.getByRole('img', { name: 'Gasto hormiga: Chicles' }) }).click()
  const edit = page.getByRole('dialog', { name: 'Editar movimiento' })
  const group = edit.getByRole('radiogroup', { name: 'Tipo de gasto hormiga' })
  await expect(group.getByRole('radio', { name: 'Chicles' })).toHaveAttribute('aria-checked', 'true')
  await group.getByRole('radio', { name: 'Snacks' }).click()
  await edit.getByRole('button', { name: 'Guardar' }).click()
  await expect(page.getByRole('img', { name: 'Gasto hormiga: Snacks' })).toBeVisible()
})

test('administrar tipos: crear Chicles y eliminar uno usado lo archiva', async ({ page }) => {
  const start = getPeriod(localToday(), 1).start
  const base = demoData()
  await seedDemo(page, {
    antTypes: DEMO_ANT_TYPES,
    transactions: [...base.transactions, { id: 'tx-ant', kind: 'gasto', date: start, amount: 2000, categoryId: 'cat-Comida', antTypeId: 'ant-snacks', note: null }],
  })
  await page.goto('/ajustes')
  await page.getByRole('link', { name: 'Tipos de hormiga' }).click()
  await expect(page.getByRole('heading', { name: 'Tipos de hormiga' })).toBeVisible()

  await page.getByRole('button', { name: 'Nuevo tipo' }).click()
  const form = page.getByRole('dialog', { name: 'Nuevo tipo de hormiga' })
  await form.getByLabel('Nombre').fill('Chicles')
  await form.getByRole('button', { name: 'Guardar' }).click()
  await expect(page.getByTestId('ant-Chicles')).toBeVisible()
  await page.getByRole('button', { name: 'Bajar Café' }).click()
  await expect(page.getByRole('list').first().getByRole('listitem').first()).toContainText('Snacks')

  await page.getByRole('button', { name: 'Editar Snacks' }).click()
  const edit = page.getByRole('dialog', { name: 'Editar tipo de hormiga' })
  await edit.getByRole('button', { name: 'Eliminar' }).click()
  await edit.getByRole('button', { name: 'Sí, eliminar' }).click()
  await expect(page.getByTestId('ant-Snacks')).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Archivados' })).toBeVisible()
  expect((await stored(page)).antTypes.find((a: { id: string }) => a.id === 'ant-snacks').archived).toBe(true)

  // no sale en los chips del registro rápido
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/inicio')
  await page.getByTestId('bottom-bar').getByRole('button', { name: 'Registrar' }).click()
  const dialog = page.getByRole('dialog', { name: 'Registrar' })
  await dialog.getByRole('switch', { name: 'Gasto hormiga' }).click()
  await expect(dialog.getByRole('radio', { name: 'Snacks' })).toHaveCount(0)
  await expect(dialog.getByRole('radio', { name: 'Chicles' })).toBeVisible()
})

test('editar solo monto o nota conserva el tipo archivado', async ({ page }) => {
  const start = getPeriod(localToday(), 1).start
  const base = demoData()
  await seedDemo(page, {
    antTypes: [...DEMO_ANT_TYPES, { id: 'ant-old', name: 'Chicles', icon: 'Cookie', color: '#F97316', sortOrder: 2, archived: true }],
    transactions: [...base.transactions, { id: 'tx-ant', kind: 'gasto', date: start, amount: 2000, categoryId: 'cat-Comida', antTypeId: 'ant-old', note: null }],
  })
  await page.goto('/movimientos')
  await page.getByTestId('tx-gasto').filter({ has: page.getByRole('img', { name: 'Gasto hormiga: Chicles' }) }).click()
  const edit = page.getByRole('dialog', { name: 'Editar movimiento' })
  await edit.getByLabel('Nota (opcional)').fill('dulces')
  await edit.getByRole('button', { name: 'Guardar' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('img', { name: 'Gasto hormiga: Chicles' })).toBeVisible()
  const tx = (await stored(page)).transactions.find((t: { id: string }) => t.id === 'tx-ant')
  expect(tx.antTypeId).toBe('ant-old')
  expect(tx.note).toBe('dulces')
})

test('con el interruptor encendido, Guardar y los tipos son alcanzables en 390x844', async ({ page }) => {
  await seedDemo(page, { antTypes: DEMO_ANT_TYPES })
  const dialog = await openQuickAdd(page)
  await dialog.getByRole('switch', { name: 'Gasto hormiga' }).click()
  // La hoja ya hacía scroll (max 92vh); con los tipos visibles todo sigue alcanzable.
  for (const name of ['Café', 'Guardar']) {
    const el = dialog.getByRole(name === 'Café' ? 'radio' : 'button', { name })
    await el.scrollIntoViewIfNeeded()
    await expect(el).toBeInViewport()
  }
})
