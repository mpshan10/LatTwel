import { z } from 'zod'
import { createServerSupabaseClient } from '@/lib/supabase/server'
import {
  checkRateLimit,
  getGeminiApiKey,
  getGeminiTtsModel,
  pcm24kToWavBuffer,
} from '@/lib/ai/gemini'

const SpeechRequestSchema = z.object({
  text: z.string().trim().min(1).max(800),
  voiceName: z.enum(['Kore', 'Aoede', 'Puck', 'Charon', 'Fenrir']).default('Kore'),
})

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

    if (!checkRateLimit(`tts:${rateKey}`, 20, 60_000)) {
      return Response.json(
        { error: 'Too many speech requests. Please wait a moment.' },
        { status: 429 }
      )
    }

    const body = await request.json()
    const parsed = SpeechRequestSchema.safeParse(body)
    if (!parsed.success) {
      return Response.json({ error: 'Invalid speech request.' }, { status: 400 })
    }

    const apiKey = getGeminiApiKey()
    if (!apiKey) {
      return Response.json(
        {
          error: 'Gemini TTS unavailable without GEMINI_API_KEY.',
          fallback: 'browser-tts',
        },
        { status: 503 }
      )
    }

    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 15000)

    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(getGeminiTtsModel())}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            contents: [{ parts: [{ text: parsed.data.text }] }],
            generationConfig: {
              responseModalities: ['AUDIO'],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: {
                    voiceName: parsed.data.voiceName,
                  },
                },
              },
            },
          }),
        }
      )

      if (!res.ok) {
        return Response.json(
          { error: 'Speech synthesis failed.', fallback: 'browser-tts' },
          { status: 502 }
        )
      }

      const payload = await res.json()
      const inlineData = payload?.candidates?.[0]?.content?.parts?.[0]?.inlineData
      const base64Audio: string | undefined = inlineData?.data
      const mimeType: string = inlineData?.mimeType || 'audio/pcm'

      if (!base64Audio) {
        return Response.json(
          { error: 'Empty audio response.', fallback: 'browser-tts' },
          { status: 502 }
        )
      }

      const rawBytes = Buffer.from(base64Audio, 'base64')
      const outBuffer =
        mimeType.includes('wav')
          ? rawBytes
          : pcm24kToWavBuffer(rawBytes, 24000, 1, 16)

      return new Response(new Uint8Array(outBuffer), {
        status: 200,
        headers: {
          'Content-Type': 'audio/wav',
          'Cache-Control': 'no-store',
        },
      })
    } finally {
      clearTimeout(timeout)
    }
  } catch {
    return Response.json(
      { error: 'Speech service error.', fallback: 'browser-tts' },
      { status: 500 }
    )
  }
}
