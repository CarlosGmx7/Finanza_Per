import { FALLBACK_ICON, ICON_REGISTRY } from '@/ui/icons/registry'

/** Ícono de categoría en círculo de color. `color` es el valor claro de la paleta; en oscuro se usa el equivalente. */
export function CategoryChip({ icon, color, darkColor }: { icon: string; color: string; darkColor: string }) {
  const Icon = ICON_REGISTRY[icon] ?? FALLBACK_ICON
  return (
    <span
      className="cat-chip flex size-9 shrink-0 items-center justify-center rounded-full"
      style={{ ['--cat-l' as string]: color, ['--cat-d' as string]: darkColor }}
      aria-hidden="true"
    >
      <Icon size={18} />
    </span>
  )
}
