# App Android con Capacitor (app completa dentro del celular) — diseño

**Estado:** borrador para aprobación de Carlos.

## Por qué
Carlos quiere Finanza como app nativa de Android: ícono propio, sin barra del navegador, instalada como cualquier app. Eligió meter la app completa dentro del celular (enfoque B) en vez de un envoltorio que abre la web.

## Decisiones de Carlos
- Solo **Android**, solo **para su celular** (instalador `.apk` descargado desde GitHub; sin Play Store).
- Enfoque **B**: la parte visual va empaquetada en la app; los datos siguen en Supabase (necesitan internet).

## Metas
- Un `.apk` instalable que abre Finanza a pantalla completa, con el ícono y nombre "Finanza", y la parte visual disponible sin internet (sin internet muestra un aviso claro en vez de pantalla en blanco).
- Iniciar sesión en la app con el **enlace del correo, que abre la app** (enlace profundo), o con Google.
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
- **Cambio 2026-12-16:** el código de 6 dígitos se descarta. En el plan gratis, Supabase no deja editar las plantillas de correo sin SMTP propio, así que el correo no puede traer `{{ .Token }}`.
- La pantalla de entrada envía el correo con `signInWithOtp` (cliente PKCE) y muestra "Revisa tu correo y abre el enlace en este dispositivo", con un botón "Enviar otro enlace".
- En la web el enlace del correo sigue funcionando (vía la página de cliente `/auth/callback`).
- Dentro de la app nativa, `emailRedirectTo` es `com.finanza.app://auth/callback`. Al tocar el enlace en el celular, Android abre la app. La app recibe `?code=…` por `appUrlOpen`, hace `exchangeCodeForSession` y entra. Es el mismo manejador que Google. Carlos ya agregó las dos Redirect URLs en Supabase.
- **Google también en la app (cambio pedido por Carlos, opción A).**
  - La primera vez en un dispositivo, Carlos entra con el enlace del correo.
  - Después puede usar "Continuar con Google". Supabase une la identidad de Google con la cuenta del mismo correo, así que no se necesita lógica extra ni un paso obligatorio.
  - El registro cerrado (`allowed_emails`) sigue aplicando a Google.
  - Google bloquea el inicio de sesión dentro de vistas web embebidas. Por eso, en la app nativa el botón abre Google en el **navegador del sistema** (`@capacitor/browser`) con `signInWithOAuth({ provider: 'google', options: { redirectTo: 'com.finanza.app://auth/callback', skipBrowserRedirect: true } })`.
  - Supabase devuelve a la app por el enlace profundo `com.finanza.app://auth/callback?code=…`.
  - La app lo recibe (`App.addListener('appUrlOpen')`), hace `exchangeCodeForSession(code)` (flujo PKCE), cierra el navegador y va a `/inicio/`.
  - Si vuelve con `error`, se muestra un mensaje y se puede usar el enlace del correo.
- **Pasos manuales de Carlos para Google:**
  - Crear el cliente OAuth en Google Cloud y activar Google en Supabase → Authentication → Sign In / Providers.
  - Agregar en Supabase → Authentication → URL Configuration → Redirect URLs: `com.finanza.app://auth/callback`.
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
- Firma con una **llave fija de tipo depuración** (`android/app/finanza-debug.keystore`, guardada en el repositorio), para que cada `.apk` nuevo **actualice** la app instalada sin borrarla *(decisión mía: el asistente no puede escribir secretos de GitHub Actions, y así Carlos no tiene que configurar nada; el riesgo es que alguien firme un `.apk` falso con esa llave, que solo importa si Carlos instala un `.apk` que no salió de su propio repositorio. Si algún día va a Play Store, se cambia por una llave privada)*.
- Las variables públicas de Supabase (URL y Publishable key) van en el flujo como valores fijos del propio archivo del flujo, porque son públicas por diseño. El flujo **falla** si faltan, para no producir un `.apk` sin conexión a Supabase *(decisión mía)*.

### 5. Instalar y actualizar
- El repositorio es **público**, así que el `.apk` se descarga sin iniciar sesión en GitHub (Carlos decidió dejarlo público).
- En el celular: abrir la Release en GitHub → descargar `Finanza.apk` → permitir "instalar apps de fuentes desconocidas" → instalar.
- Para actualizar: descargar el nuevo `.apk` e instalarlo encima (conserva la sesión).

### Pruebas
- Las pruebas E2E pasan a correr sobre la **exportación estática servida** (`next build` + servidor estático de `out/`) en modo demo, para probar de verdad el guard en cliente y las rutas nuevas *(decisión mía)*. Las 71 pruebas E2E y las unitarias actuales siguen pasando.
- El **modo demo** (`NEXT_PUBLIC_DEMO=1`) y el aviso de "falta configuración" en producción se conservan en el guard de cliente.
- Nuevas: inicio de sesión con enlace (envío simulado; en nativo `emailRedirectTo` = enlace profundo), guard de sesión en cliente, `/deudas/detalle?id=`, Google nativo por navegador del sistema y enlace profundo (unit del manejo del enlace).
- `pnpm build` con `output: 'export'` sin errores; el flujo de GitHub produce un `.apk`.

## Lo que queda al constructor
Detalles de la pantalla de "revisa tu correo", textos exactos, versión de Capacitor compatible con Node 22, configuración de Gradle/JDK en el flujo.

## Cambios posteriores (2026-12-16)
- Estilo C ya está en main. La pantalla de carga usa `#f3f6f4` (claro) y la barra de estado del celular usa el color de la franja (`--band`).
- Google en la app nativa, en vez de ocultarlo (ver sección 2).
