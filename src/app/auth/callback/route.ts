import { authDestination } from '@/lib/auth-destination'
import { NextResponse, type NextRequest } from 'next/server'
import { createServerSupabaseClient } from '@/lib/supabase/server'

export async function GET(request: NextRequest) {
  const url = new URL(request.url)
  const code = url.searchParams.get('code')
  const resetting = url.searchParams.get('next') === '/reset-password'
  const client = await createServerSupabaseClient()
  if (client && code) {
    const { data, error } = await client.auth.exchangeCodeForSession(code)
    if (!error && data.user) {
      if (resetting) return NextResponse.redirect(new URL('/reset-password', url.origin))
      const { data: profile, error: profileError } = await client
        .from('profiles').select('role').eq('id', data.user.id).maybeSingle()
      if (profileError || (profile?.role !== 'worker' && profile?.role !== 'vendor')) {
        return NextResponse.redirect(new URL('/sign-in?error=profile', url.origin))
      }
      return NextResponse.redirect(new URL(authDestination(profile.role, true), url.origin))
    }
  }
  return NextResponse.redirect(new URL('/sign-in?error=confirmation', url.origin))
}
