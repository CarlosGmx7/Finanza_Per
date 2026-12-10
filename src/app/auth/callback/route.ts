import { NextResponse, type NextRequest } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { isClosedSignupError } from '@/lib/supabase/errors'

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl
  const code = searchParams.get('code')
  const providerError = searchParams.get('error_description') ?? searchParams.get('error')
  const supabase = await createClient()

  if (!supabase) return NextResponse.redirect(`${origin}/inicio`)
  if (providerError) {
    return NextResponse.redirect(`${origin}/login?error=${isClosedSignupError(providerError) ? 'closed' : 'generic'}`)
  }
  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    if (!error) return NextResponse.redirect(`${origin}/inicio`)
    return NextResponse.redirect(`${origin}/login?error=${isClosedSignupError(error.message) ? 'closed' : 'generic'}`)
  }
  return NextResponse.redirect(`${origin}/login?error=generic`)
}
