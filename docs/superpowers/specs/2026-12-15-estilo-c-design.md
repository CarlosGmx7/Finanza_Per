# Estilo C ("Profundidad") para toda la app — diseño corto

**Fecha:** 2026-12-15 · **Estado:** aprobado por Carlos
**Maquetas:** lienzo "Finanza – estilos de Inicio" (artboards "C · Profundidad (claro)" y "C · Modo oscuro (azul)").

## Por qué

Carlos ve la app "plana y gris". La quiere con más vida, pero no llamativa. Entre las tres maquetas de Inicio eligió la C. Después pidió el modo oscuro negro con un azul algo neón, sin que encandile, y lo aprobó: "así está bien".

## Metas

- La app se ve con color y relieve en claro y en oscuro.
- No cambia nada de lo que hace la app ni de los datos. Solo cambia la apariencia, más un ajuste nuevo de color.
- Se puede seguir personalizando: el color principal sigue siendo elegible.

**No metas:** cambiar textos, flujos, la navegación o la información que muestra cada pantalla.
**Anti-meta:** que se vea "chillón": degradados por todos lados, neón fuerte o fondos de colores en todas partes.

## Enfoques considerados

1. **Tokens de tema + componentes compartidos (elegido).** Se cambian las variables de color en `globals.css` y se crean o ajustan unas pocas piezas comunes (franja de encabezado, chip de ícono, barra, tarjeta, barra de navegación). Las pantallas se pasan a esas piezas. Es consistente y fácil de mantener.
2. Solo Inicio. Es más rápido, pero la app quedaría con dos estilos mezclados. Se descarta.
3. Reescribir pantalla por pantalla con clases sueltas. Duplica estilos y se descarta.

## Lo que Carlos decidió

- **Estilo C en toda la app**, en las pantallas principales: Inicio, Movimientos, Hormiga, Deudas (lista y detalle), Resumen y Ajustes (con sus subpáginas).
- **Modo claro:** acento verde esmeralda. Fondo `#f3f6f4`, tarjetas blancas.
- **Modo oscuro:** fondo negro `#000000`, tarjetas `#121418` con borde `#1c1e24`. El acento es un azul brillante suave, `#4DA8FF`; para texto de acento sobre oscuro se usa `#7CC0FF`. El aviso "casi lleno" va en amarillo `#fbbf24`.

## Cómo se ve (de las maquetas)

- **Franja de encabezado:** un bloque de color arriba de cada pantalla principal con el saludo o título y el selector de mes. Tiene esquinas inferiores redondeadas (28px). La primera tarjeta se monta sobre la franja con un margen negativo de unos 60px.
  - En claro, la franja es el acento mezclado con negro, algo como `color-mix(in srgb, var(--accent) 35%, #000)`, que con esmeralda da el verde muy oscuro de la maqueta.
  - En oscuro es un azul marino casi negro, `#0a1730`, derivado igual del acento oscuro.
  - Texto blanco; los botones de flecha son círculos translúcidos de 44px.
- **Tarjetas:** radio de 20px. En claro, sombra más marcada (`0 4px 16px rgb(15 23 42 / .06)`) y la tarjeta principal con `0 10px 30px` teñida. En oscuro no llevan sombra, solo el borde.
- **Chips de ícono:** cuadrado redondeado de 40px (radio 12px), relleno sólido con el color de la categoría o tipo, ícono blanco. En oscuro se usa el tono `dark` de la paleta.
- **Barras:** de 8px, con el color de la categoría y una pista del mismo color al 14% (22% en oscuro). Si el estado es `alerta` o `excedido`, la barra pasa a `--warn` o `--danger`; así no se pierde el aviso. Las barras sin categoría (Disponible, deudas) usan el acento.
- **Disponible para gastar:** un anillo de 64px con el % libre (conic-gradient del acento sobre una pista suave) al lado del monto. Debajo va "Por asignar" en una cajita teñida del acento, con el botón "Repartir ingreso".
- **Barra de navegación inferior:** sin borde en claro (sombra suave hacia arriba); en oscuro, fondo `#0b0c0f` con borde. La pestaña activa lleva una pastilla con el acento al 18%. El botón + lleva una sombra o brillo del color del acento.
- **Botones con fondo de acento:** el texto se calcula según la luminancia del acento, en un token `--on-accent`. Sale blanco sobre esmeralda y casi negro (`#04101f`) sobre el azul `#4DA8FF`, porque el blanco no pasa contraste ahí.
- **Escritorio (md+):** la franja va arriba del área de contenido, con el mismo tratamiento. La barra lateral se queda, con la pestaña activa en pastilla.

## Ajustes de color (decisión mía, aceptada con el diseño)

- Hoy existe un solo color principal (`profiles.accent`). Se agrega `profiles.accent_dark` con valor por defecto `#4DA8FF` y la misma verificación hex. Va en una migración nueva.
- En Ajustes → Apariencia se cambia "Color principal" por dos selectores: **"Color en modo claro"** (opciones actuales) y **"Color en modo oscuro"**. El segundo ofrece el azul `#4DA8FF` primero y luego los tonos `dark` de la paleta.
- El tema aplica `accent` o `accentDark` según el modo resuelto (claro u oscuro), también en "según el sistema".
- El modo demo y LocalRepo también llevan `accentDark`.

## Encaje con la app Android

El cambio de estilo va antes que el plan de Capacitor. Al plan de Android se le suma que la barra de estado del celular use el color de la franja.

## Lo que queda al constructor

- Los nombres exactos de los componentes nuevos y cómo pasar los colores (`--cat-l`/`--cat-d`, como hoy).
- Los tonos intermedios, siempre que el texto cumpla contraste 4.5:1, también el texto gris pequeño.
- Hacer que las pruebas e2e existentes sigan pasando: no cambian textos ni `data-testid`.
