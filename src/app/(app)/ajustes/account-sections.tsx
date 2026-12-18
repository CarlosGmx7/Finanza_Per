'use client'
import { useRef, useState } from 'react'
import { getOfflineRepo } from '@/data/repo'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useQueryClient } from '@tanstack/react-query'
import { getPeriod, localToday } from '@/domain/period'
import { getRepo } from '@/data/repo'
import { useBudget, useFinanceData, useFinanceMutation } from '@/data/use-finance'
import { createClient } from '@/lib/supabase/client'
import { MoneyText } from '@/ui/components/MoneyText'
import { Sheet } from '@/ui/components/Sheet'
import { field, SettingsSection } from './personalization-sections'

export function CushionSection() {
  const t = useTranslations('settings')
  const { data } = useFinanceData()
  const budget = useBudget()
  const busy = useRef(false)
  const move = useFinanceMutation((repo, a: { amount: number; periodStart: string }) =>
    repo.addAllocations([{ date: localToday(), periodStart: a.periodStart, bucket: 'colchon', bucketId: null, amount: -a.amount }]),
  )
  if (!data || !budget) return null
  const colchon = budget.colchon

  const submit = async () => {
    if (colchon <= 0 || busy.current) return
    busy.current = true
    try {
      await move.mutateAsync({ amount: colchon, periodStart: getPeriod(localToday(), data.profile.monthStartDay).start })
    } catch {
      // el error se muestra con isError
    } finally {
      busy.current = false
    }
  }

  return (
    <SettingsSection id="cushion-title" title={t('cushionTitle')}>
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm text-muted">{t('cushionBalance')}</span>
        <MoneyText amount={colchon} className="text-lg font-semibold" data-testid="cushion-balance" />
      </div>
      <p className="text-xs text-muted">{t('cushionHint')}</p>
      {move.isError && <p role="alert" className="text-sm text-danger">{t('error')}</p>}
      <button type="button" disabled={colchon <= 0 || move.isPending} onClick={submit} className="min-h-11 rounded-xl bg-accent text-sm font-semibold text-on-accent disabled:opacity-40">
        {t('cushionMove')}
      </button>
    </SettingsSection>
  )
}

function DeleteAccountSheet({ onClose }: { onClose: () => void }) {
  const t = useTranslations('settings')
  const router = useRouter()
  const qc = useQueryClient()
  const [typed, setTyped] = useState('')
  const [pending, setPending] = useState(false)
  const [failed, setFailed] = useState(false)
  const busy = useRef(false)
  const canDelete = typed === t('deleteWord') && !pending

  const submit = async () => {
    if (!canDelete || busy.current) return
    busy.current = true
    setPending(true)
    setFailed(false)
    try {
      await getRepo().deleteAccount()
      qc.clear()
      router.replace(createClient() ? '/login/' : '/onboarding/')
    } catch {
      setFailed(true)
    } finally {
      busy.current = false
      setPending(false)
    }
  }

  return (
    <Sheet title={t('deleteTitle')} onClose={onClose}>
      <div className="flex flex-col gap-3">
        <p className="text-sm">{t('deleteBody')}</p>
        <label className="flex flex-col gap-1 text-xs text-muted">
          {t('deleteTypeLabel')}
          <input type="text" autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} className={field} />
        </label>
        {failed && <p role="alert" className="text-sm text-danger">{t('error')}</p>}
        <div className="flex gap-2">
          <button type="button" onClick={onClose} className="min-h-11 flex-1 rounded-xl border border-border text-sm font-medium">{t('cancel')}</button>
          <button type="button" disabled={!canDelete} onClick={submit} className="min-h-11 flex-1 rounded-xl bg-danger text-sm font-semibold text-on-danger disabled:opacity-40">
            {pending ? t('deleting') : t('deleteConfirm')}
          </button>
        </div>
      </div>
    </Sheet>
  )
}

export function AccountSection() {
  const t = useTranslations('settings')
  const router = useRouter()
  const qc = useQueryClient()
  const [deleting, setDeleting] = useState(false)
  const [exportFailed, setExportFailed] = useState(false)

  const signOut = async () => {
    // Antes de salir se intenta subir lo pendiente; luego se borra la copia sin conexión de este dispositivo.
    const offline = getOfflineRepo()
    await offline?.flush().catch(() => {})
    offline?.clear()
    await createClient()?.auth.signOut()
    qc.clear()
    router.replace('/login/')
  }

  const exportData = async () => {
    setExportFailed(false)
    try {
      const all = await getRepo().exportAll()
      const url = URL.createObjectURL(new Blob([JSON.stringify(all, null, 2)], { type: 'application/json' }))
      const a = document.createElement('a')
      a.href = url
      a.download = `finanza-datos-${localToday()}.json`
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
    } catch {
      setExportFailed(true)
    }
  }

  const btn = 'min-h-11 rounded-xl border border-border px-4 text-sm font-medium'
  return (
    <SettingsSection id="account-title" title={t('accountTitle')}>
      <button type="button" onClick={signOut} className={btn}>{t('signOut')}</button>
      <button type="button" onClick={exportData} className={btn}>{t('export')}</button>
      {exportFailed && <p role="alert" className="text-sm text-danger">{t('exportError')}</p>}
      <button type="button" onClick={() => setDeleting(true)} className={`${btn} text-danger`}>{t('deleteAccount')}</button>
      {deleting && <DeleteAccountSheet onClose={() => setDeleting(false)} />}
    </SettingsSection>
  )
}
