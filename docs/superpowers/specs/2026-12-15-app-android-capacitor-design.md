# App Android con Capacitor (app completa dentro del celular) — diseño

**Estado:** borrador para aprobación de Carlos.

## Por qué
Carlos quiere Finanza como app nativa de Android: ícono propio, sin barra del navegador, instalada como cualquier app. Eligió meter la app completa dentro del celular (enfoque B) en vez de un envoltorio que abre la web.

## Decisiones de Carlos
- Solo **Android**, solo **para su celular** (instalador `.apk` descargado desde GitHub; sin Play Store).
- Enfoque **B**: la parte visual va empaquetada en la app; los datos siguen en Supabase (necesitan internet).

## Metas
- Un `.apk` instalable que abre Finanza a pantalla completa, con el ícono y nombre "Finanza", y la parte visual disponible sin internet (sin internet muestra un aviso claro en vez de pantalla en blanco).
- Iniciar sesión **dentro de la app** con un **código de 6 dígitos** enviado al correo.
- La versión web en Vercel sigue funcionando para el PC (mismo código).
- El `.apk` se arma solo en GitHub (no hace falta Android Studio).

## No-metas
- iPhone, Play Store, notificaciones, datos sin conexión (crear/ver movimientos offline), widgets.
- Actualización automática de la app nativa: cada cambio requiere instalar un `.apk` nuevo.

## Anti-metas
- Perder alguna función que hoy tiene la web.
- Que el inicio de sesión quede roto en la web o en la app.
- Guardar claves secretas en el código.

## Enfoques considerados
- **A — Envoltorio de la web** (`server.url` a Vercel): mínimo cambio, se actualiza solo; requiere internet para abrir. *No elegido.*
- **B — App completa empaquetada (elegido):** exportación estática de Next.js copiada a Capacitor. Exige quitar lo que hoy corre en servidor.

## Diseño

### 1. Una sola app sin servidor (web y Android)
La exportación estática (`output: 'export'`) no admite middleware, rutas de servidor ni rutas dinámicas con datos del usuario. Para no mantener dos versiones, **la web también pasa a ser 100 % del lado del cliente** *(decisión mía)*:
- **Middleware (`src/middleware.ts`)** → se elimina. La protección de páginas pasa a `OnboardingGuard`/un guard de sesión en el cliente: sin sesión → `/login`; con sesión y sin onboarding → `/onboarding`.
- **`/auth/callback` (ruta de servidor)** → página de cliente que intercambia el `code` (enlace mágico/Google en la web) con el cliente de navegador de Supabase.
- **`src/lib/supabase/server.ts`** → se elimina; todo usa el cliente de navegador.
- **next-intl** sin funciones de servidor en tiempo de petición: mensajes importados de `messages/es.json` en el layout; `manifest` y metadatos estáticos.
- **`/deudas/[id]`** → `/deudas/detalle?id=…` (parámetro de consulta), con redirección desde enlaces internos.
- Vercel sirve la exportación estática igual que hoy (misma URL).

### 2. Inicio de sesión
- La pantalla de entrada envía el correo con `signInWithOtp` y luego muestra un campo **"Escribe el código de 6 dígitos"** → `verifyOtp({ email, token, type: 'email' })`. Funciona en web y en la app.
- En la web el enlace del correo sigue funcionando (vía la página de cliente `/auth/callback`).
- Dentro de la app nativa se **oculta el botón de Google** (Google bloquea el inicio de sesión en vistas web embebidas).
- **Paso manual de Carlos:** en Supabase → Authentication → Email Templates → *Magic Link*, agregar `{{ .Token }}` al correo. La guía lo explica.
- Registro cerrado (`allowed_emails`) sin cambios.

### 3. Capacitor (Android)
- Paquetes `@capacitor/core`, `@capacitor/cli`, `@capacitor/android`, `@capacitor/app` (botón Atrás), `@capacitor/status-bar`, `@capacitor/splash-screen`.
- `appId: 'com.finanza.app'`, `appName: 'Finanza'`, `webDir: 'out'`. Carpeta `android/` en el repo.
- Ícono y pantalla de inicio desde los íconos actuales (esmeralda). Barra de estado con el color del tema.
- Botón Atrás de Android: vuelve a la pantalla anterior; cierra un panel abierto; en Inicio sale de la app.
- Sin service worker en la app nativa (no hace falta).
- Variables `NEXT_PUBLIC_SUPABASE_URL`/`ANON_KEY` se incorporan al armar el `.apk` (son públicas por diseño; RLS protege los datos).
- Sin internet: aviso "Sin conexión" con botón Reintentar (reutiliza el error de carga existente).

### 4. Armar el `.apk` en GitHub
- Flujo de GitHub Actions: al subir a `main` (y a mano), instala dependencias, exporta la app, `cap sync android`, compila con Gradle y publica el `.apk` en una **Release "latest"** del repositorio.
- Firma con una **llave propia** guardada como secreto del repositorio (no en el código), para que cada `.apk` nuevo **actualice** la app instalada sin borrarla. La crea el asistente y la guarda directo como secreto *(decisión mía)*.
- Las variables públicas de Supabase se pasan al flujo como variables del repositorio.

### 5. Instalar y actualizar
- En el celular: abrir la Release en GitHub → descargar `Finanza.apk` → permitir "instalar apps de fuentes desconocidas" → instalar.
- Para actualizar: descargar el nuevo `.apk` e instalarlo encima (conserva la sesión).

### Pruebas
- Las 71 pruebas E2E y unitarias actuales siguen pasando sobre la exportación estática.
- Nuevas: inicio de sesión con código (flujo simulado), guard de sesión en cliente, `/deudas/detalle?id=`, botón de Google oculto en modo nativo.
- `pnpm build` con `output: 'export'` sin errores; el flujo de GitHub produce un `.apk`.

## Lo que queda al constructor
Detalles de la pantalla del código, textos exactos, versión de Capacitor compatible con Node 22, configuración de Gradle/JDK en el flujo.
