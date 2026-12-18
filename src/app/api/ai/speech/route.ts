import { z } from 'zod'
import { createServerSupabaseClient } from '@/lib/supabase/server'
import {
  callGeminiGenerateContentWithFallback,
  checkRateLimit,
  getGeminiApiKey,
  getGeminiTtsModelCandidates,
  pcm24kToWavBuffer,
  stripMarkdownForSpeech,
} from '@/lib/ai/gemini'

const SpeechRequestSchema = z.object({
  text: z.string().trim().min(1).max(800),
  voiceName: z.enum(['Kore', 'Aoede', 'Puck', 'Charon', 'Fenrir']).default('Kore'),
})

const MAX_TTS_CACHE_ENTRIES = 30
const ttsCache = new Map<string, Uint8Array>()

function getCachedTts(key: string): Uint8Array | null {
  const hit = ttsCache.get(key)
  if (!hit) return null
  // Refresh LRU order
  ttsCache.delete(key)
  ttsCache.set(key, hit)
  return hit
}

function setCachedTts(key: string, audio: Uint8Array) {
  if (ttsCache.has(key)) {
    ttsCache.delete(key)
  } else if (ttsCache.size >= MAX_TTS_CACHE_ENTRIES) {
    const oldestKey = ttsCache.keys().next().value
    if (oldestKey) ttsCache.delete(oldestKey)
  }
  ttsCache.set(key, audio)
}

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

    if (!getGeminiApiKey()) {
      return Response.json(
        {
          error: 'Gemini TTS unavailable without GEMINI_API_KEY.',
          fallback: 'browser-tts',
        },
        { status: 503 }
      )
    }

    const spokenText = stripMarkdownForSpeech(parsed.data.text) || parsed.data.text
    const cacheKey = `${parsed.data.voiceName}:${spokenText}`
    const cachedAudio = getCachedTts(cacheKey)
    if (cachedAudio) {
      return new Response(new Uint8Array(cachedAudio), {
        status: 200,
        headers: {
          'Content-Type': 'audio/wav',
          'Cache-Control': 'no-store',
        },
      })
    }

    const ttsRes = await callGeminiGenerateContentWithFallback(
      getGeminiTtsModelCandidates(),
      {
        contents: [{ parts: [{ text: spokenText }] }],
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
      },
      15000
    )

    if (!ttsRes.ok) {
      return Response.json(
        { error: 'Speech synthesis failed.', fallback: 'browser-tts' },
        { status: 502 }
      )
    }

    const payload = ttsRes.data as {
      candidates?: Array<{
        content?: {
          parts?: Array<{ inlineData?: { data?: string; mimeType?: string } }>
        }
      }>
    }
    const inlineData = payload?.candidates?.[0]?.content?.parts?.[0]?.inlineData
    const base64Audio = inlineData?.data
    const mimeType = inlineData?.mimeType || 'audio/pcm'

    if (!base64Audio) {
      return Response.json(
        { error: 'Empty audio response.', fallback: 'browser-tts' },
        { status: 502 }
      )
    }

    const rawBytes = Buffer.from(base64Audio, 'base64')
    const outBuffer = mimeType.toLowerCase().includes('wav')
      ? rawBytes
      : pcm24kToWavBuffer(rawBytes, 24000, 1, 16)
    const audioBytes = new Uint8Array(outBuffer)
    setCachedTts(cacheKey, audioBytes)

    return new Response(audioBytes, {
      status: 200,
      headers: {
        'Content-Type': 'audio/wav',
        'Cache-Control': 'no-store',
      },
    })
  } catch {
    return Response.json(
      { error: 'Speech service error.', fallback: 'browser-tts' },
      { status: 500 }
    )
  }
}
