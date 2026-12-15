import { FALLBACK_ICON, ICON_REGISTRY } from '@/ui/icons/registry'
import { onColor } from '@/ui/icons/palette'

/** Ícono de categoría en ficha de color sólido. `color` es el valor claro de la paleta; en oscuro se usa `darkColor`. */
export function CategoryChip({ icon, color, darkColor, size = 'md' }: { icon: string; color: string; darkColor: string; size?: 'md' | 'lg' }) {
  const Icon = ICON_REGISTRY[icon] ?? FALLBACK_ICON
  const dim = size === 'lg' ? 'size-12' : 'size-10'
  return (
    <span
      className={`cat-chip flex ${dim} shrink-0 items-center justify-center rounded-xl`}
      style={{
        ['--cat-l' as string]: color,
        ['--cat-d' as string]: darkColor,
        ['--cat-on-l' as string]: onColor(color),
        ['--cat-on-d' as string]: onColor(darkColor),
      }}
      aria-hidden="true"
    >
      <Icon size={size === 'lg' ? 22 : 20} />
    </span>
  )
}
