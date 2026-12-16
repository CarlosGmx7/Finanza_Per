'use client'
import { useEffect, useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { createClient } from '@/lib/supabase/client'
import { isClosedSignupError } from '@/lib/supabase/errors'
import { authRedirectUrl, isNative } from '@/lib/native'

type Problem = 'closed' | 'generic' | 'link' | 'rateLimit' | null

/** Segundos antes de poder pedir otro enlace. */
const RESEND_SECONDS = 60

/** `?error=closed|…` que deja /auth/callback/ al fallar (se lee en el navegador: la página es estática). */
function errorFromUrl(): Problem {
  const error = new URLSearchParams(window.location.search).get('error')
  if (error === 'closed') return 'closed'
  if (error === 'link') return 'link'
  return error ? 'generic' : null
}

/** Supabase limita los correos por hora: 429 o `over_email_send_rate_limit`. */
function isRateLimitError(error: { status?: number; code?: string }): boolean {
  return error.status === 429 || error.code === 'over_email_send_rate_limit'
}

const PROBLEM_KEY = { closed: 'closed', generic: 'genericError', link: 'linkExpired', rateLimit: 'rateLimit' } as const

function problemFor(error: { message: string; status?: number; code?: string }): Exclude<Problem, null> {
  if (isRateLimitError(error)) return 'rateLimit'
  return isClosedSignupError(error.message) ? 'closed' : 'generic'
}

export function LoginForm() {
  const t = useTranslations('login')
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)
  const [problem, setProblem] = useState<Problem>(null)
  const [cooldown, setCooldown] = useState(0)

  useEffect(() => {
    const supabase = createClient()
    // Sin Supabase (modo demo) no hay inicio de sesión: se entra directo.
    if (!supabase) {
      router.replace('/inicio/')
      return
    }
    setProblem(errorFromUrl())
    // Quien ya tiene sesión no necesita volver a entrar.
    let cancelled = false
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!cancelled && data.session) router.replace('/inicio/')
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [router])

  // Cuenta regresiva del botón "Enviar otro enlace".
  useEffect(() => {
    if (cooldown <= 0) return
    const id = setTimeout(() => setCooldown((c) => c - 1), 1000)
    return () => clearTimeout(id)
  }, [cooldown])

  async function sendLink(e?: FormEvent) {
    e?.preventDefault()
    const supabase = createClient()
    if (!supabase) return
    setBusy(true)
    setProblem(null)
    setSent(false)
    const { error } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: authRedirectUrl() } })
    setBusy(false)
    if (error) setProblem(problemFor(error))
    else {
      setSent(true)
      setCooldown(RESEND_SECONDS)
    }
  }

  async function google() {
    const supabase = createClient()
    if (!supabase) return
    setProblem(null)
    // En la app Android, Google se abre en el navegador del sistema (no deja entrar desde la vista web).
    if (isNative()) {
      const { startGoogleNative } = await import('@/lib/native-auth')
      try {
        await startGoogleNative(supabase)
      } catch (err) {
        setProblem(problemFor(err as { message: string; status?: number; code?: string }))
      }
      return
    }
    const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: authRedirectUrl() } })
    if (error) setProblem(problemFor(error))
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-[440px] flex-col justify-center gap-6 p-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold">{t('title')}</h1>
        <p className="text-muted">{t('subtitle')}</p>
      </header>
      <div className="flex flex-col gap-4 rounded-2xl bg-card p-5 shadow-[var(--shadow-card)]">
        <form onSubmit={sendLink} className="flex flex-col gap-3">
          <label className="flex flex-col gap-1 text-sm" htmlFor="email">
            {t('email')}
            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={t('emailPlaceholder')}
              className="rounded-xl border border-border bg-bg px-3 py-3 text-base outline-none focus:border-accent"
            />
          </label>
          <button type="submit" disabled={busy} className="rounded-xl bg-accent px-4 py-3 font-medium text-on-accent disabled:opacity-60">
            {busy ? t('sending') : t('sendLink')}
          </button>
        </form>
        {sent && (
          <div className="flex flex-col gap-3">
            <p role="status" className="text-sm text-accent-text">
              {t('sent')}
            </p>
            <button
              type="button"
              onClick={() => sendLink()}
              disabled={busy || cooldown > 0}
              className="min-h-11 rounded-xl border border-border px-4 py-3 font-medium disabled:opacity-60"
            >
              {cooldown > 0 ? t('resendIn', { seconds: cooldown }) : t('resend')}
            </button>
          </div>
        )}
        <div className="flex items-center gap-3 text-sm text-muted">
          <span className="h-px flex-1 bg-border" />
          {t('or')}
          <span className="h-px flex-1 bg-border" />
        </div>
        <button type="button" onClick={google} className="rounded-xl border border-border px-4 py-3 font-medium">
          {t('google')}
        </button>
        {problem && (
          <p role="alert" className="text-sm text-danger">
            {t(PROBLEM_KEY[problem])}
          </p>
        )}
      </div>
      <a href="/privacidad/" className="text-center text-xs text-muted underline">
        {t('privacy')}
      </a>
    </main>
  )
}
