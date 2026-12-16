'use client'
import { useState } from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { Plus } from 'lucide-react'
import { debtBalance, remainingInstallments } from '@/domain/debts'
import { useFinanceData } from '@/data/use-finance'
import { Card } from '@/ui/components/Card'
import { MoneyText } from '@/ui/components/MoneyText'
import { ProgressBar } from '@/ui/components/ProgressBar'
import { PageHeader } from '@/ui/components/PageHeader'
import { DebtForm } from './debt-form'

export default function DeudasPage() {
  const t = useTranslations('debts')
  const { data } = useFinanceData()
  const [adding, setAdding] = useState(false)
  if (!data) return null

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-4 pb-4 md:px-8">
      <PageHeader
        title={t('title')}
        actions={
          <button type="button" onClick={() => setAdding(true)} className="flex min-h-11 items-center gap-1 rounded-xl bg-accent px-4 text-sm font-semibold text-on-accent">
            <Plus size={16} aria-hidden="true" />
            {t('add')}
          </button>
        }
      >

      {data.debts.length === 0 ? (
        <Card><p className="text-sm text-muted">{t('empty')}</p></Card>
      ) : (
        <ul className="flex flex-col gap-3">
          {data.debts.map((debt) => {
            const balance = debtBalance(debt, data.transactions, data.debtAdjustments, data.fixedPayments)
            const progress = debt.startingBalance > 0 ? 1 - balance / debt.startingBalance : 1
            const remaining = remainingInstallments(balance, debt.monthlyRate, debt.installment)
            return (
              <li key={debt.id}>
                <Link href={`/deudas/detalle/?id=${encodeURIComponent(debt.id)}`} data-testid={`debt-${debt.name}`} className="block rounded-2xl">
                  <Card className="flex flex-col gap-3">
                    <div className="flex items-start justify-between gap-3">
                      <span className="min-w-0">
                        <span className="block truncate text-base font-medium">{debt.name}</span>
                        {debt.lender && <span className="block truncate text-xs text-muted">{debt.lender}</span>}
                      </span>
                      <span className="text-right">
                        <span className="block text-xs text-muted">{t('balance')}</span>
                        <MoneyText amount={balance} className="text-base font-semibold" />
                      </span>
                    </div>
                    <ProgressBar value={Math.min(1, Math.max(0, progress))} label={t('progress', { name: debt.name })} />
                    {remaining === null ? (
                      <p role="alert" className="text-sm text-danger">{t('noCover')}</p>
                    ) : (
                      <p className="text-sm text-muted">{remaining === 0 ? t('paidOff') : t('remaining', { n: remaining })}</p>
                    )}
                  </Card>
                </Link>
              </li>
            )
          })}
        </ul>
      )}

      {adding && <DebtForm initial={null} onClose={() => setAdding(false)} />}
      </PageHeader>
    </main>
  )
}
