/**
 * Espacio que hay que dejar abajo para que el teclado no tape nada.
 * Con edge-to-edge (Android 15+) la vista web a veces no se achica al abrir el teclado: entonces se deja
 * la altura del teclado. Si sí se achicó, solo lo que falte, para no subir el contenido dos veces.
 */
export function keyboardInset(keyboardHeight: number, baseHeight: number, currentHeight: number): number {
  if (!Number.isFinite(keyboardHeight) || keyboardHeight <= 0) return 0
  const shrunk = Math.max(0, baseHeight - currentHeight)
  return Math.max(0, Math.round(keyboardHeight - shrunk))
}
