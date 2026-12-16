'use client'
import { useEffect, useId, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { useTranslations } from 'next-intl'

/** Pila de cierres de los paneles abiertos (el último es el de arriba); la usa el botón Atrás de Android. */
const sheetCloses: Array<() => void> = []

/** Registra el cierre de un panel abierto; devuelve la función que lo quita de la pila. */
export function registerSheetClose(close: () => void): () => void {
  sheetCloses.push(close)
  return () => {
    const i = sheetCloses.lastIndexOf(close)
    if (i !== -1) sheetCloses.splice(i, 1)
  }
}

/** Cierra el panel de arriba; `false` si no había ninguno abierto. */
export function closeTopSheet(): boolean {
  const close = sheetCloses[sheetCloses.length - 1]
  if (!close) return false
  close()
  return true
}

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

/** Panel inferior en móvil (<768px) y diálogo centrado en escritorio. Se monta solo mientras está abierto. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const t = useTranslations('sheet')
  const titleId = useId()
  const panel = useRef<HTMLDivElement>(null)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    panel.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCloseRef.current()
        return
      }
      if (e.key !== 'Tab' || !panel.current) return
      const items = Array.from(panel.current.querySelectorAll<HTMLElement>(FOCUSABLE))
      if (items.length === 0) {
        e.preventDefault()
        return
      }
      const first = items[0]
      const last = items[items.length - 1]
      const active = document.activeElement
      if (e.shiftKey && (active === first || active === panel.current || !panel.current.contains(active))) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && (active === last || !panel.current.contains(active))) {
        e.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    const unregister = registerSheetClose(() => onCloseRef.current())
    return () => {
      unregister()
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = previousOverflow
      previous?.focus?.()
    }
  }, [])

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center pb-[var(--kb-inset,0px)] md:items-center">
      <div data-testid="sheet-backdrop" className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="relative flex max-h-[calc(92dvh-var(--kb-inset,0px))] w-full flex-col overflow-y-auto rounded-t-2xl bg-card p-4 shadow-[var(--shadow-card)] outline-none md:max-w-md md:rounded-2xl md:p-6"
      >
        <div className="mb-3 flex items-center justify-between">
          <h2 id={titleId} className="text-lg font-semibold">{title}</h2>
          <button type="button" aria-label={t('close')} onClick={onClose} className="flex min-h-11 min-w-11 items-center justify-center rounded-full text-muted">
            <X size={20} aria-hidden="true" />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}
