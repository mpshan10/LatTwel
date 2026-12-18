export const SUPABASE_PROXY_PATH = '/supabase'

const HER_UPLOADS_PUBLIC_SEGMENT = '/storage/v1/object/public/her-uploads/'

export function getSupabaseConfig() {
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? '')
    .trim()
    .replace(/\/+$/, '')
  const anonKey = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '').trim()

  const isValidUrl =
    url.startsWith('https://') && !url.includes('your-project-ref')
  const isValidKey =
    anonKey.length > 20 && !anonKey.includes('your-supabase-anon-key')

  let authCookieName: string | undefined
  if (isValidUrl) {
    try {
      const hostPrefix = new URL(url).hostname.split('.')[0]
      if (hostPrefix) {
        authCookieName = `sb-${hostPrefix}-auth-token`
      }
    } catch {
      authCookieName = undefined
    }
  }

  return {
    url,
    anonKey,
    isConfigured: isValidUrl && isValidKey,
    authCookieName,
    proxyPath: SUPABASE_PROXY_PATH,
  }
}

export function getBrowserSupabaseUrl(): string {
  if (typeof window !== 'undefined') {
    return `${window.location.origin}${SUPABASE_PROXY_PATH}`
  }
  return getSupabaseConfig().url
}

export function toCanonicalHerUploadUrl(path: string): string {
  const { url } = getSupabaseConfig()
  const cleanPath = path.replace(/^\/+/, '')
  return `${url}${HER_UPLOADS_PUBLIC_SEGMENT}${cleanPath}`
}

export function extractHerUploadObjectPath(
  url: string | null,
  relativePrefix?: string
): string | null {
  if (!url) return null
  if (relativePrefix && url.startsWith(relativePrefix)) return url

  const canonicalPrefix = `${getSupabaseConfig().url}${HER_UPLOADS_PUBLIC_SEGMENT}`
  if (url.startsWith(canonicalPrefix)) {
    return decodeURIComponent(url.slice(canonicalPrefix.length))
  }

  const proxyMarker = `${SUPABASE_PROXY_PATH}${HER_UPLOADS_PUBLIC_SEGMENT}`
  const markerIndex = url.indexOf(proxyMarker)
  if (markerIndex !== -1) {
    return decodeURIComponent(url.slice(markerIndex + proxyMarker.length))
  }

  return null
}
