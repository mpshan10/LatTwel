import { NextResponse } from 'next/server'
import { getSupabaseConfig } from '@/lib/supabase/config'

export function GET() {
  const { isConfigured: supabaseConfigured } = getSupabaseConfig()
  const geminiConfigured = Boolean(
    process.env.GEMINI_API_KEY &&
      !process.env.GEMINI_API_KEY.includes('your-gemini-api-key')
  )

  return NextResponse.json({
    status: 'ok',
    mode: supabaseConfigured ? 'supabase-live' : 'local-preview',
    supabaseConfigured,
    geminiConfigured,
    voiceTtsConfigured: geminiConfigured,
    liveVoiceConfigured: geminiConfigured,
  })
}
