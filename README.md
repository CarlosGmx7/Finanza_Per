# Finanza

App de finanzas personales en español: reparte tus ingresos entre categorías, pagos fijos y colchón, registra gastos en segundos y sigue tus deudas. Funciona como app instalable en el celular (PWA).

Está hecha con Next.js, Supabase (base de datos y acceso) y se publica en Vercel. El registro es **cerrado**: solo los correos que tú autorices pueden crear cuenta.

## Probarla ya, sin configurar nada (modo demo)

El modo demo guarda los datos solo en tu navegador (localStorage); no necesita Supabase.

1. Instala Node.js 20 o superior y pnpm (`npm install -g pnpm`).
2. En la carpeta del proyecto:

   ```bash
   pnpm install
   NEXT_PUBLIC_DEMO=1 pnpm dev
   ```

3. Abre <http://localhost:3000>.

En Windows (PowerShell): `$env:NEXT_PUBLIC_DEMO=1; pnpm dev`.

## Publicarla con tus datos reales

Necesitas cuentas gratuitas en [Supabase](https://supabase.com), [Google Cloud](https://console.cloud.google.com) (solo para el botón "Continuar con Google") y [Vercel](https://vercel.com), y el código en un repositorio de GitHub.

### 1. Crear el proyecto en Supabase

1. Entra a Supabase y pulsa **New project**.
2. Ponle un nombre (por ejemplo `finanza`), elige una contraseña para la base de datos (guárdala) y la región más cercana.
3. Espera a que termine de crearse (un par de minutos).
4. Ve a **Project Settings > API** y copia dos valores, los necesitarás después:
   - **Project URL** (será `NEXT_PUBLIC_SUPABASE_URL`)
   - **Publishable key** (`sb_publishable_...`; en proyectos antiguos se llama **anon public key**) (será `NEXT_PUBLIC_SUPABASE_ANON_KEY`). Nunca uses la **Secret key**.

### 2. Crear las tablas (aplicar la migración)

Opción A, la más sencilla: integración de GitHub (automática)

1. En Supabase abre **Project Settings > Integrations > GitHub** y conecta este repositorio.
2. Activa **Deploy to production** con la rama `main`.
3. Desde ese momento, cada cambio que llegue a `main` aplica solo las migraciones de `supabase/migrations` que falten. No hace falta pegar nada a mano.

No combines esta opción con pegar los archivos en el SQL Editor: Supabase intentaría crear las tablas dos veces.

Opción B, a mano en el SQL Editor (sin integración):

1. En Supabase abre **SQL Editor > New query**.
2. Pega y ejecuta (**Run**), uno por uno y en este orden, los archivos de `supabase/migrations`:
   `20261210000000_init.sql`, `20261210120000_change_month_start_day.sql`, `20261211000000_ant_types.sql` y `20261215000000_accent_dark.sql`.
3. Cada uno debe decir que terminó sin errores.

Opción C, con la CLI de Supabase:

```bash
npx supabase login
npx supabase link --project-ref TU_PROJECT_REF
npx supabase db push
```

(El `project-ref` es el texto que aparece en la URL de tu proyecto en Supabase.)

### 3. Autorizar tu correo (registro cerrado)

La migración crea la tabla `allowed_emails` y un disparador que rechaza cualquier registro cuyo correo no esté en ella. Por eso, **antes de iniciar sesión por primera vez**, agrega tu correo:

1. En Supabase abre **SQL Editor > New query**.
2. Ejecuta (cambia el correo, siempre en minúsculas):

   ```sql
   insert into public.allowed_emails (email) values ('tu-correo@gmail.com');
   ```

3. Para dar acceso a otra persona, repite el `insert` con su correo.

Si alguien no autorizado intenta entrar, verá un aviso de que el registro está cerrado.

### 4. Activar el acceso con Google

1. En Google Cloud crea un proyecto y ve a **APIs y servicios > Credenciales > Crear credenciales > ID de cliente de OAuth**. Tipo: **Aplicación web** (si te pide configurar la pantalla de consentimiento, hazlo con tu correo).
2. En Supabase abre **Authentication > Sign In / Providers > Google**, actívalo y copia ahí el **Callback URL** que muestra (tiene la forma `https://TU-PROYECTO.supabase.co/auth/v1/callback`).
3. Pega ese Callback URL en Google Cloud, en **URIs de redireccionamiento autorizados**, y crea el ID de cliente.
4. Copia el **Client ID** y el **Client Secret** de Google y pégalos en Supabase (Google provider). Guarda.

La app también permite entrar con un enlace enviado a tu correo; no requiere configuración extra, pero el correo también debe estar en `allowed_emails`.

### 5. Variables de entorno

La app usa dos variables (hay una plantilla en `.env.example`):

| Variable | Valor |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Project URL del paso 1 |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | anon public key del paso 1 |

Para probar en tu computador con la base real, copia `.env.example` a `.env.local`, rellena las dos variables y ejecuta `pnpm dev` (sin `NEXT_PUBLIC_DEMO`). Si `NEXT_PUBLIC_DEMO=1` está activo, la app usa el modo demo e ignora Supabase.

### 6. Desplegar en Vercel

1. En Vercel pulsa **Add New > Project** e importa tu repositorio de GitHub.
2. En **Environment Variables** agrega `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY` con los valores del paso 1. No agregues `NEXT_PUBLIC_DEMO`.
3. Pulsa **Deploy**. Al terminar tendrás una URL como `https://finanza-xxxx.vercel.app`.
4. Vuelve a Supabase, **Authentication > URL Configuration**:
   - **Site URL**: tu URL de Vercel.
   - **Redirect URLs**: agrega `https://TU-URL.vercel.app/auth/callback` (y, si pruebas en local, `http://localhost:3000/auth/callback`).
5. Abre tu URL de Vercel e inicia sesión con Google. Si cambias de dominio más adelante, repite el paso 4.

## Instalarla en el celular

Abre la URL de Vercel en el celular e inicia sesión una vez. Luego:

- **Android (Chrome):** menú de tres puntos > **Instalar aplicación** (o **Agregar a la pantalla principal**).
- **iPhone (Safari):** botón **Compartir** > **Agregar a pantalla de inicio** > **Agregar**. Debe hacerse desde Safari.

Se abrirá como una app, sin barra del navegador. La conexión a internet sigue siendo necesaria para ver y guardar tus datos; la app solo guarda en caché sus archivos estáticos (nunca tus datos).

## App Android (archivo .apk)

Además de la versión web, hay una app Android real. GitHub la arma sola cada vez que se actualiza el código en `main`.

### Instalarla

1. En el celular abre <https://github.com/CarlosGmx7/Finanza_Per/releases/latest> y descarga **Finanza.apk**.
2. Android te pedirá permiso para instalar apps desconocidas: acéptalo para el navegador que usaste (Chrome, por ejemplo).
3. Abre el archivo descargado y pulsa **Instalar**.
4. Para actualizar, descarga el nuevo `Finanza.apk` e instálalo encima. Tus datos se conservan porque siempre se firma igual.

### Entrar la primera vez

- La primera vez en un celular, escribe tu correo y pulsa el enlace que te llega. **Ábrelo en ese mismo celular**: el enlace abre la app.
- Después ya puedes entrar con Google (ver "Activar el acceso con Google", arriba).
- La app necesita internet para ver y guardar tus datos.

### Configuración única

En Supabase, **Authentication > URL Configuration > Redirect URLs** debe tener estas dos direcciones (ya agregadas):

- `https://finanzapers.vercel.app/auth/callback`
- `com.finanza.app://auth/callback`

En GitHub agrega dos secretos para que el armado funcione: en el repositorio, **Settings > Secrets and variables > Actions > New repository secret**, y crea:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`

Usa los mismos valores que pusiste en Vercel (la URL del proyecto y la clave pública/anon). Si falta alguno, el armado se detiene con un mensaje que lo explica.

## Pruebas y comandos

| Comando | Qué hace |
| --- | --- |
| `pnpm dev` | Servidor de desarrollo |
| `pnpm build` / `pnpm start` | Compilar y ejecutar en modo producción |
| `pnpm lint` | Revisa el estilo del código |
| `pnpm test` | Pruebas unitarias de la lógica (Vitest) |
| `pnpm test:db` | Pruebas de la base de datos y RLS contra un Postgres 16 local temporal (`scripts/db-test.sh`; requiere Postgres 16 instalado y permisos para `runuser`) |
| `pnpm e2e` | Pruebas de extremo a extremo en modo demo (Playwright, puerto 3100) |

Antes de `pnpm e2e` por primera vez instala el navegador de Playwright: `npx playwright install chromium`.
