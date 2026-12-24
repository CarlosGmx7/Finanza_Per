import type { ReactNode } from 'react'

/** Franja de encabezado oscura con el título (único h1); el contenido va debajo y la primera tarjeta la solapa. */
export function PageHeader({ title, subtitle, actions, back, children }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode; back?: ReactNode; children?: ReactNode }) {
  return (
    <>
      <header data-testid="page-band" className="rounded-b-[28px] bg-band px-5 pt-[calc(1.25rem+env(safe-area-inset-top))] pb-[72px] text-white md:mt-6 md:rounded-[28px]">
        {back ? <div className="-ml-2 mb-1">{back}</div> : null}
        {/* Si el título no cabe junto a las acciones, estas bajan a otra línea en vez de cortarlo. */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0 max-w-full">
            <h1 className="break-words text-xl font-semibold md:text-2xl">{title}</h1>
            {subtitle ? <p className="mt-0.5 text-sm text-white/85">{subtitle}</p> : null}
          </div>
          {actions ? <div className="ml-auto flex shrink-0 items-center gap-1">{actions}</div> : null}
        </div>
      </header>
      {children ? <div className="-mt-[60px] flex flex-col gap-4 px-4">{children}</div> : null}
    </>
  )
}
