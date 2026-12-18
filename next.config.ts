import type { NextConfig } from 'next'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/+$/, '')

const nextConfig: NextConfig = {
  typedRoutes: true,
  images: {
    unoptimized: true,
  },
  async rewrites() {
    if (
      !supabaseUrl ||
      !supabaseUrl.startsWith('https://') ||
      supabaseUrl.includes('your-project-ref')
    ) {
      return []
    }

    return [
      {
        source: '/supabase/:path*',
        destination: `${supabaseUrl}/:path*`,
      },
    ]
  },
}

export default nextConfig
