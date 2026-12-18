'use client'

import { createBrowserClient } from '@supabase/ssr'
import { getBrowserSupabaseUrl, getSupabaseConfig } from './config'

export function createBrowserSupabaseClient() {
  const { anonKey, isConfigured, authCookieName } = getSupabaseConfig()
  if (!isConfigured) return null
  const browserUrl = getBrowserSupabaseUrl()
  return createBrowserClient(
    browserUrl,
    anonKey,
    authCookieName ? { cookieOptions: { name: authCookieName } } : undefined
  )
}
