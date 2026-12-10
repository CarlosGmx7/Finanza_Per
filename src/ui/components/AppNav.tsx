'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { ChartPie, CreditCard, House, Plus, Receipt, Settings, type LucideIcon } from 'lucide-react'
import { useQuickAdd } from '@/app/(app)/quick-add-context'

const ITEMS: { href: string; key: 'home' | 'movements' | 'debts' | 'summary'; Icon: LucideIcon }[] = [
  { href: '/inicio', key: 'home', Icon: House },
  { href: '/movimientos', key: 'movements', Icon: Receipt },
  { href: '/deudas', key: 'debts', Icon: CreditCard },
  { href: '/resumen', key: 'summary', Icon: ChartPie },
]

export function AppNav() {
  const t = useTranslations('nav')
  const pathname = usePathname()
  const quickAdd = useQuickAdd()
  const active = (href: string) => pathname === href || pathname.startsWith(`${href}/`)
  const linkClass = (href: string) =>
    `flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium ${active(href) ? 'text-accent' : 'text-muted'}`

  const [home, movements, debts, summary] = ITEMS
  const mobileLink = ({ href, key, Icon }: (typeof ITEMS)[number]) => (
    <Link key={href} href={href} aria-current={active(href) ? 'page' : undefined} className={`flex flex-1 flex-col items-center gap-0.5 py-2 text-xs ${active(href) ? 'text-accent' : 'text-muted'}`}>
      <Icon size={22} aria-hidden="true" />
      {t(key)}
    </Link>
  )

  return (
    <>
      <nav aria-label={t('label')} data-testid="bottom-bar" className="fixed inset-x-0 bottom-0 z-30 flex items-end border-t border-border bg-card px-2 pb-[env(safe-area-inset-bottom)] md:hidden">
        {mobileLink(home)}
        {mobileLink(movements)}
        <div className="flex flex-1 justify-center">
          <button type="button" aria-label={t('add')} onClick={() => quickAdd.open()} className="-mt-5 flex size-14 items-center justify-center rounded-full bg-accent text-white shadow-[var(--shadow-card)]">
            <Plus size={28} aria-hidden="true" />
          </button>
        </div>
        {mobileLink(debts)}
        {mobileLink(summary)}
      </nav>

      <aside data-testid="side-menu" className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col gap-1 border-r border-border bg-card p-4 md:flex">
        <p className="mb-4 px-3 text-lg font-semibold">{t('brand')}</p>
        <nav aria-label={t('label')} className="flex flex-col gap-1">
          {ITEMS.map(({ href, key, Icon }) => (
            <Link key={href} href={href} aria-current={active(href) ? 'page' : undefined} className={linkClass(href)}>
              <Icon size={20} aria-hidden="true" />
              {t(key)}
            </Link>
          ))}
          <Link href="/ajustes" aria-current={active('/ajustes') ? 'page' : undefined} className={linkClass('/ajustes')}>
            <Settings size={20} aria-hidden="true" />
            {t('settings')}
          </Link>
        </nav>
        <button type="button" onClick={() => quickAdd.open()} className="mt-4 flex items-center justify-center gap-2 rounded-xl bg-accent px-3 py-2.5 text-sm font-semibold text-white">
          <Plus size={18} aria-hidden="true" />
          {t('add')}
        </button>
      </aside>
    </>
  )
}
