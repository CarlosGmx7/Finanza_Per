'use client'
import { useEffect, useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { createClient } from '@/lib/supabase/client'
import { isClosedSignupError } from '@/lib/supabase/errors'

type Problem = 'closed' | 'generic' | null

export function LoginForm({ initialError }: { initialError: Problem }) {
  const t = useTranslations('login')
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)
  const [problem, setProblem] = useState<Problem>(initialError)

  // Sin Supabase (modo demo) no hay inicio de sesión: se entra directo.
  useEffect(() => {
    if (!createClient()) router.replace('/inicio')
  }, [router])

  const redirectTo = () => `${window.location.origin}/auth/callback`

  async function sendLink(e: FormEvent) {
    e.preventDefault()
    const supabase = createClient()
    if (!supabase) return
    setBusy(true)
    setProblem(null)
    setSent(false)
    const { error } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: redirectTo() } })
    setBusy(false)
    if (error) setProblem(isClosedSignupError(error.message) ? 'closed' : 'generic')
    else setSent(true)
  }

  async function google() {
    const supabase = createClient()
    if (!supabase) return
    setProblem(null)
    const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: redirectTo() } })
    if (error) setProblem(isClosedSignupError(error.message) ? 'closed' : 'generic')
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
          <p role="status" className="text-sm text-accent-text">
            {t('sent')}
          </p>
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
            {problem === 'closed' ? t('closed') : t('genericError')}
          </p>
        )}
      </div>
    </main>
  )
}
