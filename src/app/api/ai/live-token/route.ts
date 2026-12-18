import { z } from 'zod'
import { createServerSupabaseClient } from '@/lib/supabase/server'
import {
  checkRateLimit,
  getGeminiApiKey,
  getGeminiLiveModel,
} from '@/lib/ai/gemini'

const LiveContextSchema = z
  .object({
    workerName: z.string().max(60).optional(),
    pendingHousehold: z.number().int().min(0).max(100).optional(),
    nextSession: z.string().max(160).optional(),
    workReadySkills: z.array(z.string().max(40)).max(6).optional(),
  })
  .optional()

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

    const rawBody = await request.json().catch(() => undefined)
    const parsedCtx = LiveContextSchema.safeParse(rawBody)
    const ctx = parsedCtx.success ? parsedCtx.data : undefined

    const now = Date.now()
    const newSessionExpireTime = new Date(now + 60_000).toISOString()
    const expireTime = new Date(now + 5 * 60_000).toISOString()
    const model = getGeminiLiveModel()

    const contextLines = [
      ctx?.workerName ? `Worker name: ${ctx.workerName}.` : '',
      ctx?.pendingHousehold !== undefined
        ? `Pending household routine items today: ${ctx.pendingHousehold}.`
        : '',
      ctx?.nextSession ? `Next Daily Plan session: ${ctx.nextSession}.` : '',
      ctx?.workReadySkills?.length
        ? `Work-Ready skills: ${ctx.workReadySkills.join(', ')}.`
        : '',
    ]
      .filter(Boolean)
      .join(' ')

    const tokenBody = {
      uses: 1,
      expireTime,
      newSessionExpireTime,
      bidiGenerateContentSetup: {
        model: `models/${model}`,
        generationConfig: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: {
                voiceName: 'Kore',
              },
            },
          },
        },
        systemInstruction: {
          parts: [
            {
              text: `You are LatTwel Intelligence, a warm, empathetic bilingual voice assistant for Workers in Myanmar balancing caregiving and handmade craft production. Strictly mirror the Worker's language: if the Worker speaks English, reply strictly in clear, natural English; if the Worker speaks Burmese (or mixes Burmese with English terms), reply strictly in concise, natural spoken Burmese. Never give formal legal advice or invent citations, and remind Workers never to share OTPs/PINs or pay upfront job deposits. ${contextLines}`,
            },
          ],
        },
      },
    }

    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 10000)

    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1alpha/auth_tokens?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify(tokenBody),
        }
      )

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
          'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1alpha.GenerativeService.BidiGenerateContentConstrained',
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
