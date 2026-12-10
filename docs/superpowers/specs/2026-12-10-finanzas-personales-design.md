# Finanza_Per — Diseño de la app de finanzas personales

Fecha: 2026-12-10 · Estado: borrador para aprobación

## 1. Intención y porqué

Carlos no lleva hoy ningún control de sus finanzas. Quiere una app que le diga **cuánto debería gastar**, con tres realidades suyas en el centro:

- **Ingreso variable / irregular**: no sabe exactamente cuánto ni cuándo le entra plata. Además del "salario" hay ingresos ocasionales.
- **Deudas**: tiene un préstamo bancario con cuotas.
- **Pagos fijos recurrentes**: suscripciones (Spotify, etc.) y la cuota del préstamo, que deben descontarse solas.

La app empieza para él, pero **la quiere abrir algún día a más personas**, así que nada puede quedar amarrado a su caso: moneda, categorías, formato, modo de deudas, etc. son configurables por usuario.

Diseño: **limpio, no saturado, pero no simple ni aburrido**, y **muy maleable** (personalizable).

## 2. Objetivos

1. Mostrar siempre un número claro: **"Disponible para gastar"**, calculado solo con plata que ya entró.
2. Registrar un gasto en menos de 5 segundos desde el celular.
3. Repartir cada ingreso (salario u ocasional) entre lo fijo y las categorías.
4. Apartar automáticamente los pagos fijos del mes.
5. Seguir las deudas y, si el usuario quiere, sugerir abonos con los ingresos extra.
6. Funcionar igual de bien en celular y PC, con los mismos datos (cuenta en la nube).
7. Personalización por usuario: categorías, apariencia y ajustes regionales.

## 3. No-objetivos (fuera de la v1)

- Conexión con bancos / lectura automática de movimientos.
- Inversiones, metas de ahorro elaboradas, finanzas compartidas (pareja/familia).
- Varias cuentas (efectivo, banco, billetera): en la v1 toda la plata es una sola bolsa.
- Pantalla de inicio armable (mover/ocultar tarjetas): Carlos no la eligió.
- Emojis como íconos.
- Notificaciones push.
- Funcionamiento sin conexión (offline). La v1 asume conexión.
- Publicación en Play Store / App Store.
- **Registro abierto al público** (decidido por Carlos): la v1 es para Carlos e invitados. Igual se construye multiusuario (RLS, todo configurable por usuario), pero el registro queda cerrado (lista de correos permitidos / invitación). Política de privacidad, términos (Habeas Data) y protecciones anti-abuso se agregan al abrirla.

## 4. Anti-objetivos (sería un fracaso aunque funcione)

- Que la app presupueste plata que todavía no entró.
- Que se sienta saturada: muchas cifras, gráficas o colores compitiendo en la misma pantalla.
- Que registrar un gasto sea lento o tenga muchos pasos (la gente deja de usarla).
- Que algo quede fijo a Colombia/COP o a las categorías de Carlos.
- Que un usuario pueda ver datos de otro.

## 5. Restricciones

- Un solo código para celular y PC.
- Costo $0 mientras sea pequeña (capas gratuitas).
- Moneda inicial de Carlos: COP (formato `$1.250.000`, sin decimales). **Cada usuario elige una sola moneda** para su cuenta *(decisión mía)*; no se mezclan monedas dentro de una cuenta ni hay conversiones.
- Español primero; la estructura debe permitir agregar otros idiomas sin rehacer textos.

## 6. Enfoques considerados

| Enfoque | A favor | En contra |
|---|---|---|
| **A. App web instalable (PWA) en Next.js + Supabase** ✅ elegido | Un código para celular y PC, instalable con ícono, gratis para empezar, cambios inmediatos sin tiendas, Postgres para sumas/reportes, se puede empaquetar para tiendas después | No está en tiendas desde el día uno |
| B. App nativa React Native + Supabase | Sensación 100% nativa, presencia en tiendas | Requiere versión web aparte para PC, costos de tienda (Apple US$99/año, Google US$25), revisión en cada actualización: lento para iterar el diseño |
| C. Flutter + Firebase | Buen móvil, un código | Web más pesada; Firestore poco apto para agregaciones mensuales y reportes |

**Carlos eligió A.** Razón: cubre celular y PC con una app, cuesta $0, permite cambiar el diseño seguido (lo "maleable") y no cierra la puerta a las tiendas.

## 7. Cómo funciona el dinero (decidido por Carlos salvo donde se indica)

### 7.1 Modelo "repartir lo que entra"

- Toda plata que entra (salario u ocasional) cae primero en **"Por asignar"**.
- Al registrar un ingreso, la app abre el flujo **Repartir**:
  1. Primero se cubre lo **fijo pendiente del mes** (suscripciones, cuota del préstamo) que aún no tenga plata apartada.
  2. *(Si el modo de deudas es "Sugerir abonos" y el ingreso es ocasional)* sugerencia de abono a deuda (ver 7.4).
  3. *(Propuesta mía, opcional para el usuario)* aporte al **Colchón** (ver 7.5).
  4. El resto se distribuye entre las **categorías** de gasto. Lo que no se asigne queda en "Por asignar".
- El usuario puede saltarse el reparto y hacerlo después, y puede **mover plata entre categorías** en cualquier momento.
- **Disponible para gastar** = suma, en las categorías de gasto del mes, de (asignado − gastado). "Por asignar" se muestra aparte (no cuenta como disponible hasta asignarlo). El porcentaje "libre" = disponible / total asignado a categorías de gasto.
- Si una categoría se pasa, queda en negativo (rojo) y resta del Disponible.
- *(Decisión mía)* Lo apartado para **pagos fijos** va a una bolsa propia, **"Apartado para fijos"**, que **no cuenta** en Disponible (así Spotify o la cuota nunca aparecen como plata gastable). Al confirmar el pago, el gasto sale de esa bolsa. Si el monto real es menor que lo apartado, la diferencia vuelve a "Por asignar"; si es mayor, la diferencia sale de "Por asignar" (que puede quedar en negativo, en rojo). Lo apartado y no pagado al cierre del mes sigue apartado para ese pago.

**Inicio de uso (propuesta mía):** en el registro se pregunta "¿Cuánta plata tienes hoy?". Ese monto entra a "Por asignar" como saldo inicial.

**Cambio de mes (propuesta mía):** el mes de cada usuario empieza en su día configurado (por defecto día 1). Al empezar un mes nuevo, lo que sobró en cada categoría **pasa a "Por asignar"** del mes nuevo (no se pierde, y el usuario decide dónde ponerlo). Lo gastado de más (negativo) también se arrastra restando de "Por asignar".

### 7.2 Tipos de ingreso

- **Salario** e **Ingreso ocasional** son tipos de ingreso; el usuario puede crear otros (ej. "Freelance", "Venta"). Cada ingreso tiene monto, fecha, tipo y nota opcional.
- La distinción importa para el modo "Sugerir abonos": la sugerencia se dispara con ingresos marcados como ocasionales/extra.

### 7.3 Pagos fijos (recurrentes)

- Cada pago fijo tiene: nombre, monto, día del mes, categoría, ícono/color; opcionalmente ligado a una deuda (la cuota del préstamo).
- Un pago fijo cae en el **mes del usuario** (según su día de inicio) que contiene esa fecha *(decisión mía)*. "Lo fijo pendiente del mes" en el reparto son los pagos fijos de ese mes que aún no tienen plata apartada.
- Se **apartan** en el reparto (paso 1) y aparecen en "Próximos pagos" del inicio.
- *(Propuesta mía)* Cuando llega la fecha, el pago aparece como **"por pagar"** y el usuario lo confirma con un toque (puede ajustar el monto si cambió). Al confirmarlo se crea el movimiento de gasto. No se registra automáticamente sin confirmación, porque los montos pueden variar.

### 7.4 Deudas — dos modos, elige el usuario

En Ajustes, el usuario escoge (y puede cambiar cuando quiera):

- **Seguimiento**: por cada deuda muestra saldo pendiente, cuota, cuotas restantes y barra de avance. Sin sugerencias.
- **Sugerir abonos**: lo mismo, y además:
  - Al registrar un ingreso ocasional, el reparto propone abonar un porcentaje (por defecto 30%, configurable) a la deuda con **mayor tasa de interés**.
  - Muestra el efecto: "Si abonas $200.000 terminas 2 meses antes y ahorras $X en intereses".
  - El usuario acepta, cambia el monto o lo ignora.

Datos de una deuda: nombre, entidad (opcional), saldo actual, tasa de interés (el usuario la ingresa como **efectiva anual** o **mensual**; se convierte internamente a mensual), cuota mensual, cuotas restantes (o se calculan), día de pago.

**Cómo se mueve el saldo de una deuda** *(decisión mía)*:
- Al confirmar la cuota (pago fijo ligado a la deuda), la app la separa en **interés** (saldo × tasa mensual) y **capital** (cuota − interés); el saldo baja solo por el capital.
- Un **abono extra** es un movimiento que sale de "Por asignar" (o se asigna en el reparto) y baja el saldo completo. Al registrarlo, el usuario elige **reducir plazo** (se recalculan las cuotas restantes) o **reducir cuota** (se recalcula la cuota y se actualiza el pago fijo ligado).
- Como los bancos calculan distinto, el usuario puede **ajustar el saldo a mano** en cualquier momento para que coincida con su extracto; los cálculos siguen desde ese saldo.

**Simulador de abono** (disponible en ambos modos al tocar una deuda): cálculo de amortización con cuota fija (sistema francés). Muestra dos opciones de abono a capital: **reducir plazo** (por defecto) o **reducir cuota**. Es una estimación; el texto debe decir que el banco puede calcular distinto.

### 7.5 Colchón *(propuesta mía, aceptada por Carlos)*

Una bolsa especial de ahorro para cubrir meses flojos. En el reparto se sugiere aportar algo cuando el **total de ingresos del mes en curso** (contando el que se está repartiendo) supera el total de ingresos del mes anterior *(decisión mía)*. El usuario puede pasar plata del colchón a "Por asignar" cuando la necesite. No cuenta como Disponible.

## 8. Diseño visual (decidido por Carlos)

- **Estilo "Suave y moderno"**: fondo claro cálido; tarjetas redondeadas con sombras sutiles; color principal **verde esmeralda**; los colores de categoría dan vida.
- **Tema**: sigue el del sistema (claro/oscuro) por defecto; en oscuro, fondo gris carbón. El usuario puede fijarlo y cambiar el color principal.
- **Tipografía** *(propuesta mía)*: una sola fuente sans moderna (Inter o similar), números grandes y legibles con cifras tabulares.
- **Íconos**: galería de ~150 íconos de línea de un mismo estilo (ej. Lucide), agrupados (Comida, Transporte, Hogar, Servicios, Entretenimiento, Salud, Educación, Deudas, Ingresos, Otros) y con **buscador en español** por palabras clave. Sin emojis.
- **Colores de categoría**: paleta curada de ~12 colores validados para contraste en claro y oscuro.
- **Categorías por defecto**: la cuenta nueva trae un set inicial (ej. Comida, Mercado, Transporte, Hogar, Servicios, Salud, Ocio, Ropa, Educación, Otros) con ícono y color; todo editable.
- **Alertas visuales**: barra de categoría en ámbar al pasar el 90%, en rojo al pasarse. Sin notificaciones.

### 8.1 Pantallas

Navegación celular: barra inferior con **Inicio · Movimientos · (+) · Deudas · Resumen**; Ajustes desde el ícono ⚙ del encabezado. En PC: menú lateral y el inicio en dos columnas.

```
╭──────────────────────────────╮
│ Hola, Carlos      Dic ▾   ⚙  │
│ ╭──────────────────────────╮ │
│ │ Disponible para gastar   │ │
│ │ $ 840.000                │ │
│ │ ▓▓▓▓▓▓▓▓░░░░░  62% libre │ │
│ │ [ + Repartir ingreso ]   │ │
│ ╰──────────────────────────╯ │
│ Categorías                   │
│ ◌ Comida    ▓▓▓▓░░░  120/300k │
│ ◌ Transp.   ▓▓▓░░░░   60/150k │
│ ◌ Ocio      ▓▓▓▓▓▓▓   90/100k │
│ Próximos pagos               │
│ Spotify  $16.900     12 dic  │
│ Préstamo $450.000    15 dic  │
├──────────────────────────────┤
│ Inicio  Movs  (+)  Deudas  📊 │
╰──────────────────────────────╯
```

- **Inicio**: tarjeta Disponible (con "Por asignar" si hay algo y botón Repartir), categorías con barras (asignado vs gastado), próximos pagos fijos. Selector de mes para ver meses pasados.
- **(+) Registro rápido**: panel inferior con toggle Gasto/Ingreso arriba, teclado numérico grande, categorías como chips de un toque, fecha (hoy por defecto) y nota opcional. Guardar en un toque. Si es ingreso, al guardar ofrece Repartir.
- **Movimientos**: lista por día, filtros por categoría/tipo/mes, editar y borrar.
- **Deudas**: una tarjeta por deuda (saldo, barra de avance, "faltan N cuotas"); al tocarla, detalle + simulador de abono.
- **Resumen**: comparación mes a mes de entradas vs salidas y categorías donde más se gastó.
- **Ajustes**: categorías (crear/editar/borrar con ícono y color), pagos fijos, tipos de ingreso, modo de deudas (+ % sugerido), colchón, apariencia (tema, color principal), regional (moneda, formato de números, día de inicio del mes, idioma), cuenta (cerrar sesión, exportar datos, borrar cuenta).

## 9. Técnico (elegido: enfoque A)

- **Frontend**: Next.js (App Router) + TypeScript + Tailwind CSS, como **PWA instalable** (manifest + service worker para instalación; sin modo offline en v1).
- **Backend**: Supabase — Auth (correo y Google), Postgres, **Row Level Security** en todas las tablas para que cada usuario vea solo lo suyo.
- **Hosting**: Vercel (capa gratuita). Carlos debe crear cuentas gratuitas en Supabase y Vercel.
- **Dinero**: montos guardados como enteros en la unidad mínima de la moneda (bigint), nunca flotantes. Formato con `Intl.NumberFormat` según moneda y región del usuario.
- **Textos**: todos los textos de interfaz pasan por un sistema de traducción (español como único idioma en v1).
- **Código**: en el repo `Finanza_Per`.

## 10. Lo que queda a criterio del constructor

- Esquema exacto de tablas, nombres y migraciones.
- Librería de componentes, de gráficas y de i18n.
- Elección concreta de los ~150 íconos, sus palabras clave y los 12 colores.
- Correo con contraseña vs enlace mágico para el registro por correo.
- Estrategia de pruebas.
- Detalles de animaciones y microinteracciones, siempre dentro del estilo "suave y moderno".
