'use client'
import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { ChevronDown, Plus } from 'lucide-react'
import { FixedForm } from '../../fixed-form'
import type { FixedPayment } from '@/domain/types'
import { useFinanceData, useFinanceMutation } from '@/data/use-finance'
import { Card } from '@/ui/components/Card'
import { MoneyText } from '@/ui/components/MoneyText'
import { PageHeader } from '@/ui/components/PageHeader'

export default function PagosFijosPage() {
  const t = useTranslations('fixedPayments')
  const { data } = useFinanceData()
  const [editing, setEditing] = useState<FixedPayment | 'new' | null>(null)
  const [showInactive, setShowInactive] = useState(false)
  const reactivate = useFinanceMutation((repo, f: FixedPayment) => repo.upsertFixedPayment({ ...f, active: true }))
  if (!data) return null

  const active = data.fixedPayments.filter((f) => f.active)
  const inactive = data.fixedPayments.filter((f) => !f.active)
  const row = (f: FixedPayment, button: React.ReactNode) => (
    <li key={f.id} data-testid={`fixedpay-${f.name}`} className="flex items-center justify-between gap-3">
      {button}
    </li>
  )

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-4 pb-4 md:px-8">
      <PageHeader
        title={t('title')}
        actions={
      <button type="button" onClick={() => setEditing('new')} className="flex min-h-11 items-center gap-1 rounded-xl bg-accent px-4 text-sm font-semibold text-on-accent">
        <Plus size={16} aria-hidden="true" />
        {t('add')}
      </button>
        }
      >

      <Card>
        {active.length === 0 ? (
          <p className="text-sm text-muted">{t('empty')}</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {active.map((f) => row(f, (
              <button type="button" onClick={() => setEditing(f)} className="flex min-h-11 w-full items-center justify-between gap-3 text-left">
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium">{f.name}</span>
                  <span className="block text-xs text-muted">{t('everyMonth', { day: f.dayOfMonth })}</span>
                </span>
                <MoneyText amount={f.amount} className="text-sm font-medium" />
              </button>
            )))}
          </ul>
        )}
      </Card>

      {inactive.length > 0 && (
        <section>
          <button type="button" aria-expanded={showInactive} onClick={() => setShowInactive((v) => !v)} className="flex min-h-11 items-center gap-1 px-1 text-sm font-semibold text-muted">
            <ChevronDown size={16} aria-hidden="true" className={showInactive ? '' : '-rotate-90'} />
            {t('inactive')} ({inactive.length})
          </button>
          {showInactive && (
            <Card>
              <ul className="flex flex-col gap-3">
                {inactive.map((f) => row(f, (
                  <>
                    <span className="min-w-0 truncate text-sm text-muted">{f.name}</span>
                    <button type="button" disabled={reactivate.isPending} onClick={() => reactivate.mutate(f)} className="min-h-11 rounded-lg px-3 text-sm font-medium text-accent-text disabled:opacity-40">{t('reactivate')}</button>
                  </>
                )))}
              </ul>
            </Card>
          )}
        </section>
      )}

      {editing && <FixedForm initial={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
      </PageHeader>
    </main>
  )
}
