'use client'
import { useRef, useState } from 'react'
import { useTranslations } from 'next-intl'
import { Plus } from 'lucide-react'
import { CURRENCIES } from '@/domain/money'
import { localToday } from '@/domain/period'
import type { CurrencyCode, IncomeType, Profile } from '@/domain/types'
import type { New } from '@/data/repo'
import { useFinanceData, useFinanceMutation } from '@/data/use-finance'
import { CATEGORY_COLORS, type CategoryColor } from '@/ui/icons/palette'
import { Card } from '@/ui/components/Card'
import { ColorPicker } from '@/ui/components/ColorPicker'
import { Sheet } from '@/ui/components/Sheet'

export const field = 'min-h-11 rounded-xl border border-border bg-bg px-3 py-2 text-sm text-text'

export function SettingsSection({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="mb-2 px-1 text-sm font-semibold text-muted">{title}</h2>
      <Card className="flex flex-col gap-3">{children}</Card>
    </section>
  )
}

export function useProfileSave() {
  return useFinanceMutation((repo, patch: Partial<Profile>) => repo.saveProfile(patch))
}

function IncomeTypeForm({ initial, onClose }: { initial: IncomeType | null; onClose: () => void }) {
  const t = useTranslations('settings')
  const [name, setName] = useState(initial?.name ?? '')
  const [isExtra, setIsExtra] = useState(initial?.isExtra ?? false)
  const busy = useRef(false)
  const save = useFinanceMutation((repo, v: New<IncomeType> & { id?: string }) => repo.upsertIncomeType(v))
  const canSave = name.trim() !== '' && !save.isPending

  const submit = async () => {
    if (!canSave || busy.current) return
    busy.current = true
    try {
      await save.mutateAsync({ ...(initial ? { id: initial.id } : {}), name: name.trim(), isExtra })
      onClose()
    } catch {
      // el error se muestra con isError
    } finally {
      busy.current = false
    }
  }

  return (
    <Sheet title={initial ? t('incomeEdit') : t('incomeAdd')} onClose={onClose}>
      <div className="flex flex-col gap-3">
        <label className="flex flex-col gap-1 text-xs text-muted">
          {t('incomeName')}
          <input type="text" value={name} onChange={(e) => setName(e.target.value)} className={field} />
        </label>
        <label className="flex min-h-11 items-center gap-3 text-sm">
          <input type="checkbox" checked={isExtra} onChange={(e) => setIsExtra(e.target.checked)} className="size-5 accent-[var(--accent)]" />
          {t('incomeExtra')}
        </label>
        {save.isError && <p role="alert" className="text-sm text-danger">{t('error')}</p>}
        <button type="button" disabled={!canSave} onClick={submit} className="min-h-11 rounded-xl bg-accent text-base font-semibold text-on-accent disabled:opacity-40">
          {save.isPending ? t('saving') : t('save')}
        </button>
      </div>
    </Sheet>
  )
}

export function IncomeTypesSection() {
  const t = useTranslations('settings')
  const { data } = useFinanceData()
  const [editing, setEditing] = useState<IncomeType | 'new' | null>(null)
  if (!data) return null
  return (
    <SettingsSection id="income-title" title={t('incomeTitle')}>
      <ul className="flex flex-col">
        {data.incomeTypes.map((it) => (
          <li key={it.id} data-testid={`income-type-${it.name}`}>
            <button type="button" aria-label={t('incomeEditLabel', { name: it.name })} onClick={() => setEditing(it)} className="flex min-h-11 w-full items-center justify-between gap-3 text-left text-sm">
              <span className="truncate font-medium">{it.name}</span>
              {it.isExtra && <span className="rounded-full bg-accent/10 px-2 py-0.5 text-xs text-accent-text">{t('incomeExtraBadge')}</span>}
            </button>
          </li>
        ))}
      </ul>
      <button type="button" onClick={() => setEditing('new')} className="flex min-h-11 items-center gap-1 self-start rounded-xl border border-border px-4 text-sm font-medium">
        <Plus size={16} aria-hidden="true" />
        {t('incomeAdd')}
      </button>
      {editing && <IncomeTypeForm initial={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
    </SettingsSection>
  )
}

export function DebtsSection() {
  const t = useTranslations('settings')
  const { data } = useFinanceData()
  const save = useProfileSave()
  if (!data) return null
  const { debtMode, debtSuggestPct } = data.profile
  const pct = Math.round(debtSuggestPct * 100)
  const pcts = Array.from({ length: 19 }, (_, i) => 10 + i * 5)
  const option = (value: Profile['debtMode'], label: string, hint: string) => (
    <div>
      <label className="flex min-h-11 items-center gap-3 text-sm font-medium">
        <input type="radio" name="debt-mode" value={value} checked={debtMode === value} aria-describedby={`debt-${value}-hint`} onChange={() => save.mutate({ debtMode: value })} className="size-5 accent-[var(--accent)]" />
        {label}
      </label>
      <p id={`debt-${value}-hint`} className="pl-8 text-xs text-muted">{hint}</p>
    </div>
  )
  return (
    <SettingsSection id="debts-title" title={t('debtsTitle')}>
      <div role="radiogroup" aria-label={t('debtMode')} className="flex flex-col gap-1">
        {option('seguimiento', t('debtTracking'), t('debtTrackingHint'))}
        {option('sugerir', t('debtSuggest'), t('debtSuggestHint'))}
      </div>
      {debtMode === 'sugerir' && (
        <label className="flex flex-col gap-1 text-xs text-muted">
          {t('debtPct')}
          <select value={pcts.includes(pct) ? pct : 30} onChange={(e) => save.mutate({ debtSuggestPct: Number(e.target.value) / 100 })} className={field}>
            {pcts.map((p) => <option key={p} value={p}>{p}%</option>)}
          </select>
        </label>
      )}
      {save.isError && <p role="alert" className="text-sm text-danger">{t('error')}</p>}
    </SettingsSection>
  )
}

const ACCENTS: CategoryColor[] = [
  { id: 'esmeralda', light: '#10B981', dark: '#10B981' },
  ...(['azul', 'violeta', 'rosa', 'naranja', 'turquesa', 'indigo'] as const).map((id) => CATEGORY_COLORS.find((c) => c.id === id)!),
]

// Tonos para el modo oscuro: valores que se guardan tal cual en `accentDark`.
const ACCENTS_DARK: CategoryColor[] = [
  { id: 'neon', light: '#4DA8FF', dark: '#4DA8FF' },
  ...(['azul', 'violeta', 'rosa', 'naranja', 'turquesa', 'indigo', 'verde'] as const).map((id) => {
    const c = CATEGORY_COLORS.find((x) => x.id === id)!
    return { id, light: c.dark, dark: c.dark }
  }),
]

export function AppearanceSection() {
  const t = useTranslations('settings')
  const { data } = useFinanceData()
  const save = useProfileSave()
  if (!data) return null
  const modes: { id: Profile['theme']; label: string }[] = [
    { id: 'system', label: t('themeSystem') },
    { id: 'light', label: t('themeLight') },
    { id: 'dark', label: t('themeDark') },
  ]
  return (
    <SettingsSection id="appearance-title" title={t('appearanceTitle')}>
      <div role="group" aria-label={t('theme')} className="flex gap-2">
        {modes.map((m) => (
          <button key={m.id} type="button" aria-pressed={data.profile.theme === m.id} onClick={() => save.mutate({ theme: m.id })} className={`min-h-11 flex-1 rounded-xl border text-sm ${data.profile.theme === m.id ? 'border-accent bg-accent/10 font-medium' : 'border-border text-muted'}`}>
            {m.label}
          </button>
        ))}
      </div>
      <div className="flex flex-col gap-1 text-xs text-muted">
        {t('accentLight')}
        <ColorPicker value={data.profile.accent} onChange={(accent) => save.mutate({ accent })} colors={ACCENTS} label={t('accentLight')} />
      </div>
      <div className="flex flex-col gap-1 text-xs text-muted">
        {t('accentDark')}
        <ColorPicker value={data.profile.accentDark} onChange={(accentDark) => save.mutate({ accentDark })} colors={ACCENTS_DARK} label={t('accentDark')} />
      </div>
      {save.isError && <p role="alert" className="text-sm text-danger">{t('error')}</p>}
    </SettingsSection>
  )
}

const LOCALES = Array.from(new Set([...Object.values(CURRENCIES).map((c) => c.defaultLocale), 'en-US']))
const DAYS = Array.from({ length: 28 }, (_, i) => i + 1)

export function RegionalSection() {
  const t = useTranslations('settings')
  const { data } = useFinanceData()
  const save = useProfileSave()
  // Una sola llamada que cambia el día y reescribe los periodos guardados; la ref evita el doble toque.
  const changeDay = useFinanceMutation((repo, day: number) => repo.changeMonthStartDay(day, localToday()))
  const changingDay = useRef(false)
  // El día elegido se muestra mientras se guarda (los datos se recargan al terminar).
  const [pendingDay, setPendingDay] = useState<number | null>(null)
  if (!data) return null
  const { currency, locale, monthStartDay } = data.profile
  const onDayChange = async (day: number) => {
    if (changingDay.current || day === monthStartDay) return
    changingDay.current = true
    setPendingDay(day)
    try {
      await changeDay.mutateAsync(day)
    } catch {
      // el error se muestra con changeDay.isError
    } finally {
      changingDay.current = false
      setPendingDay(null)
    }
  }
  const region = new Intl.DisplayNames(['es'], { type: 'region' })
  const localeLabel = (l: string) => `${region.of(l.split('-')[1]) ?? l} (${l})`
  return (
    <SettingsSection id="regional-title" title={t('regionalTitle')}>
      <label className="flex flex-col gap-1 text-xs text-muted">
        {t('currency')}
        <select value={currency} onChange={(e) => save.mutate({ currency: e.target.value as CurrencyCode })} className={field}>
          {(Object.keys(CURRENCIES) as CurrencyCode[]).map((c) => <option key={c} value={c}>{c} · {CURRENCIES[c].label}</option>)}
        </select>
        <span>{t('currencyWarning')}</span>
      </label>
      <label className="flex flex-col gap-1 text-xs text-muted">
        {t('locale')}
        <select value={locale} onChange={(e) => save.mutate({ locale: e.target.value })} className={field}>
          {(LOCALES.includes(locale) ? LOCALES : [...LOCALES, locale]).map((l) => <option key={l} value={l}>{localeLabel(l)}</option>)}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-xs text-muted">
        {t('monthStartDay')}
        <select value={pendingDay ?? monthStartDay} disabled={changeDay.isPending} onChange={(e) => void onDayChange(Number(e.target.value))} className={`${field} disabled:opacity-60`}>
          {DAYS.map((d) => <option key={d} value={d}>{d}</option>)}
        </select>
        <span>{t('monthStartDayHint')}</span>
      </label>
      <label className="flex flex-col gap-1 text-xs text-muted">
        {t('language')}
        <select value="es" disabled className={`${field} opacity-60`}>
          <option value="es">{t('languageEs')}</option>
        </select>
      </label>
      {(save.isError || changeDay.isError) && <p role="alert" className="text-sm text-danger">{t('error')}</p>}
    </SettingsSection>
  )
}
