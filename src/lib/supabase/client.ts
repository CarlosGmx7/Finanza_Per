import { createBrowserClient } from '@supabase/ssr'

/** Hay Supabase configurado (no es modo demo y están sus variables). */
export function hasSupabaseConfig(): boolean {
  return process.env.NEXT_PUBLIC_DEMO !== '1' && !!process.env.NEXT_PUBLIC_SUPABASE_URL && !!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
}

/** Cliente de Supabase para el navegador; null si faltan las variables (modo demo). */
export function createClient() {
  if (!hasSupabaseConfig()) return null
  return createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!)
}
