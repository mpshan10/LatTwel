export function getSupabaseConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? ''

  const isValidUrl =
    url.startsWith('https://') && !url.includes('your-project-ref')
  const isValidKey =
    anonKey.length > 20 && !anonKey.includes('your-supabase-anon-key')

  return {
    url,
    anonKey,
    isConfigured: isValidUrl && isValidKey,
  }
}
