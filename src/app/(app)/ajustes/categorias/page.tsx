'use client'
import { useRef, useState } from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { ArrowDown, ArrowUp, ChevronLeft, Plus } from 'lucide-react'
import type { Category } from '@/domain/types'
import type { New } from '@/data/repo'
import { useFinanceData, useFinanceMutation } from '@/data/use-finance'
import { CATEGORY_COLORS } from '@/ui/icons/palette'
import { Card } from '@/ui/components/Card'
import { CategoryChip } from '@/ui/components/CategoryChip'
import { ColorPicker } from '@/ui/components/ColorPicker'
import { IconPicker } from '@/ui/components/IconPicker'
import { Sheet } from '@/ui/components/Sheet'
import { PageHeader } from '@/ui/components/PageHeader'

const darkOf = (color: string) => CATEGORY_COLORS.find((x) => x.light === color)?.dark ?? color
const byOrder = (a: Category, b: Category) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name)

function CategoryForm({ initial, nextOrder, onClose }: { initial: Category | null; nextOrder: number; onClose: () => void }) {
  const t = useTranslations('categoriesPage')
  const [name, setName] = useState(initial?.name ?? '')
  const [icon, setIcon] = useState(initial?.icon ?? 'Tag')
  const [color, setColor] = useState(initial?.color ?? CATEGORY_COLORS[0].light)
  const [confirming, setConfirming] = useState(false)
  const busy = useRef(false)
  const save = useFinanceMutation((repo, c: New<Category> & { id?: string }) => repo.upsertCategory(c))
  const remove = useFinanceMutation((repo, id: string) => repo.removeCategory(id))
  const pending = save.isPending || remove.isPending
  const canSave = name.trim() !== '' && !pending

  const run = async (action: () => Promise<unknown>) => {
    if (busy.current) return
    busy.current = true
    try {
      await action()
      onClose()
    } catch {
      // el error se muestra con isError
    } finally {
      busy.current = false
    }
  }

  return (
    <Sheet title={initial ? t('editTitle') : t('newTitle')} onClose={onClose}>
      <div className="flex flex-col gap-3">
        <label className="flex flex-col gap-1 text-xs text-muted">
          {t('name')}
          <input type="text" value={name} placeholder={t('namePlaceholder')} onChange={(e) => setName(e.target.value)} className="min-h-11 rounded-xl border border-border bg-bg px-3 py-2 text-sm text-text" />
        </label>
        <div className="flex flex-col gap-1 text-xs text-muted">
          {t('icon')}
          <IconPicker value={icon} onChange={setIcon} />
        </div>
        <div className="flex flex-col gap-1 text-xs text-muted">
          {t('color')}
          <ColorPicker value={color} onChange={setColor} label={t('color')} />
        </div>

        {(save.isError || remove.isError) && <p role="alert" className="text-sm text-danger">{t('error')}</p>}

        {confirming ? (
          <div className="flex flex-col gap-2">
            <p className="text-sm font-medium">{t('deleteAsk')}</p>
            <div className="flex gap-2">
              <button type="button" onClick={() => setConfirming(false)} className="min-h-11 flex-1 rounded-xl border border-border text-sm font-medium">{t('cancel')}</button>
              <button type="button" disabled={pending} onClick={() => run(() => remove.mutateAsync(initial!.id))} className="min-h-11 flex-1 rounded-xl bg-danger text-sm font-semibold text-on-danger disabled:opacity-40">{t('deleteConfirm')}</button>
            </div>
          </div>
        ) : (
          <div className="flex gap-2">
            {initial && !initial.archived && (
              <button type="button" disabled={pending} onClick={() => setConfirming(true)} className="min-h-11 rounded-xl border border-border px-4 text-sm font-medium text-danger disabled:opacity-40">{t('delete')}</button>
            )}
            <button
              type="button"
              disabled={!canSave}
              onClick={() => canSave && run(() => save.mutateAsync({ ...(initial ? { id: initial.id } : {}), name: name.trim(), icon, color, sortOrder: initial?.sortOrder ?? nextOrder, archived: initial?.archived ?? false }))}
              className="min-h-11 flex-1 rounded-xl bg-accent text-base font-semibold text-on-accent disabled:opacity-40"
            >
              {save.isPending ? t('saving') : t('save')}
            </button>
          </div>
        )}
      </div>
    </Sheet>
  )
}

export default function CategoriasPage() {
  const t = useTranslations('categoriesPage')
  const { data } = useFinanceData()
  const [editing, setEditing] = useState<Category | 'new' | null>(null)
  const busy = useRef(false)
  const reorder = useFinanceMutation(async (repo, rows: Category[]) => {
    for (const c of rows) await repo.upsertCategory(c)
  })
  const restore = useFinanceMutation((repo, c: Category) => repo.upsertCategory({ ...c, archived: false }))
  if (!data) return null

  const active = data.categories.filter((c) => !c.archived).sort(byOrder)
  const archived = data.categories.filter((c) => c.archived).sort(byOrder)
  const nextOrder = data.categories.reduce((m, c) => Math.max(m, c.sortOrder), -1) + 1

  // Se escribe el orden final (posición = sortOrder) solo en las filas que cambian: repetirlo tras un fallo parcial es seguro.
  const move = async (index: number, delta: -1 | 1) => {
    if (busy.current) return
    const target = index + delta
    if (target < 0 || target >= active.length) return
    busy.current = true
    try {
      const next = [...active]
      ;[next[index], next[target]] = [next[target], next[index]]
      const changed = next.map((c, i) => ({ ...c, sortOrder: i })).filter((c) => data.categories.find((x) => x.id === c.id)!.sortOrder !== c.sortOrder)
      await reorder.mutateAsync(changed)
    } catch {
      // el error se muestra con reorder.isError
    } finally {
      busy.current = false
    }
  }

  const iconBtn = 'flex min-h-11 min-w-11 items-center justify-center rounded-full text-muted disabled:opacity-30'
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-4 pb-4 md:px-8">
      <PageHeader
        title={t('title')}
        back={
          <Link href="/ajustes" className="flex min-h-11 items-center gap-1 rounded-lg px-2 text-sm text-white">
            <ChevronLeft size={16} aria-hidden="true" />
            {t('back')}
            </Link>
        }
        actions={
      <button type="button" onClick={() => setEditing('new')} className="flex min-h-11 items-center gap-1 rounded-xl bg-accent px-4 text-sm font-semibold text-on-accent">
        <Plus size={16} aria-hidden="true" />
        {t('add')}
      </button>
        }
      >

      <Card>
        {reorder.isError && <p role="alert" className="text-sm text-danger">{t('error')}</p>}
        {active.length === 0 ? (
          <p className="text-sm text-muted">{t('empty')}</p>
        ) : (
          <ul className="flex flex-col gap-1">
            {active.map((c, i) => (
              <li key={c.id} data-testid={`category-${c.name}`} className="flex items-center gap-1">
                <button type="button" aria-label={t('edit', { name: c.name })} onClick={() => setEditing(c)} className="flex min-h-11 min-w-0 flex-1 items-center gap-3 text-left">
                  <CategoryChip icon={c.icon} color={c.color} darkColor={darkOf(c.color)} />
                  <span className="truncate text-sm font-medium">{c.name}</span>
                </button>
                <button type="button" aria-label={t('moveUp', { name: c.name })} disabled={i === 0 || reorder.isPending} onClick={() => move(i, -1)} className={iconBtn}>
                  <ArrowUp size={18} aria-hidden="true" />
                </button>
                <button type="button" aria-label={t('moveDown', { name: c.name })} disabled={i === active.length - 1 || reorder.isPending} onClick={() => move(i, 1)} className={iconBtn}>
                  <ArrowDown size={18} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {archived.length > 0 && (
        <section aria-labelledby="archived-title">
          <h2 id="archived-title" className="mb-2 px-1 text-sm font-semibold text-muted">{t('archived')}</h2>
          <Card>
            <ul className="flex flex-col gap-1">
              {archived.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-3">
                  <span className="min-w-0 truncate text-sm text-muted">{c.name}</span>
                  <button type="button" disabled={restore.isPending} onClick={() => restore.mutate(c)} className="min-h-11 rounded-lg px-3 text-sm font-medium text-accent-text disabled:opacity-40">{t('restore')}</button>
                </li>
              ))}
            </ul>
          </Card>
        </section>
      )}

      {editing && <CategoryForm initial={editing === 'new' ? null : editing} nextOrder={nextOrder} onClose={() => setEditing(null)} />}
      </PageHeader>
    </main>
  )
}
