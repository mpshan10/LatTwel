import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { getSupabaseConfig } from './config'

export async function createServerSupabaseClient() {
  const { url, anonKey, isConfigured, authCookieName } = getSupabaseConfig()
  if (!isConfigured) return null

  const cookieStore = await cookies()

  return createServerClient(url, anonKey, {
    ...(authCookieName ? { cookieOptions: { name: authCookieName } } : {}),
    cookies: {
      getAll() {
        return cookieStore.getAll()
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          )
        } catch {
          // Ignored when called from a Server Component render
        }
      },
    },
  })
}
