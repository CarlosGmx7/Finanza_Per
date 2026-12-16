'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { Bug, ChartPie, CreditCard, House, Plus, Receipt, Settings, type LucideIcon } from 'lucide-react'

const ITEMS: { href: string; key: 'home' | 'movements' | 'ants' | 'debts' | 'summary'; Icon: LucideIcon }[] = [
  { href: '/inicio', key: 'home', Icon: House },
  { href: '/movimientos', key: 'movements', Icon: Receipt },
  { href: '/hormiga', key: 'ants', Icon: Bug },
  { href: '/deudas', key: 'debts', Icon: CreditCard },
  { href: '/resumen', key: 'summary', Icon: ChartPie },
]

export function AppNav({ onAdd }: { onAdd: () => void }) {
  const t = useTranslations('nav')
  // Con `trailingSlash` la ruta llega como `/inicio/`: se compara sin la barra final.
  const pathname = usePathname().replace(/(.)\/$/, '$1')
  const active = (href: string) => pathname === href || pathname.startsWith(`${href}/`)
  const linkClass = (href: string) =>
    `flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium ${active(href) ? 'bg-accent/12 text-accent-text' : 'text-muted'}`

  const [home, movements, ants, debts, summary] = ITEMS
  const mobileLink = ({ href, key, Icon }: (typeof ITEMS)[number]) => (
    <Link key={href} href={href} aria-current={active(href) ? 'page' : undefined} className={`flex min-w-0 flex-1 flex-col items-center gap-0.5 py-1.5 text-[10px] tracking-tight min-[390px]:text-[11px] min-[430px]:text-xs ${active(href) ? 'text-accent-text' : 'text-muted'}`}>
      <span className={`rounded-full px-3 py-1 ${active(href) ? 'bg-accent/18' : ''}`}>
        <Icon size={22} aria-hidden="true" />
      </span>
      {t(key)}
    </Link>
  )

  return (
    <>
      <nav aria-label={t('label')} data-testid="bottom-bar" className="fixed inset-x-0 bottom-0 z-30 flex items-end border-t border-[var(--card-border)] bg-card px-0 pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_20px_rgb(15_23_42/.06)] md:hidden">
        {/* Dos lados de igual ancho: el botón + queda justo en el centro aunque haya 2 pestañas a un lado y 3 al otro. */}
        <div className="flex min-w-0 flex-1">
          {mobileLink(home)}
          {mobileLink(movements)}
        </div>
        <div className="flex w-14 shrink-0 justify-center">
          <button type="button" aria-label={t('add')} onClick={() => onAdd()} className="-mt-5 flex size-14 shrink-0 items-center justify-center rounded-full bg-accent text-on-accent shadow-[0_6px_16px_color-mix(in_srgb,var(--accent)_45%,transparent)]">
            <Plus size={28} aria-hidden="true" />
          </button>
        </div>
        <div className="flex min-w-0 flex-1">
          {mobileLink(ants)}
          {mobileLink(debts)}
          {mobileLink(summary)}
        </div>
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
        <button type="button" onClick={() => onAdd()} className="mt-4 flex items-center justify-center gap-2 rounded-xl bg-accent px-3 py-2.5 text-sm font-semibold text-on-accent">
          <Plus size={18} aria-hidden="true" />
          {t('add')}
        </button>
      </aside>
    </>
  )
}
