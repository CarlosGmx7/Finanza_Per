'use client'
import { useRef } from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import type { AntType, Id } from '@/domain/types'
import { useFinanceMutation } from '@/data/use-finance'
import { AntTypeChips } from './AntTypeChips'

/**
 * Interruptor "Gasto hormiga" + selector de tipo. `value` es el tipo elegido (null = sin tipo) y
 * `on` si el interruptor está encendido; apagar el interruptor limpia el tipo en quien lo usa.
 * Sin tipos creados ofrece crear los sugeridos (un toque) o ir a administrarlos.
 */
export function AntField({ types, on, value, onToggle, onChange }: { types: AntType[]; on: boolean; value: Id | null; onToggle: (on: boolean) => void; onChange: (id: Id) => void }) {
  const t = useTranslations('ants')
  const busy = useRef(false)
  const seed = useFinanceMutation<void>((repo) => repo.seedAntTypes())
  const hasTypes = types.some((a) => !a.archived)
  const noneAtAll = types.length === 0

  const doSeed = async () => {
    if (busy.current) return
    busy.current = true
    try {
      await seed.mutateAsync()
    } catch {
      // el error se muestra con seed.isError
    } finally {
      busy.current = false
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <button type="button" role="switch" aria-checked={on} onClick={() => onToggle(!on)} className="flex min-h-11 w-full items-center justify-between gap-3 text-left">
        <span className="text-sm font-medium">{t('switch')}</span>
        <span aria-hidden="true" className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${on ? 'bg-accent' : 'bg-border'}`}>
          <span className={`absolute top-0.5 size-6 rounded-full bg-white shadow transition-all ${on ? 'left-[22px]' : 'left-0.5'}`} />
        </span>
      </button>
      {on &&
        (hasTypes ? (
          <AntTypeChips types={types} value={value} onChange={onChange} />
        ) : (
          <div className="flex flex-col gap-2 rounded-xl bg-bg p-3">
            <p className="text-sm text-muted">{noneAtAll ? t('noTypes') : t('allArchived')}</p>
            <div className="flex flex-wrap items-center gap-2">
              {noneAtAll && (
                <button type="button" disabled={seed.isPending} onClick={doSeed} className="min-h-11 rounded-xl bg-accent px-4 text-sm font-semibold text-on-accent disabled:opacity-40">
                  {seed.isPending ? t('seeding') : t('seed')}
                </button>
              )}
              <Link href="/ajustes/hormiga" className="flex min-h-11 items-center px-2 text-sm font-medium text-accent-text">{t('manage')}</Link>
            </div>
            {seed.isError && <p role="alert" className="text-sm text-danger">{t('error')}</p>}
          </div>
        ))}
    </div>
  )
}
