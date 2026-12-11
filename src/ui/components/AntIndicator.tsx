import { useTranslations } from 'next-intl'
import type { AntType } from '@/domain/types'
import { FALLBACK_ICON, ICON_REGISTRY } from '@/ui/icons/registry'

/** Marca de gasto hormiga en una fila; `type` puede ser un tipo archivado (o desconocido). */
export function AntIndicator({ type }: { type: AntType | undefined }) {
  const t = useTranslations('ants')
  const Icon = ICON_REGISTRY[type?.icon ?? ''] ?? FALLBACK_ICON
  return (
    <span role="img" aria-label={type ? t('indicator', { name: type.name }) : t('indicatorUnknown')} className="shrink-0 text-muted">
      <Icon size={16} aria-hidden="true" />
    </span>
  )
}
