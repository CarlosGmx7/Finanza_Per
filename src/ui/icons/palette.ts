export interface CategoryColor { id: string; light: string; dark: string }

// Colores de categoría y de gasto hormiga. `light` se guarda en Category.color; la UI usa `dark` en modo oscuro.
export const CATEGORY_COLORS: CategoryColor[] = [
  { id: 'verde', light: '#16A34A', dark: '#4ADE80' },
  { id: 'azul', light: '#2563EB', dark: '#3B82F6' },
  { id: 'violeta', light: '#7C3AED', dark: '#A78BFA' },
  { id: 'rosa', light: '#DB2777', dark: '#F472B6' },
  { id: 'rojo', light: '#DC2626', dark: '#F87171' },
  { id: 'naranja', light: '#EA580C', dark: '#FB923C' },
  { id: 'ambar', light: '#B45309', dark: '#FBBF24' },
  { id: 'lima', light: '#4D7C0F', dark: '#A3E635' },
  { id: 'turquesa', light: '#0F766E', dark: '#2DD4BF' },
  { id: 'cielo', light: '#0369A1', dark: '#38BDF8' },
  { id: 'indigo', light: '#4338CA', dark: '#6D83F2' },
  { id: 'pizarra', light: '#475569', dark: '#94A3B8' },
  // Muy claros u oscuros: se distinguen del fondo por el borde de `.cat-chip`, `.cat-dot` y `.bar-fill`.
  { id: 'negro', light: '#000000', dark: '#000000' },
  { id: 'gris', light: '#737373', dark: '#737373' },
  { id: 'plata', light: '#D4D4D4', dark: '#D4D4D4' },
  { id: 'blanco', light: '#FFFFFF', dark: '#FFFFFF' },
  { id: 'cafe', light: '#78350F', dark: '#B7794A' },
  { id: 'beige', light: '#E7D3A8', dark: '#E7D3A8' },
  { id: 'vino', light: '#831843', dark: '#BE185D' },
  { id: 'grafito', light: '#404040', dark: '#404040' },
  { id: 'fucsia', light: '#C026D3', dark: '#E879F9' },
  { id: 'morado', light: '#581C87', dark: '#9333EA' },
  { id: 'marino', light: '#172554', dark: '#1E40AF' },
  { id: 'oliva', light: '#6B5B0E', dark: '#A39A2E' },
  { id: 'amarillo', light: '#FDE047', dark: '#FDE047' },
  { id: 'menta', light: '#A7F3D0', dark: '#A7F3D0' },
  { id: 'celeste', light: '#BAE6FD', dark: '#BAE6FD' },
  { id: 'lavanda', light: '#C4B5FD', dark: '#C4B5FD' },
  { id: 'rosapastel', light: '#FBCFE8', dark: '#FBCFE8' },
  { id: 'durazno', light: '#FDBA74', dark: '#FDBA74' },
]

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** Relación de contraste WCAG entre dos colores '#RRGGBB'. */
export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

/** Texto sobre un fondo de acento: el de mayor contraste entre blanco y azul casi negro. */
export function onColor(hex: string): '#FFFFFF' | '#04101F' {
  return contrastRatio('#FFFFFF', hex) >= contrastRatio('#04101F', hex) ? '#FFFFFF' : '#04101F'
}
