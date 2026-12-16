'use client'
import { useState } from 'react'
import Link from 'next/link'
import { useLocale, useTranslations } from 'next-intl'
import { ChevronDown, Settings } from 'lucide-react'
import { getPeriod, localToday, shiftPeriod } from '@/domain/period'
import type { Category, ISODate } from '@/domain/types'
import { useBudget, useFinanceData, useFinanceMutation } from '@/data/use-finance'
import { CATEGORY_COLORS } from '@/ui/icons/palette'
import { Card } from '@/ui/components/Card'
import { ProgressBar } from '@/ui/components/ProgressBar'
import { FreeRing } from '@/ui/components/FreeRing'
import { PageHeader } from '@/ui/components/PageHeader'
import { MoneyText } from '@/ui/components/MoneyText'
import { CategoryChip } from '@/ui/components/CategoryChip'
import { MonthSelector } from '@/ui/components/MonthSelector'
import { useDistribute } from '../distribute-context'
import { CapSheet } from './cap-sheet'
import { PayFixedSheet } from './pay-fixed-sheet'

// "Mantener" en un gasto fijo cumplido: no se vuelve a preguntar en ese mes.
const keptKey = (categoryId: string, periodStart: ISODate) => `finanza-fixed-kept:${categoryId}:${periodStart}`
const isKept = (categoryId: string, periodStart: ISODate) => {
  try {
    return window.localStorage.getItem(keptKey(categoryId, periodStart)) === '1'
  } catch {
    return false
  }
}

function dayLabel(date: ISODate, lang: string): string {
  const [y, m, d] = date.split('-').map(Number)
  return new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, d))).replace('.', '')
}

export default function InicioPage() {
  const t = useTranslations('home')
  const lang = useLocale()
  const distribute = useDistribute()
  const { data } = useFinanceData()
  const [offset, setOffset] = useState(0)
  const [editingCap, setEditingCap] = useState<string | null>(null)
  const [paying, setPaying] = useState<string | null>(null)
  const [subsOpen, setSubsOpen] = useState(false)
  const [, setKeptTick] = useState(0)
  const unfix = useFinanceMutation((repo, c: Category) => repo.upsertCategory({ ...c, fixed: false }))
  const monthStartDay = data?.profile.monthStartDay ?? 1
  const viewDate = offset === 0 ? undefined : shiftPeriod(getPeriod(localToday(), monthStartDay), monthStartDay, offset).start
  const budget = useBudget(viewDate)
  if (!data || !budget) return null

  const { displayName } = data.profile
  const catById = new Map(data.categories.map((c) => [c.id, c]))
  const fixedById = new Map(data.fixedPayments.map((f) => [f.id, f]))
  const isSub = (id: string) => !!fixedById.get(id)?.subscription
  const upcoming = budget.fixed.filter((f) => f.status !== 'pagado' && !isSub(f.fixedPaymentId))
  // Suscripciones del mes (pagadas y pendientes), agrupadas en un botón desplegable.
  const subs = budget.fixed.filter((f) => isSub(f.fixedPaymentId))
  const subsPending = subs.filter((f) => f.status !== 'pagado')
  const subsPendingTotal = subsPending.reduce((sum, f) => sum + f.amount, 0)
  const fixedRow = (f: (typeof budget.fixed)[number]) => {
    const name = fixedById.get(f.fixedPaymentId)?.name
    return (
      <button key={f.fixedPaymentId} type="button" data-testid={`fixed-${name}`} aria-label={t('payFixed', { name: name ?? '' })} onClick={() => setPaying(f.fixedPaymentId)} className="flex min-h-11 items-center justify-between gap-3 text-left">
        <span className="min-w-0">
          <span className="block truncate text-sm font-medium">{name}</span>
          <span className="block text-xs text-muted">{t('dueOn', { date: dayLabel(f.dueDate, lang) })}</span>
        </span>
        <span className="flex shrink-0 items-center gap-2">
          {f.isDue && <span className="rounded-full bg-warn/15 px-2 py-0.5 text-xs font-medium text-warn">{t('dueBadge')}</span>}
          <MoneyText amount={f.amount} className="text-sm font-medium" />
        </span>
      </button>
    )
  }
  const isEmpty = !budget.categories.some((l) => l.assigned > 0 || l.spent > 0)
  const canDistribute = budget.porAsignar > 0
  const freePct = Math.round(budget.libreRatio * 100)

  const distributeButton = (
    <button type="button" onClick={() => distribute.open()} className="min-h-11 rounded-full bg-accent px-5 text-sm font-semibold text-on-accent">
      {t('distribute')}
    </button>
  )

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-4 pb-4 md:px-8">
      <PageHeader
        title={t('greeting', { name: displayName })}
        actions={
          <>
            <MonthSelector start={budget.period.start} onShift={(d) => setOffset((o) => o + d)} onBand />
            <Link href="/ajustes" aria-label={t('settings')} className="ml-1 flex size-11 items-center justify-center rounded-full text-white/85 md:hidden">
              <Settings size={20} aria-hidden="true" />
            </Link>
          </>
        }
      >
      <Card raised>
        <div className="flex items-center gap-4">
          <FreeRing ratio={budget.libreRatio} label={t('freePct', { pct: freePct })} />
          <div className="min-w-0">
            <p className="text-sm text-muted">{t('available')}</p>
            <p className="text-4xl font-semibold">
              <MoneyText amount={budget.porAsignar} negativeRed data-testid="por-asignar" />
            </p>
            {budget.comprometido > 0 && (
              <p className="text-sm text-muted">
                {t('afterFixed')}{' '}
                <MoneyText amount={budget.trasFijos} negativeRed className="font-semibold text-text" data-testid="tras-fijos" />
              </p>
            )}
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-accent/10 p-3">
          <p className="text-sm">
            <span className="text-text">{t('spentMonth')}</span>{' '}
            <MoneyText amount={budget.gastadoPeriodo} className="font-semibold" data-testid="gastado-mes" />
          </p>
          {canDistribute && !isEmpty && distributeButton}
        </div>
      </Card>

      {isEmpty ? (
        <Card className="flex flex-col items-center gap-3 py-10 text-center">
          <p className="text-lg font-semibold">{t('emptyTitle')}</p>
          <p className="max-w-sm text-sm text-muted">{canDistribute ? t('emptyBody') : t('emptyBodyNoFunds')}</p>
          {canDistribute && distributeButton}
        </Card>
      ) : null}

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        {budget.categories.length > 0 && (
          <section aria-labelledby="cats-title">
            <h2 id="cats-title" className="mb-2 px-1 text-sm font-semibold text-muted">{t('categories')}</h2>
            <Card className="flex flex-col gap-4">
              {budget.categories.map((l) => {
                const c = catById.get(l.categoryId)
                if (!c) return null
                const dark = CATEGORY_COLORS.find((x) => x.light === c.color)?.dark ?? c.color
                const ratio = l.assigned > 0 ? l.spent / l.assigned : l.spent > 0 ? 1 : 0
                return (
                  <div key={l.categoryId} data-testid={`cat-${c.name}`} className="flex items-center gap-3">
                    <CategoryChip icon={c.icon} color={c.color} darkColor={dark} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex min-w-0 items-center gap-2">
                          <span className="truncate text-sm font-medium">{c.name}</span>
                          {c.fixed && <span className="shrink-0 rounded-full bg-accent/15 px-2 py-0.5 text-xs font-medium text-accent-text">{t('fixedBadge')}</span>}
                        </span>
                        {offset === 0 && (
                          <button type="button" aria-label={t('editCap', { name: c.name })} onClick={() => setEditingCap(c.id)} className="-my-1 flex min-h-11 shrink-0 items-center rounded-lg px-2 text-sm font-medium text-accent-text">
                            {t('move')}
                          </button>
                        )}
                      </div>
                      {offset === 0 && c.fixed && l.assigned > 0 && l.spent >= l.assigned && !isKept(c.id, budget.period.start) && (
                        <div data-testid="fixed-done" className="mb-2 flex flex-wrap items-center gap-2 rounded-xl bg-accent/10 p-2 text-sm">
                          <span className="min-w-0 flex-1">{t('fixedDone')}</span>
                          <button type="button" disabled={unfix.isPending} onClick={() => unfix.mutate(c)} className="min-h-11 rounded-lg px-3 font-medium text-accent-text disabled:opacity-40">
                            {t('fixedRemove')}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              try {
                                window.localStorage.setItem(keptKey(c.id, budget.period.start), '1')
                              } catch {
                                // sin almacenamiento solo se oculta hasta recargar
                              }
                              setKeptTick((n) => n + 1)
                            }}
                            className="min-h-11 rounded-lg px-3 font-medium text-muted"
                          >
                            {t('fixedKeep')}
                          </button>
                        </div>
                      )}
                      <ProgressBar value={ratio} status={l.status} label={c.name} color={c.color} darkColor={dark} />
                      <p className="num mt-1 text-xs text-muted">
                        {l.assigned === 0 && l.spent === 0
                          ? t('noCap')
                          : t.rich('spentOf', {
                              spent: () => <MoneyText amount={l.spent} />,
                              assigned: () => <MoneyText amount={l.assigned} />,
                            })}
                      </p>
                    </div>
                  </div>
                )
              })}
            </Card>
          </section>
        )}

        <section aria-labelledby="fixed-title" className={isEmpty ? 'lg:col-span-2' : ''}>
          <h2 id="fixed-title" className="mb-2 px-1 text-sm font-semibold text-muted">{t('upcoming')}</h2>
          <Card className="flex flex-col gap-3">
            {upcoming.length === 0 && subs.length === 0 ? (
              <p className="text-sm text-muted">{t('upcomingEmpty')}</p>
            ) : (
              upcoming.map(fixedRow)
            )}
            {subs.length > 0 && (
              <div className="flex flex-col gap-3 border-t border-border pt-3 first:border-t-0 first:pt-0">
                <button type="button" aria-expanded={subsOpen} aria-controls="subs-list" onClick={() => setSubsOpen((o) => !o)} className="flex min-h-11 items-center justify-between gap-3 text-left">
                  <span className="min-w-0">
                    <span className="block text-sm font-medium">{t('subscriptions')}</span>
                    <span className="block text-xs text-muted">
                      {t.rich('subscriptionsSummary', { count: subsPending.length, amount: () => <MoneyText amount={subsPendingTotal} /> })}
                    </span>
                  </span>
                  <ChevronDown size={18} aria-hidden="true" className={`shrink-0 text-muted transition-transform ${subsOpen ? 'rotate-180' : ''}`} />
                </button>
                {subsOpen && (
                  <div id="subs-list" className="flex flex-col gap-3 pl-3">
                    {subs.map((f) =>
                      f.status === 'pagado' ? (
                        <div key={f.fixedPaymentId} data-testid={`fixed-${fixedById.get(f.fixedPaymentId)?.name}`} className="flex min-h-11 items-center justify-between gap-3 text-muted">
                          <span className="truncate text-sm">{fixedById.get(f.fixedPaymentId)?.name}</span>
                          <span className="rounded-full bg-accent/15 px-2 py-0.5 text-xs font-medium text-accent-text">{t('paid')}</span>
                        </div>
                      ) : (
                        fixedRow(f)
                      ),
                    )}
                    <Link href="/ajustes/pagos-fijos" className="flex min-h-11 items-center text-sm font-medium text-accent-text">
                      {t('addSubscription')}
                    </Link>
                  </div>
                )}
              </div>
            )}
          </Card>
        </section>
      </div>
      </PageHeader>
      {paying && fixedById.get(paying) && <PayFixedSheet fixed={fixedById.get(paying)!} periodStart={budget.period.start} onClose={() => setPaying(null)} />}
      {editingCap && <CapSheet categoryId={editingCap} onClose={() => setEditingCap(null)} />}
    </main>
  )
}
