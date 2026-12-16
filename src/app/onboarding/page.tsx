'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useQueryClient } from '@tanstack/react-query'
import { CURRENCIES, formatMoney, keypadPress, keypadToMoney, type KeypadKey } from '@/domain/money'
import { localToday } from '@/domain/period'
import type { CurrencyCode } from '@/domain/types'
import { getRepo } from '@/data/repo'
import { useFinanceData } from '@/data/use-finance'
import { Keypad } from '@/ui/components/Keypad'
import { SessionGuard } from '@/ui/session-guard'

const TOTAL = 3
const DAYS = Array.from({ length: 28 }, (_, i) => i + 1)

export default function OnboardingPage() {
  return (
    <SessionGuard>
      <Onboarding />
    </SessionGuard>
  )
}

function Onboarding() {
  const t = useTranslations('onboarding')
  const router = useRouter()
  const qc = useQueryClient()
  const { data } = useFinanceData()
  const [step, setStep] = useState(1)
  const [name, setName] = useState('')
  const [currency, setCurrency] = useState<CurrencyCode>('COP')
  const [monthStartDay, setMonthStartDay] = useState(1)
  const [amountText, setAmountText] = useState('')
  const [saving, setSaving] = useState(false)
  const [failed, setFailed] = useState(false)

  const decimals = CURRENCIES[currency].decimals
  const locale = CURRENCIES[currency].defaultLocale
  const amount = keypadToMoney(amountText, decimals)

  // Quien ya terminó la bienvenida no la repite.
  useEffect(() => {
    if (data?.profile.onboarded && !saving) router.replace('/inicio/')
  }, [data, saving, router])

  function changeCurrency(c: CurrencyCode) {
    setCurrency(c)
    setAmountText('')
  }

  async function finish() {
    setSaving(true)
    setFailed(false)
    try {
      const repo = getRepo()
      await repo.seedDefaults()
      const current = await repo.loadAll()
      const hasSaldo = current.transactions.some((tx) => tx.kind === 'saldo_inicial')
      if (amount > 0 && !hasSaldo) await repo.addTransaction({ kind: 'saldo_inicial', date: localToday(), amount, note: null })
      // Último: solo se marca como terminada cuando todo lo anterior quedó guardado.
      await repo.saveProfile({ displayName: name.trim(), currency, locale, monthStartDay, onboarded: true })
      await qc.invalidateQueries({ queryKey: ['finance'] })
      router.replace('/inicio/')
    } catch {
      setSaving(false)
      setFailed(true)
    }
  }

  const primary = 'rounded-xl bg-accent px-4 py-3 font-medium text-on-accent disabled:opacity-50'
  const field = 'rounded-xl border border-border bg-bg px-3 py-3 text-base outline-none focus:border-accent'

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-[440px] flex-col justify-center gap-5 p-6">
      <p className="text-sm text-muted">{t('stepOf', { current: step, total: TOTAL })}</p>
      <div className="flex flex-col gap-5 rounded-2xl bg-card p-5 shadow-[var(--shadow-card)]">
        {step === 1 && (
          <>
            <header className="flex flex-col gap-1">
              <h1 className="text-2xl font-semibold">{t('step1.title')}</h1>
              <p className="text-muted">{t('step1.subtitle')}</p>
            </header>
            <label className="flex flex-col gap-1 text-sm" htmlFor="name">
              {t('step1.name')}
              <input id="name" value={name} onChange={(e) => setName(e.target.value)} placeholder={t('step1.namePlaceholder')} className={field} />
            </label>
            <label className="flex flex-col gap-1 text-sm" htmlFor="currency">
              {t('step1.currency')}
              <select id="currency" value={currency} onChange={(e) => changeCurrency(e.target.value as CurrencyCode)} className={field}>
                {(Object.keys(CURRENCIES) as CurrencyCode[]).map((c) => (
                  <option key={c} value={c}>
                    {c} - {CURRENCIES[c].label}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-sm" htmlFor="day">
              {t('step1.monthStartDay')}
              <select id="day" value={monthStartDay} onChange={(e) => setMonthStartDay(Number(e.target.value))} className={field}>
                {DAYS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
              <span className="text-xs text-muted">{t('step1.monthStartHint')}</span>
            </label>
            <button type="button" disabled={name.trim() === ''} onClick={() => setStep(2)} className={primary}>
              {t('next')}
            </button>
          </>
        )}
        {step === 2 && (
          <>
            <header className="flex flex-col gap-1">
              <h1 className="text-2xl font-semibold">{t('step2.title')}</h1>
              <p className="text-muted">{t('step2.subtitle')}</p>
            </header>
            <p data-testid="saldo" className="num text-center text-4xl font-semibold">
              {formatMoney(amount, currency, locale)}
            </p>
            <Keypad decimals={decimals} onKey={(k: KeypadKey) => setAmountText((s) => keypadPress(s, k, decimals))} />
            <div className="flex gap-2">
              <button type="button" onClick={() => setStep(1)} className="rounded-xl border border-border px-4 py-3 font-medium">
                {t('back')}
              </button>
              <button type="button" onClick={() => setStep(3)} className={`${primary} flex-1`}>
                {t('next')}
              </button>
            </div>
          </>
        )}
        {step === 3 && (
          <>
            <header className="flex flex-col gap-1">
              <h1 className="text-2xl font-semibold">{t('step3.title')}</h1>
              <p className="text-muted">{t('step3.subtitle')}</p>
            </header>
            {failed && (
              <p role="alert" className="text-sm text-danger">
                {t('step3.error')}
              </p>
            )}
            <div className="flex gap-2">
              <button type="button" disabled={saving} onClick={() => setStep(2)} className="rounded-xl border border-border px-4 py-3 font-medium">
                {t('back')}
              </button>
              <button type="button" disabled={saving} onClick={finish} className={`${primary} flex-1`}>
                {saving ? t('step3.saving') : t('step3.finish')}
              </button>
            </div>
          </>
        )}
      </div>
    </main>
  )
}
