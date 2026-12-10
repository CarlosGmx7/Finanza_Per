import { createBrowserClient } from '@supabase/ssr'

/** Cliente de Supabase para el navegador; null si faltan las variables (modo demo). */
export function createClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (process.env.NEXT_PUBLIC_DEMO === '1' || !url || !key) return null
  return createBrowserClient(url, key)
}
