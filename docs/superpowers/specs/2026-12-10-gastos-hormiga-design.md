# Gastos hormiga — diseño corto

**Estado:** aprobado por Carlos (2026-12-10).

## Por qué
Carlos quiere ver los gastos pequeños e inesperados que se le escapan (café, snacks, domicilios…) y saber en qué se le va más plata con ellos, en una pestaña aparte con gráfica, y poder registrarlos fácil.

## Metas
- Marcar cualquier gasto como "hormiga" con un interruptor al registrarlo, eligiendo un **tipo de hormiga**.
- Tipos de hormiga propios (nombre, ícono, color), administrados en Ajustes como las categorías.
- Pestaña **Hormiga** en el menú: mes elegido, total, cambio vs. mes anterior, número de gastos, barras horizontales por tipo de mayor a menor, y la lista de gastos hormiga del mes.
- Botón "Agregar gasto hormiga" en la pestaña, que abre el registro rápido con el interruptor ya encendido.

## No-metas
- No cambia el presupuesto: el gasto sigue en su categoría y descuenta de ella como hoy. Ningún cálculo de `computeBudget` cambia.
- Sin tope/presupuesto mensual de hormiga en esta versión.
- Sin sistema general de etiquetas.

## Anti-metas
- Que registrar un gasto se vuelva más lento: el interruptor no aparece encendido por defecto y solo se muestra para gastos.

## Enfoques
- **A — Tipo de hormiga en el gasto (elegido por Carlos).** `gasto` gana un `antTypeId` opcional; tabla nueva `ant_types`. Simple, no toca el presupuesto.
- B — Etiquetas generales. Más flexible a futuro, pero más complejo de usar y construir para lo que se necesita hoy.

## Diseño
- **Datos:** migración nueva (no se edita la inicial): tabla `ant_types (id, user_id, name, icon, color, sort_order, archived, created_at)` con RLS igual a `categories` y FK compuesta `(id,user_id)`; columna `transactions.ant_type_id` nula, FK compuesta, check: solo permitida cuando `kind = 'gasto'`. Tipos en dominio, `FinanceRepo` (Supabase y Local), `exportAll` incluye `antTypes`.
- **Registro rápido / edición en Movimientos:** si el tipo es gasto, interruptor "Gasto hormiga"; al encenderlo aparece una fila de chips con los tipos (obligatorio elegir uno). En Movimientos, los gastos hormiga llevan un pequeño indicador; la edición permite cambiar o quitar el tipo.
- **Ajustes > Tipos de hormiga:** crear, editar (IconPicker + ColorPicker existentes), reordenar, eliminar → archiva si tiene gastos.
- **Primeros pasos:** si no hay tipos, la pestaña Hormiga ofrece "Crear tipos sugeridos" (Café, Snacks, Domicilios, Antojos, Transporte por app) de un toque, o crear el propio. *(Decisión mía.)*
- **Pestaña Hormiga (`/hormiga`):** en el menú entre Movimientos y Deudas (celular: 5 íconos + botón central). Selector de mes con el periodo del usuario; resumen arriba (total, % vs. mes anterior, # de gastos); barras horizontales por tipo con su color, monto y % del total; lista de gastos del mes. Barras en SVG/HTML propio como en Resumen, sin librería. Lógica de agregación pura en `src/domain/ants.ts` con pruebas unitarias.
- **Pruebas:** unitarias de la agregación; e2e: crear tipo, registrar gasto hormiga desde la pestaña, aparece en barras ordenado y sigue descontando de su categoría en Inicio.

## Lo que queda al constructor
Textos exactos, íconos sugeridos de los tipos por defecto, detalles visuales siguiendo el estilo existente.
