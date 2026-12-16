# App Android con Capacitor Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Empaquetar Finanza completa dentro de una app Android (Capacitor) que se instala con un `.apk` armado por GitHub, manteniendo la web en Vercel con el mismo código.

**Architecture:** La app pasa a ser 100 % cliente y se exporta estática (`output: 'export'` → `out/`). Vercel sirve `out/`; Capacitor copia `out/` dentro del `.apk`. La sesión, el guard de páginas y el intercambio del enlace mágico se hacen en el navegador con `@supabase/ssr` `createBrowserClient`. En la app nativa, el enlace del correo y Google regresan a la app por el enlace profundo `com.finanza.app://auth/callback`.

**Tech Stack:** Next.js 15.5 (export estático), React 19, next-intl (sin locale routing), Supabase JS, Capacitor 7 (`@capacitor/core|cli|android|app|status-bar|splash-screen`), Gradle/JDK 21 en GitHub Actions, Playwright 1.63.0, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-15-app-android-capacitor-design.md`

## Global Constraints

- Solo Android; sin Play Store; `appId: 'com.finanza.app'`, `appName: 'Finanza'`, `webDir: 'out'`.
- Una sola base de código para web y Android; ninguna función de servidor en tiempo de petición (sin `middleware`, sin `route.ts`, sin `next/headers`, sin `next-intl/server` en tiempo de petición, sin `redirect()` de servidor, sin rutas dinámicas con datos de usuario).
- Textos en `messages/es.json`; dinero en enteros; íconos por el registro; objetivos táctiles ≥ 44 px (reglas existentes).
- Variables públicas `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY` (Publishable key `sb_publishable_…`); nunca la Secret key.
- Modo demo (`NEXT_PUBLIC_DEMO=1`) y el aviso de "falta configuración" en producción se conservan.
- Llave de firma fija de depuración en `android/app/finanza-debug.keystore` (contraseñas `android`, alias `finanza`), validez 30 años.
- URL de la web: `https://finanzapers.vercel.app`; callback `https://finanzapers.vercel.app/auth/callback`.
- Playwright: nunca `playwright install`; siempre `--trace off`; pruebas E2E sobre la exportación estática servida en el puerto 3100 con `NEXT_PUBLIC_DEMO=1`.

## Review Focus

- Recargar o abrir directamente una ruta interna (`/movimientos/`, `/deudas/detalle/?id=…`) en la exportación estática: debe mostrar la pantalla, no 404 → prueba E2E en Task 1 y Task 2 (recarga con `page.reload()`).
- Sesión vencida o cerrada en el celular (sin internet o token expirado): el guard manda a `/login` o muestra "Sin conexión · Reintentar", nunca pantalla en blanco → Task 1 (guard) y Task 4 (aviso sin conexión).
- Enlace del correo vencido o ya usado (o Google cancelado): la app muestra un mensaje claro en `/login/` y se puede pedir otro enlace sin quedar bloqueado → Task 3 (botón reenviar) y Task 4 (`handleAuthDeepLink` → `'error'`).
- `id` inexistente o ausente en `/deudas/detalle/` (deuda borrada, enlace viejo `/deudas/<id>`): vuelve a la lista de deudas sin romperse → Task 2.
- Botón Atrás de Android con un panel abierto: cierra el panel en vez de salir de la app → Task 4 (prueba unitaria del manejador).

---

### Task 1: App 100 % cliente con exportación estática

**Files:**
- Modify: `next.config.ts`, `src/app/layout.tsx`, `src/app/page.tsx`, `src/app/manifest.ts`, `src/i18n/request.ts` (o eliminar si deja de usarse), `src/app/(app)/onboarding-guard.tsx`, `src/app/(auth)/login/page.tsx`, `src/app/onboarding/page.tsx`, `playwright.config.ts`, `package.json`
- Delete: `src/middleware.ts`, `src/app/auth/callback/route.ts`, `src/lib/supabase/server.ts`
- Create: `src/app/auth/callback/page.tsx`, `src/ui/session-guard.tsx`
- Test: `e2e/static.spec.ts`, `tests/domain/*` existentes

**Interfaces:**
- Produces:
  - `next.config.ts`: `output: 'export'`, `trailingSlash: true`, `images: { unoptimized: true }` (si aplica).
  - `<SessionGuard>{children}</SessionGuard>` en `src/ui/session-guard.tsx`: en modo demo o sin cliente Supabase deja pasar (el error de configuración lo sigue mostrando `OnboardingGuard`); con cliente, `supabase.auth.getSession()` → sin sesión `router.replace('/login/')`; escucha `onAuthStateChange` (`SIGNED_OUT` → `/login/`). Mientras verifica, muestra el "Cargando…" existente. Envuelve el layout de `(app)` y `/onboarding`.
  - `/login/`: si ya hay sesión → `router.replace('/inicio/')`.
  - `/auth/callback/` (página cliente): lee `code` / `error_description` de `window.location.search`; `exchangeCodeForSession(code)` → `/inicio/`; error → `/login/?error=closed|generic` con `isClosedSignupError`.
  - Layout raíz sin funciones de servidor: mensajes con `import messages from '../../messages/es.json'`; metadatos estáticos (`title: 'Finanza'`, mismos íconos/appleWebApp/themeColor).
  - `/` redirige en cliente a `/inicio/`.
  - Script `pnpm serve:out` que sirve `out/` en el puerto dado (p. ej. `npx serve out -l 3100` o un servidor Node mínimo en `scripts/serve-out.mjs` que resuelva `ruta/` → `ruta/index.html` y 404 → `404.html`).
  - `playwright.config.ts`: `webServer.command: 'pnpm build && pnpm serve:out'` con `env: { NEXT_PUBLIC_DEMO: '1' }`, `timeout` suficiente para el build.

- [ ] **Step 1: E2E que falla** (`e2e/static.spec.ts`): `pnpm build` produce `out/index.html`, `out/inicio/index.html`, `out/manifest.webmanifest`; con datos demo, ir a `/movimientos/` y `page.reload()` muestra Movimientos; `/` termina en `/inicio/`. Unit: `session-guard` — sin sesión llama `replace('/login/')`; con sesión renderiza hijos; en modo demo renderiza hijos (cliente Supabase simulado).
- [ ] **Step 2:** Correr y ver FAIL (el build falla con `output: 'export'` por middleware/route/`next/headers`).
- [ ] **Step 3:** Implementar. Revisar todos los `Link href` y `router.push` internos: con `trailingSlash` siguen funcionando sin cambios salvo los que comparan `pathname` exacto (p. ej. `AppNav.active`): normalizar quitando la barra final.
- [ ] **Step 4:** `pnpm lint && pnpm exec tsc --noEmit && pnpm test && pnpm build && pnpm e2e --trace off` → todo PASS (las 71 E2E existentes + nuevas).
- [ ] **Step 5:** Commit `refactor: app 100 % cliente con exportación estática`.

### Task 2: Detalle de deuda por parámetro de consulta

**Files:**
- Create: `src/app/(app)/deudas/detalle/page.tsx`
- Delete: `src/app/(app)/deudas/[id]/` (mover su contenido)
- Modify: `src/app/(app)/deudas/page.tsx:39` y cualquier enlace a `/deudas/${id}`; `e2e/deudas.spec.ts`
- Test: `e2e/deudas.spec.ts`

**Interfaces:**
- Produces: ruta `/deudas/detalle/?id=<debtId>`; lee `id` con `useSearchParams()` dentro de `<Suspense>`; si falta o no existe la deuda → `router.replace('/deudas/')`.

- [ ] **Step 1: E2E que falla:** desde la lista, tocar una deuda abre `/deudas/detalle/?id=…` con su nombre; `page.reload()` sigue mostrándola; `/deudas/detalle/?id=no-existe` y `/deudas/detalle/` terminan en `/deudas/`. Las pruebas existentes de deudas se actualizan a la nueva URL.
- [ ] **Step 2:** FAIL. **Step 3:** Implementar. **Step 4:** `pnpm e2e e2e/deudas.spec.ts --trace off`, `pnpm build` → PASS.
- [ ] **Step 5:** Commit `refactor(ui): detalle de deuda con parámetro de consulta`.

### Task 3: Entrar con enlace (que abre la app en nativo) y modo nativo

**Files:**
- Create: `src/lib/native.ts`
- Modify: `src/app/(auth)/login/login-form.tsx`, `messages/es.json`
- Test: `tests/domain/native.test.ts`, `e2e/login.spec.ts` (con cliente Supabase simulado vía `page.route` a `**/auth/v1/**`)

**Interfaces:**
- Produces:
  - `isNative(): boolean` en `src/lib/native.ts` — `true` si `window.Capacitor?.isNativePlatform?.()` (sin importar `@capacitor/core` en el paquete web si no hace falta).
  - `NATIVE_AUTH_REDIRECT = 'com.finanza.app://auth/callback'` exportada.
  - `authRedirectUrl(): string`: en nativo `NATIVE_AUTH_REDIRECT`; en web `${window.location.origin}/auth/callback/`.
  - Login:
    - Correo → `signInWithOtp({ email, options: { emailRedirectTo: authRedirectUrl() } })`.
    - Luego muestra "Revisa tu correo y abre el enlace en este dispositivo" y un botón "Enviar otro enlace". El botón se deshabilita 60 s y muestra la cuenta regresiva.
    - Si Supabase responde por límite de envíos (429 / `over_email_send_rate_limit`), muestra un mensaje i18n claro: "Ya enviamos varios correos; espera unos minutos".
    - `/login/?error=link` muestra "El enlace venció o ya se usó. Pide otro.".
    - Sin campo de código. El botón de Google sigue visible en web y en nativo. En nativo llama a `startGoogleNative()` (Task 4); hasta que Task 4 exista, en nativo usa el flujo web actual.

- [ ] **Step 1: Pruebas que fallan:** unit `isNative`/`authRedirectUrl` con `window.Capacitor` simulado; E2E (`NEXT_PUBLIC_SUPABASE_URL` apuntando a un host simulado con `page.route`, no modo demo): enviar correo muestra "Revisa tu correo" y el botón reenviar deshabilitado; con `window.Capacitor` inyectado (`addInitScript`), el cuerpo enviado a `/auth/v1/otp` lleva el `redirect_to` `com.finanza.app://auth/callback` (en web, `…/auth/callback/`); una respuesta 429 simulada muestra el mensaje de límite; `/login/?error=link` muestra el mensaje de enlace vencido.
- [ ] **Step 2:** FAIL. **Step 3:** Implementar.
- [ ] **Step 4:** `pnpm test`, `pnpm e2e e2e/login.spec.ts --trace off`, `pnpm build` → PASS.
- [ ] **Step 5:** Commit `feat: entrar con enlace que abre la app`.

### Task 4: Proyecto Capacitor Android

**Files:**
- Create: `capacitor.config.ts`, `android/` (generado por `npx cap add android`), `android/app/finanza-debug.keystore`, `src/lib/native-shell.tsx`, `src/lib/native-auth.ts`, `tests/domain/native-auth.test.ts`, `resources/icon.png` (1024 px, desde el ícono actual) y los íconos/splash generados en `android/app/src/main/res/`
- Modify: `package.json` (dependencias Capacitor; scripts `cap:sync` = `pnpm build && cap sync android`), `android/app/build.gradle` (signingConfig `finanza` para debug y release con la llave fija), `src/app/layout.tsx` (montar `NativeShell`), `src/app/sw-register.tsx` (no registrar si `isNative()`), `android/app/src/main/AndroidManifest.xml` (intent-filter `VIEW`/`BROWSABLE` con `android:scheme="com.finanza.app" android:host="auth"` en la actividad principal), `src/app/(auth)/login/login-form.tsx` (Google en nativo → `startGoogleNative`), `.gitignore` (excluir `android/app/build`, `android/.gradle`, `android/app/src/main/assets/public`)
- Test: `tests/domain/native-shell.test.ts`

**Interfaces:**
- Consumes: `isNative()` (Task 3).
- Produces:
  - `capacitor.config.ts`: `{ appId: 'com.finanza.app', appName: 'Finanza', webDir: 'out', android: { allowMixedContent: false } }` + `SplashScreen` con fondo `#f3f6f4`.
  - `<NativeShell/>` (solo hace algo si `isNative()`): `StatusBar` con el color de la franja (`--band` leído con `getComputedStyle`, texto claro) y que se actualiza al cambiar de tema; botón Atrás vía `App.addListener('backButton', handleBack)`.
  - `handleBack(ctx: { closeTopSheet: () => boolean; canGoBack: boolean; pathname: string; goBack: () => void; exitApp: () => void }): void` exportada y pura: si `closeTopSheet()` cerró algo → nada más; si `pathname` es `/inicio/` → `exitApp()`; si `canGoBack` → `goBack()`; si no → `exitApp()`. Los paneles (`Sheet`) registran su cierre en una pila simple `registerSheetClose(fn): () => void` en `src/ui/components/Sheet.tsx`.
  - `src/lib/native-auth.ts`:
    - `startGoogleNative(supabase): Promise<void>`: llama a `signInWithOAuth({ provider: 'google', options: { redirectTo: NATIVE_AUTH_REDIRECT, skipBrowserRedirect: true } })` y luego a `Browser.open({ url: data.url })`.
    - `handleAuthDeepLink(url: string, supabase): Promise<'ok' | 'ignored' | 'error'>`. Es pura salvo la llamada a supabase:
      - URL que no empieza con `NATIVE_AUTH_REDIRECT` (de Task 3) → `'ignored'`.
      - Con `code` → `exchangeCodeForSession(code)`, y `'ok'` si no hay error.
      - Con `error` o `error_description`, o si el intercambio falla → `'error'`.
    - `NativeShell` registra `App.addListener('appUrlOpen', e => handleAuthDeepLink(e.url, supabase))`. Con `'ok'` cierra el navegador (`Browser.close()`) y va a `/inicio/`. Con `'error'` va a `/login/?error=link` (mensaje de Task 3). Sirve igual para el enlace del correo y para Google.
    - Dependencias: `@capacitor/browser` y `@capacitor/app`.
  - Sin internet: si la carga falla por red, el error existente de `OnboardingGuard` muestra "Sin conexión" + "Reintentar" (mensaje i18n nuevo cuando `navigator.onLine === false`).

- [ ] **Step 1: Pruebas que fallan:** unit `handleAuthDeepLink`: URL ajena → `'ignored'` sin llamar a supabase; `?code=abc` → llama a `exchangeCodeForSession('abc')` → `'ok'`; `?error=access_denied` → `'error'`; intercambio que devuelve error → `'error'`. Unit `handleBack` — panel abierto cierra panel y no sale; en `/inicio/` sale; en `/movimientos/` con historial vuelve; sin historial sale. Unit: pila de `registerSheetClose` (abrir dos, cierra el último). E2E: con `context.setOffline(true)` tras cargar y `page.reload()`... si no es viable en export servido, prueba unit del mensaje "Sin conexión" según `navigator.onLine`.
- [ ] **Step 2:** FAIL. **Step 3:** Implementar. Instalar Capacitor 7 (compatible Node 22), `npx cap add android`, generar íconos con `@capacitor/assets` (o a mano en `mipmap-*`), crear la llave: `keytool -genkeypair -v -keystore android/app/finanza-debug.keystore -alias finanza -keyalg RSA -keysize 2048 -validity 10950 -storepass android -keypass android -dname "CN=Finanza"`.
- [ ] **Step 4:** `pnpm lint && pnpm exec tsc --noEmit && pnpm test && pnpm build && npx cap sync android` (sin errores; no se compila Gradle aquí) y `pnpm e2e --trace off` → PASS.
- [ ] **Step 5:** Commit `feat: proyecto Android con Capacitor`.

### Task 5: `.apk` armado por GitHub y guía de instalación

**Files:**
- Create: `.github/workflows/android.yml`
- Modify: `README.md` (sección "App Android")

**Interfaces:**
- Consumes: scripts y `android/` de Task 4.
- Produces: flujo que en `push` a `main` (ruta `src/**`, `android/**`, `messages/**`, `package.json`, `capacitor.config.ts`, el propio flujo) y `workflow_dispatch`: Node 22 + pnpm, `pnpm install --frozen-lockfile`, valida que `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY` (definidos en `env:` del flujo con los valores públicos del proyecto, que Carlos confirma) no estén vacíos (falla si lo están), `pnpm build`, `npx cap sync android`, JDK 21 (`actions/setup-java`), `./gradlew assembleRelease`, renombra a `Finanza.apk` y publica/actualiza la Release con tag `latest` (`softprops/action-gh-release` con `prerelease: false`, reemplazando el asset). `permissions: contents: write`.

- [ ] **Step 1:** Validar el YAML localmente (`npx --yes @action-validator/cli .github/workflows/android.yml` o `python -c "import yaml…"`) y que `cd android && ./gradlew tasks` no es necesario aquí (sin SDK). Revisar a mano: rutas, versión de Java, nombre del asset.
- [ ] **Step 2:** README: descargar `Finanza.apk` desde `https://github.com/CarlosGmx7/Finanza_Per/releases/latest` en el celular → permitir instalar apps desconocidas para el navegador → instalar; actualizar instalando encima; activar Google (cliente OAuth en Google Cloud → Supabase → Providers → Google) y agregar `com.finanza.app://auth/callback` en Redirect URLs; la primera vez en un dispositivo nuevo se entra con el enlace del correo, abierto en ese mismo celular, y luego con Google; que la app necesita internet para los datos.
- [ ] **Step 3:** Commit `ci: armar el .apk de Android en GitHub`.
- [ ] **Step 4 (tras subir a `main`):** confirmar con Carlos que la Release `latest` tiene `Finanza.apk` (el asistente no puede leer los resultados de Actions); si falla, Carlos comparte el error del log.
