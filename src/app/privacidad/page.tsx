import type { Metadata } from 'next'

export const metadata: Metadata = { title: 'Política de privacidad · Finanza' }

// Página pública (sin sesión) que Google pide para publicar el inicio de sesión con Google.
// Texto fijo en español: es un documento legal, no parte de la interfaz traducible.
export default function PrivacyPage() {
  return (
    <main className="mx-auto w-full max-w-2xl space-y-4 p-6 text-sm leading-relaxed">
      <h1 className="text-2xl font-semibold">Política de privacidad</h1>
      <p className="text-muted">Última actualización: 16 de diciembre de 2026</p>
      <p>
        Finanza es una app personal para organizar ingresos, gastos, pagos fijos y deudas. Esta página explica qué datos
        guarda y para qué.
      </p>
      <h2 className="pt-2 text-lg font-semibold">Qué datos guardamos</h2>
      <ul className="list-disc space-y-1 pl-5">
        <li>Tu correo electrónico y, si entras con Google, tu nombre, para crear tu cuenta e iniciar sesión.</li>
        <li>Lo que tú registras en la app: movimientos, categorías, pagos fijos, deudas y tus preferencias.</li>
      </ul>
      <h2 className="pt-2 text-lg font-semibold">Para qué los usamos</h2>
      <p>
        Solo para que la app funcione y te muestre tu propia información. No vendemos ni compartimos tus datos con nadie,
        no mostramos publicidad y no usamos tus datos para otros fines.
      </p>
      <h2 className="pt-2 text-lg font-semibold">Dónde se guardan</h2>
      <p>
        Los datos se guardan en Supabase, el servicio de base de datos de la app. Cada cuenta solo puede ver sus propios
        datos. El inicio de sesión con Google lo gestiona Google; la app solo recibe tu nombre y tu correo.
      </p>
      <h2 className="pt-2 text-lg font-semibold">Borrar tu cuenta</h2>
      <p>
        Puedes pedir que se borre tu cuenta y todos tus datos abriendo una solicitud en{' '}
        <a className="text-accent-text underline" href="https://github.com/CarlosGmx7/Finanza_Per/issues">
          github.com/CarlosGmx7/Finanza_Per/issues
        </a>
        .
      </p>
    </main>
  )
}
