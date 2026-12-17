import { createServerSupabaseClient } from '@/lib/supabase/server'
import {
  checkRateLimit,
  getGeminiApiKey,
  getGeminiLiveModel,
} from '@/lib/ai/gemini'

export async function POST(request: Request) {
  try {
    let rateKey = request.headers.get('x-forwarded-for') || 'preview-client'
    const supabase = await createServerSupabaseClient()
    if (supabase) {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) {
        return Response.json({ error: 'Sign in required.' }, { status: 401 })
      }
      const { data: profile } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', user.id)
        .single()
      if (profile?.role !== 'worker') {
        return Response.json({ error: 'Workers only.' }, { status: 403 })
      }
      rateKey = user.id
    }

    if (!checkRateLimit(`live-token:${rateKey}`, 5, 10 * 60_000)) {
      return Response.json(
        { error: 'Live voice call rate limit reached. Try again shortly.' },
        { status: 429 }
      )
    }

    const apiKey = getGeminiApiKey()
    if (!apiKey) {
      return Response.json(
        {
          available: false,
          error: 'Live Voice Call requires GEMINI_API_KEY.',
        },
        { status: 503 }
      )
    }

    const now = Date.now()
    const newSessionExpireTime = new Date(now + 60_000).toISOString()
    const expireTime = new Date(now + 5 * 60_000).toISOString()
    const model = getGeminiLiveModel()

    const tokenBody = {
      uses: 1,
      expireTime,
      newSessionExpireTime,
      bidiGenerateContentSetup: {
        model: `models/${model}`,
        generationConfig: {
          responseModalities: ['AUDIO'],
        },
        systemInstruction: {
          parts: [
            {
              text: 'You are LatTwel Intelligence, a warm, empathetic Burmese-first voice assistant for Workers balancing caregiving and handmade craft production. Speak concise natural Burmese (or English if the Worker speaks English). Never give formal legal advice or invent citations, and remind Workers never to share OTPs/PINs or pay upfront job deposits.',
            },
          ],
        },
      },
    }

    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 10000)

    try {
      let res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/auth_tokens?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify(tokenBody),
        }
      )

      if (res.status === 404) {
        res = await fetch(
          `https://generativelanguage.googleapis.com/v1alpha/auth_tokens?key=${encodeURIComponent(apiKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: controller.signal,
            body: JSON.stringify(tokenBody),
          }
        )
      }

      if (!res.ok) {
        return Response.json(
          { available: false, error: 'Unable to start Live Voice Call right now.' },
          { status: 502 }
        )
      }

      const data = await res.json()
      const token: string | undefined = data?.name || data?.token
      if (!token) {
        return Response.json(
          { available: false, error: 'Ephemeral token missing in response.' },
          { status: 502 }
        )
      }

      return Response.json({
        available: true,
        token,
        model: `models/${model}`,
        wsUrl:
          'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained',
      })
    } finally {
      clearTimeout(timeout)
    }
  } catch {
    return Response.json(
      { available: false, error: 'Live Voice Call initialization failed.' },
      { status: 500 }
    )
  }
}
