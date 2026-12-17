import { z } from 'zod'
import { createServerSupabaseClient } from '@/lib/supabase/server'
import {
  getGeminiApiKey,
  getGeminiModel,
  normalizeAudioMime,
  validateAudioMagicBytes,
} from '@/lib/ai/gemini'
import { runDeterministicAssistant } from '@/lib/ai/fallback-orchestrator'
import { getAllGuidanceIds, getGuidanceById, retrieveVerifiedGuidance } from '@/lib/ai/retriever'
import { detectSafetyAlerts } from '@/lib/ai/safety'
import {
  AssistantAppliedMutationSchema,
  AssistantConfirmActionSchema,
  AssistantTurnResponseSchema,
  type AssistantTurnResponse,
} from '@/types/assistant'
import type {
  Application,
  HouseholdItem,
  LearningModule,
  Opportunity,
  Profile,
  WorkerModuleProgress,
} from '@/types/domain'

const MAX_AUDIO_BYTES = 5 * 1024 * 1024
const MAX_MULTIPART_BYTES = MAX_AUDIO_BYTES + 256 * 1024

const ContextPayloadSchema = z.object({
  text: z.string().max(2000).default(''),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        text: z.string().max(1000),
      })
    )
    .max(12)
    .default([]),
  worker: z.custom<Profile>(),
  householdItems: z.array(z.custom<HouseholdItem>()).max(60).default([]),
  modules: z.array(z.custom<LearningModule>()).max(60).default([]),
  progress: z.array(z.custom<WorkerModuleProgress>()).max(60).default([]),
  opportunities: z.array(z.custom<Opportunity>()).max(60).default([]),
  applications: z.array(z.custom<Application>()).max(60).default([]),
  contextHint: z
    .object({
      page: z.enum([
        'learn',
        'opportunities',
        'opportunity-detail',
        'assignments',
        'onboarding',
        'other',
      ]),
      opportunityId: z.string().optional(),
      applicationId: z.string().optional(),
      presetPrompt: z.string().max(300).optional(),
      focusTopic: z
        .enum(['household', 'schedule', 'rights', 'matching', 'emergency'])
        .optional(),
    })
    .optional(),
})

const GeminiAssistantRawSchema = z.object({
  reply: z.string().min(1),
  language: z.enum(['my', 'en', 'mixed']).default('my'),
  transcript: z.string().optional(),
  citationIds: z.array(z.string()).default([]),
  appliedMutations: z.array(AssistantAppliedMutationSchema).default([]),
  confirmActions: z.array(AssistantConfirmActionSchema).default([]),
})

async function callGeminiAssistant(params: {
  payload: z.infer<typeof ContextPayloadSchema>
  audioBase64?: string
  audioMime?: string
}): Promise<AssistantTurnResponse | null> {
  const apiKey = getGeminiApiKey()
  if (!apiKey) return null

  const { payload, audioBase64, audioMime } = params
  const ragPreview = retrieveVerifiedGuidance(payload.text, 4)

  const systemPrompt = [
    'You are LatTwel Intelligence, a warm, practical, Burmese-first personal assistant for Workers balancing caregiving and handmade craft production.',
    'Follow canonical terms: Worker (not woman/mother), Vendor, Opportunity, Application, Daily Plan, Household Routine, Verified Guidance.',
    'Mirror the Worker language (Burmese, English, or mixed).',
    'STRICT SAFETY & TRUST RULES:',
    '1. Never invent legal citations. Only cite IDs from the provided VERIFIED_GUIDANCE list. If a legal/tax/visa question is outside those docs, say so honestly and mark it as non-legal-advice.',
    '2. Never auto-apply to an Opportunity. Only emit confirm_apply_opportunity in confirmActions if worker.is_work_ready is true and daily_minutes >= opportunity.daily_minutes_needed.',
    '3. Keep appliedMutations strictly to household items, daily plan updates, or profile preferences (location, work_mode, daily_minutes, busy_hours).',
    '4. If audio is provided, transcribe what the Worker said into "transcript".',
    '',
    'WORKER_PROFILE:',
    JSON.stringify({
      id: payload.worker.id,
      name: payload.worker.name,
      skills: payload.worker.skills,
      is_work_ready: payload.worker.is_work_ready,
      daily_minutes: payload.worker.daily_minutes,
      busy_hours: payload.worker.busy_hours,
      skill_goal: payload.worker.skill_goal,
      location: payload.worker.location ?? null,
      work_mode: payload.worker.work_mode ?? 'remote',
    }),
    'HOUSEHOLD_ROUTINE:',
    JSON.stringify(
      payload.householdItems.slice(0, 20).map((i) => ({
        id: i.id,
        title: i.title,
        category: i.category,
        time_window: i.time_window,
        estimated_minutes: i.estimated_minutes,
        done: i.done,
      }))
    ),
    'LEARNING_MODULES (incomplete first):',
    JSON.stringify(
      payload.modules.slice(0, 18).map((m) => ({
        id: m.id,
        skill: m.skill,
        title: m.title,
        duration_minutes: m.duration_minutes,
      }))
    ),
    'OPEN_OPPORTUNITIES:',
    JSON.stringify(
      payload.opportunities
        .filter((o) => o.status === 'open')
        .slice(0, 10)
        .map((o) => ({
          id: o.id,
          title: o.title,
          skill_required: o.skill_required,
          pay_amount_mmk: o.pay_amount_mmk,
          daily_minutes_needed: o.daily_minutes_needed,
          deadline_date: o.deadline_date,
          work_mode: o.work_mode ?? 'remote',
          location: o.location ?? null,
        }))
    ),
    'VERIFIED_GUIDANCE_DOCS:',
    JSON.stringify(
      ragPreview.matches.map((c) => ({
        id: c.id,
        titleEn: c.sourceTitleEn,
        summaryMy: c.summaryMy,
        summaryEn: c.summaryEn,
      }))
    ),
    'RECENT_HISTORY:',
    JSON.stringify(payload.history.slice(-6)),
    'CONTEXT_HINT:',
    JSON.stringify(payload.contextHint ?? null),
    '',
    'Return strictly JSON matching: { "reply": string, "language": "my"|"en"|"mixed", "transcript"?: string, "citationIds": string[], "appliedMutations": [...], "confirmActions": [...] }.',
  ].join('\n')

  const parts: Array<Record<string, unknown>> = [{ text: systemPrompt }]
  if (audioBase64 && audioMime) {
    parts.push({
      inlineData: {
        mimeType: audioMime,
        data: audioBase64,
      },
    })
    parts.push({
      text: payload.text.trim()
        ? `Spoken audio plus note: ${payload.text}`
        : 'Listen to the Worker audio and respond helpfully in the same language.',
    })
  } else {
    parts.push({ text: `Worker message: ${payload.text}` })
  }

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 15000)

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(getGeminiModel())}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [{ parts }],
          generationConfig: {
            responseMimeType: 'application/json',
            temperature: 0.35,
          },
        }),
      }
    )

    if (!res.ok) return null
    const data = await res.json()
    const rawText: string | undefined =
      data?.candidates?.[0]?.content?.parts?.[0]?.text
    if (!rawText) return null

    const parsed = GeminiAssistantRawSchema.safeParse(JSON.parse(rawText))
    if (!parsed.success) return null

    const effectiveText = [payload.text, parsed.data.transcript ?? '']
      .join(' ')
      .trim()

    // Deterministic safety & RAG grounding ALWAYS run outside the LLM
    const safetyAlerts = detectSafetyAlerts(effectiveText)
    const deterministicRag = retrieveVerifiedGuidance(effectiveText, 3)

    const validIds = getAllGuidanceIds()
    const citationMap = new Map(
      deterministicRag.matches.map((doc) => [doc.id, doc])
    )
    for (const id of parsed.data.citationIds) {
      if (validIds.has(id) && !citationMap.has(id)) {
        const doc = getGuidanceById(id)
        if (doc) citationMap.set(id, doc)
      }
    }
    for (const alert of safetyAlerts) {
      if (alert.citationId && !citationMap.has(alert.citationId)) {
        const doc = getGuidanceById(alert.citationId)
        if (doc) citationMap.set(doc.id, doc)
      }
    }

    // Filter confirm_apply_opportunity so LLM can never bypass Work-Ready gate
    const filteredConfirm = parsed.data.confirmActions.filter((action) => {
      if (action.type !== 'confirm_apply_opportunity') return true
      const opp = payload.opportunities.find((o) => o.id === action.opportunityId)
      if (!opp) return false
      const hasSkill = payload.worker.skills
        .map((s) => s.toLowerCase())
        .includes(opp.skill_required.toLowerCase())
      return (
        Boolean(payload.worker.is_work_ready && hasSkill) &&
        payload.worker.daily_minutes >= opp.daily_minutes_needed
      )
    })

    const planMutation = parsed.data.appliedMutations.find(
      (m) => m.type === 'update_daily_plan'
    )

    return AssistantTurnResponseSchema.parse({
      reply: parsed.data.reply,
      language: parsed.data.language,
      transcript: parsed.data.transcript,
      safetyAlerts,
      citations: Array.from(citationMap.values()).slice(0, 3),
      outOfCorpusLegal: deterministicRag.outOfCorpusLegal,
      appliedMutations: parsed.data.appliedMutations,
      confirmActions: filteredConfirm,
      updatedDailyPlan:
        planMutation && planMutation.type === 'update_daily_plan'
          ? {
              source: 'gemini',
              generatedAt: new Date().toISOString(),
              summary: planMutation.summary,
              sessions: planMutation.sessions,
            }
          : undefined,
      source: 'gemini',
    })
  } catch {
    return null
  } finally {
    clearTimeout(timeout)
  }
}

export async function POST(request: Request) {
  try {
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
        return Response.json(
          { error: 'LatTwel Intelligence is available for Workers only.' },
          { status: 403 }
        )
      }
    }

    const contentType = request.headers.get('content-type') || ''
    let rawPayload: unknown
    let audioBase64: string | undefined
    let audioMime: string | undefined

    if (contentType.includes('multipart/form-data')) {
      const declaredLen = Number(request.headers.get('content-length') || '0')
      if (declaredLen > MAX_MULTIPART_BYTES) {
        return Response.json({ error: 'Audio upload exceeds 5 MB limit.' }, { status: 413 })
      }
      const stream = request.body?.getReader()
      if (!stream) {
        return Response.json({ error: 'Empty request body.' }, { status: 400 })
      }
      const chunks: Uint8Array<ArrayBuffer>[] = []
      let total = 0
      for (;;) {
        const { value, done } = await stream.read()
        if (done) break
        total += value.byteLength
        if (total > MAX_MULTIPART_BYTES) {
          await stream.cancel()
          return Response.json({ error: 'Audio upload exceeds 5 MB limit.' }, { status: 413 })
        }
        chunks.push(new Uint8Array(value))
      }

      const form = await new Response(new Blob(chunks), {
        headers: { 'Content-Type': contentType },
      }).formData()

      const jsonField = form.get('payload')
      if (typeof jsonField !== 'string') {
        return Response.json({ error: 'Missing payload field.' }, { status: 400 })
      }
      rawPayload = JSON.parse(jsonField)

      const audioFile = form.get('audio')
      if (audioFile instanceof File) {
        if (audioFile.size > MAX_AUDIO_BYTES) {
          return Response.json({ error: 'Audio clip exceeds 5 MB.' }, { status: 413 })
        }
        const bytes = new Uint8Array(await audioFile.arrayBuffer())
        if (!validateAudioMagicBytes(bytes, audioFile.type)) {
          return Response.json({ error: 'Unsupported or invalid audio file.' }, { status: 400 })
        }
        audioBase64 = Buffer.from(bytes).toString('base64')
        audioMime = normalizeAudioMime(audioFile.type)
      }
    } else {
      rawPayload = await request.json()
    }

    const parsed = ContextPayloadSchema.safeParse(rawPayload)
    if (!parsed.success) {
      return Response.json(
        { error: 'Invalid assistant request payload.' },
        { status: 400 }
      )
    }

    const geminiResult = await callGeminiAssistant({
      payload: parsed.data,
      audioBase64,
      audioMime,
    })

    if (geminiResult) {
      return Response.json(geminiResult)
    }

    const fallbackText =
      parsed.data.text.trim() ||
      (audioBase64
        ? 'အသံဖိုင်ကို အစမ်းစနစ်တွင် စာသားပြောင်းရန် Gemini API Key လိုအပ်ပါသည်။'
        : '')

    const fallbackResult = runDeterministicAssistant({
      text: fallbackText,
      worker: parsed.data.worker,
      householdItems: parsed.data.householdItems,
      modules: parsed.data.modules,
      progress: parsed.data.progress,
      opportunities: parsed.data.opportunities,
      applications: parsed.data.applications,
      contextHint: parsed.data.contextHint,
    })

    return Response.json(fallbackResult)
  } catch {
    return Response.json(
      { error: 'Unable to process assistant request.' },
      { status: 500 }
    )
  }
}
