import { advisorTurn } from '@/lib/ai/advisor-turn'
import { bounded } from '@/lib/ai/advisor'
import { z } from 'zod'
import { createServerSupabaseClient } from '@/lib/supabase/server'
import {
  callGeminiGenerateContentWithFallback,
  getGeminiModelCandidates,
  normalizeAudioMime,
  validateAudioMagicBytes,
  validateImageMagicBytes,
} from '@/lib/ai/gemini'
import { runDeterministicAssistant } from '@/lib/ai/fallback-orchestrator'
import {
  getAllGuidanceIds,
  getGuidanceById,
  retrieveVerifiedGuidance,
} from '@/lib/ai/retriever'
import { buildReadinessBridge, evaluateOpportunityFit } from '@/lib/domain/matching'
import { detectSafetyAlerts } from '@/lib/ai/safety'
import { aiLanguageInstruction, replyMatchesLanguage, resolveAiLanguage } from '@/lib/ai/language'
import {
  getMyanmarNow,
  isAlarmRequest,
  parseClockTime,
  parseRelativeSeconds,
} from '@/lib/ai/time-parser'
import {
  AssistantAppliedMutationSchema,
  AssistantConfirmActionSchema,
  AssistantTurnResponseSchema,
  type AssistantAppliedMutation,
  type AssistantConfirmAction,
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
  language: z.enum(['my','en']).optional(),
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

const GeminiCoreSchema = z.object({
  reply: z.string().min(1),
  language: z.enum(['my', 'en', 'mixed']).default('my'),
  transcript: z.string().optional(),
  citationIds: z.array(z.string()).default([]),
  appliedMutations: z.array(z.unknown()).default([]),
  confirmActions: z.array(z.unknown()).default([]),
})

function extractJsonText(rawText: string): unknown {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim()
  return JSON.parse(cleaned)
}

async function callGeminiAssistant(params: {
  payload: z.infer<typeof ContextPayloadSchema>
  audioBase64?: string
  audioMime?: string
  imageBase64?: string
  imageMime?: string
}): Promise<AssistantTurnResponse | null> {
  const { payload, audioBase64, audioMime, imageBase64, imageMime } = params
  const resolvedLanguage = resolveAiLanguage({
    text: payload.text,
    selectedLanguage: payload.language,
    defaultLanguage: 'my',
  })
  payload.language = resolvedLanguage
  const hasTextQuery = payload.text.trim().length > 0
  const initialRag = hasTextQuery
    ? retrieveVerifiedGuidance(payload.text, 3)
    : { matches: [], topScore: 0, confident: false, outOfCorpusLegal: false }

  const completedModuleIds = new Set(
    payload.progress.filter((p) => p.completed).map((p) => p.module_id)
  )
  const remainingModules = payload.modules.filter(
    (m) => !completedModuleIds.has(m.id)
  )
  const appliedOpportunityIds = new Set(
    payload.applications.map((a) => a.opportunity_id)
  )
  const openOpportunitiesWithFit = payload.opportunities
    .filter((o) => o.status === 'open')
    .slice(0, 12)
    .map((o) => {
      const fit = evaluateOpportunityFit(
        payload.worker,
        o,
        payload.householdItems
      )
      const bridge = buildReadinessBridge(
        payload.worker,
        o,
        payload.modules,
        payload.progress
      )
      return {
        id: o.id,
        title: o.title,
        skill_required: o.skill_required,
        pay_amount_mmk: o.pay_amount_mmk,
        daily_minutes_needed: o.daily_minutes_needed,
        deadline_date: o.deadline_date,
        work_mode: o.work_mode ?? 'remote',
        location: o.location ?? null,
        alreadyApplied: appliedOpportunityIds.has(o.id),
        eligible: fit.match.eligible,
        fitScore: fit.fitScore,
        workloadFit: fit.workloadFit,
        locationFit: fit.locationFit,
        workModeFit: fit.workModeFit,
        reasonsMy: fit.reasonsMy,
        missingModulesCount: bridge.missingModules.length,
        estimatedBridgeDays: bridge.estimatedDays,
        readinessSummaryMy: bridge.summaryMy,
      }
    })

  const buildSystemPrompt = (guidanceDocs: ReturnType<typeof retrieveVerifiedGuidance>['matches']) =>
    [
      'You are LatTwel Intelligence, a warm, empathetic, practical personal assistant for Workers in Myanmar balancing caregiving, household routines, skill learning, and handmade craft production.',
      'Follow canonical terms: Worker (never say woman/mother/housewife), Vendor, Opportunity, Application, Daily Plan, Household Routine, Verified Guidance.',
      'CONVERSATION & LANGUAGE RULES:',
      `SELECTED RESPONSE LANGUAGE: ${resolvedLanguage === 'en' ? 'English' : 'Burmese (Myanmar Unicode)'}. ${aiLanguageInstruction(resolvedLanguage)} Keep replies warm, concise and voice-friendly. Never change language solely because database or tool results are in English.`,
      '- AUDIO TRANSCRIPTION (when audio is attached): Transcribe the exact spoken words into "transcript" using clean Myanmar Unicode (never Zawgyi, never romanized). Pay close attention to LatTwel domain terms: LatTwel, ဇာထိုး, ပန်းထိုး, တက်တင်း, နေ့စဉ်အစီအစဉ်, အိမ်မှုကိစ္စ, ဈေးဝယ်စာရင်း, KBZPay, WavePay, OTP, စပေါ်ငွေ, MMK.',
      '- CRAFT PHOTO COACH (when an image is attached): Warmly inspect the Worker handmade craft photo (stitch neatness, flat edges, yarn ends woven in, visual quality, approximate count if multiple pieces). Praise her effort first in natural spoken Burmese, give 1-2 gentle polish tips, and clearly tell her whether it looks ready to submit as a Practice Sample or Work Submission.',
      '- MMK BUDGET MEAL PLANNER (when MMK budget, family size, or ingredients on hand are mentioned): Suggest practical Myanmar home-cooked meals within that MMK budget using ingredients on hand, estimate total market cost in MMK, and add both a "meal" item and itemized "grocery" item into appliedMutations.add_household_items.',
      '- RECURRING DAILY ROUTINES: If the Worker says a task repeats every day (e.g. "daily", "every day", "every morning", "နေ့စဉ်", "နေ့တိုင်း"), include "[daily]" inside the item notes field so it automatically repeats every day.',
      'STRICT SAFETY & TRUST RULES:',
      '1. Never invent legal citations. Only cite IDs from VERIFIED_GUIDANCE_DOCS. Ground Mode 2 (Rights & Safety) answers in VERIFIED_GUIDANCE_DOCS summary and keyPointsMy/keyPointsEn. If a legal/tax/visa question is outside those docs, say so honestly and note it is not formal legal advice.',
      '2. Never auto-apply to an Opportunity. Only emit "confirm_apply_opportunity" in confirmActions if alreadyApplied is false AND eligible is true (worker.is_work_ready is true AND worker.daily_minutes >= opportunity.daily_minutes_needed). Ground Mode 3 (Software/Opportunities) advice in OPEN_OPPORTUNITIES_WITH_FIT, REMAINING_MODULES, and MY_APPLICATIONS.',
      '3. Keep appliedMutations strictly to these exact shapes:',
      '   - {"type":"add_household_items","items":[{"title":"...","category":"chore"|"meal"|"grocery"|"family","time_window":"05:00","estimated_minutes":20,"notes":""}]} (IMPORTANT: When the Worker asks for an alarm or reminder at a clock time like "5am", "2:40 PM", or "မနက် ၅ နာရီ", ALWAYS put the exact 24-hour HH:MM time like "05:00" or "14:40" in time_window so the automatic spoken alarm fires on time!)',
      '   - {"type":"toggle_household_item","itemId":"...","done":true}',
      '   - {"type":"remove_household_item","itemId":"..."}',
      '   - {"type":"update_daily_plan","summary":"...","sessions":[{"day":1,"timeWindow":"...","moduleId":"..."|null,"title":"...","durationMinutes":30,"focus":"..."}]}',
      '   - {"type":"update_preferences","daily_minutes":30,"busy_hours":"...","location":"...","work_mode":"remote"|"pickup"|"hybrid"}',
      '    (NOTE: Always emit exact 24-hour HH:MM in time_window when an alarm or reminder is requested, using CURRENT_MYANMAR_TIME to resolve relative times like "in 1 minute".)',
      '',
      `CURRENT_MYANMAR_TIME: ${getMyanmarNow().dateKey} ${getMyanmarNow().hhmmss} (Asia/Yangon)`,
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
      'REMAINING_MODULES:',
      JSON.stringify(
        remainingModules.slice(0, 18).map((m) => ({
          id: m.id,
          skill: m.skill,
          title: m.title,
          duration_minutes: m.duration_minutes,
        }))
      ),
      'MY_APPLICATIONS:',
      JSON.stringify(
        payload.applications.slice(0, 12).map((a) => ({
          id: a.id,
          opportunity_id: a.opportunity_id,
          status: a.status,
        }))
      ),
      'OPEN_OPPORTUNITIES_WITH_FIT:',
      JSON.stringify(openOpportunitiesWithFit),
      guidanceDocs.length === 0
        ? 'VERIFIED_GUIDANCE_DOCS: [] (No guidance docs retrieved for this turn — return citationIds: [] and do not bring up rights/safety docs unless asked.)'
        : `VERIFIED_GUIDANCE_DOCS:\n${JSON.stringify(
            guidanceDocs.map((c) => ({
              id: c.id,
              titleMy: c.sourceTitleMy,
              titleEn: c.sourceTitleEn,
              summaryMy: c.summaryMy,
              summaryEn: c.summaryEn,
              keyPointsMy: c.keyPointsMy,
              keyPointsEn: c.keyPointsEn,
            }))
          )}`,
      'RECENT_HISTORY:',
      JSON.stringify(payload.history.slice(-6)),
      'CONTEXT_HINT:',
      JSON.stringify(payload.contextHint ?? null),
      '',
      'Return strictly JSON matching: { "reply": string, "language": "my"|"en"|"mixed", "transcript"?: string, "citationIds": string[], "appliedMutations": [...], "confirmActions": [...] }.',
    ].join('\n')

  const invokeGemini = async (
    parts: Array<Record<string, unknown>>
  ): Promise<z.infer<typeof GeminiCoreSchema> | null> => {
    const res = await callGeminiGenerateContentWithFallback(
      getGeminiModelCandidates(),
      {
        contents: [{ parts }],
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.35,
        },
      },
      18000
    )
    if (!res.ok) return null
    const data = res.data as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>
    }
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text
    if (!rawText) return null
    const parsed = GeminiCoreSchema.safeParse(extractJsonText(rawText))
    if (!parsed.success) return null
    return {
      ...parsed.data,
      language: resolvedLanguage,
    }
  }

  const parts: Array<Record<string, unknown>> = [
    { text: buildSystemPrompt(initialRag.matches) },
  ]
  if (imageBase64 && imageMime) {
    parts.push({
      inlineData: {
        mimeType: imageMime,
        data: imageBase64,
      },
    })
  }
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
        : 'Listen carefully to the Worker audio, transcribe it verbatim into "transcript", and reply warmly and helpfully in the requested language.',
    })
  } else if (imageBase64 && imageMime) {
    parts.push({
      text: payload.text.trim()
        ? `Worker attached a craft photo and asks: ${payload.text}`
        : 'Worker attached a handmade craft photo. Inspect its neatness, edges, yarn ends, and readiness to submit to a Vendor, and reply warmly in the requested language.',
    })
  } else {
    parts.push({ text: `Worker message: ${payload.text}` })
  }

  try {
    let coreData = await invokeGemini(parts)
    if (!coreData) return null
    if (!replyMatchesLanguage(coreData.reply, resolvedLanguage)) return null

    const effectiveText = [payload.text, coreData.transcript ?? '']
      .join(' ')
      .trim()

    // Deterministic safety & RAG grounding ALWAYS run outside the LLM
    const safetyAlerts = detectSafetyAlerts(effectiveText)
    const deterministicRag = retrieveVerifiedGuidance(effectiveText, 3)
    const retrievedDocsMap = new Map(
      deterministicRag.matches.map((doc) => [doc.id, doc])
    )
    for (const alert of safetyAlerts) {
      if (alert.citationId && !retrievedDocsMap.has(alert.citationId)) {
        const doc = getGuidanceById(alert.citationId)
        if (doc) retrievedDocsMap.set(doc.id, doc)
      }
    }

    // Pass 2 for audio-only turns that transcribed into a real RAG or safety query
    if (
      Boolean(audioBase64) &&
      !hasTextQuery &&
      initialRag.matches.length === 0 &&
      (deterministicRag.confident || safetyAlerts.length > 0) &&
      retrievedDocsMap.size > 0
    ) {
      const pass2Docs = Array.from(retrievedDocsMap.values()).slice(0, 3)
      const pass2Transcript = coreData.transcript ?? effectiveText
      const pass2Parts: Array<Record<string, unknown>> = [
        { text: buildSystemPrompt(pass2Docs) },
        { text: `Worker message (transcribed from voice): ${pass2Transcript}` },
      ]
      const pass2Core = await invokeGemini(pass2Parts)
      if (pass2Core) {
        coreData = {
          ...pass2Core,
          transcript: pass2Core.transcript ?? coreData.transcript,
        }
      }
    }

    // Validate mutations and confirmActions individually so one minor mismatch never discards the turn
    const validMutations: AssistantAppliedMutation[] = []
    for (const item of coreData.appliedMutations) {
      const m = AssistantAppliedMutationSchema.safeParse(item)
      if (m.success) validMutations.push(m.data)
    }

    const validConfirms: AssistantConfirmAction[] = []
    for (const item of coreData.confirmActions) {
      const c = AssistantConfirmActionSchema.safeParse(item)
      if (c.success) validConfirms.push(c.data)
    }

    // Deterministic alarm safety net:
    // 1) Relative seconds ("after 5 sec") always emit time_window: "in Xs" so client starts exact countdown.
    // 2) Clock/minute alarms guarantee an add_household_items mutation with HH:MM.
    const relSecs = isAlarmRequest(effectiveText)
      ? parseRelativeSeconds(effectiveText)
      : null
    const parsedAlarmTime = isAlarmRequest(effectiveText)
      ? parseClockTime(effectiveText)
      : null

    if (relSecs !== null) {
      const hasRelAdd = validMutations.some(
        (m) =>
          m.type === 'add_household_items' &&
          m.items.some((it) => parseRelativeSeconds(it.time_window) !== null)
      )
      if (!hasRelAdd) {
        validMutations.push({
          type: 'add_household_items',
          items: [
            {
              title: effectiveText.slice(0, 120),
              category: 'chore',
              time_window: `in ${relSecs}s`,
              estimated_minutes: 10,
              notes: '',
            },
          ],
        })
      }
    } else if (parsedAlarmTime) {
      const hasTimedAdd = validMutations.some(
        (m) =>
          m.type === 'add_household_items' &&
          m.items.some((it) => parseClockTime(it.time_window) !== null)
      )
      if (!hasTimedAdd) {
        const isDaily = /daily|every\s*day|နေ့စဉ်|နေ့တိုင်း/i.test(effectiveText)
        validMutations.push({
          type: 'add_household_items',
          items: [
            {
              title: effectiveText.slice(0, 120),
              category: 'chore',
              time_window: parsedAlarmTime.label,
              estimated_minutes: 15,
              notes: isDaily ? '[daily]' : '',
            },
          ],
        })
      }
    }

    const validIds = getAllGuidanceIds()
    const shouldAttachRag =
      deterministicRag.confident ||
      (deterministicRag.outOfCorpusLegal && deterministicRag.matches.length > 0)
    const retrievedIds = new Set(
      shouldAttachRag ? deterministicRag.matches.map((doc) => doc.id) : []
    )
    const alertCitationIds = new Set(
      safetyAlerts
        .map((a) => a.citationId)
        .filter((id): id is string => Boolean(id))
    )

    const citationMap = new Map(
      shouldAttachRag
        ? deterministicRag.matches.map((doc) => [doc.id, doc])
        : []
    )
    for (const id of coreData.citationIds) {
      if (
        validIds.has(id) &&
        (retrievedIds.has(id) || alertCitationIds.has(id)) &&
        !citationMap.has(id)
      ) {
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
    const filteredConfirm = validConfirms.filter((action) => {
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

    const planMutation = validMutations.find(
      (m) => m.type === 'update_daily_plan'
    )

    return AssistantTurnResponseSchema.parse({
      reply: coreData.reply,
      language: coreData.language,
      transcript: coreData.transcript,
      safetyAlerts,
      citations: Array.from(citationMap.values()).slice(0, 3),
      outOfCorpusLegal: deterministicRag.outOfCorpusLegal,
      appliedMutations: validMutations,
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
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createServerSupabaseClient()
    let sessionKey = 'preview'
    if (supabase) {
      const {
        data: { user },
      } = await bounded(supabase.auth.getUser(), 5000)
      if (!user) {
        return Response.json({ error: 'Sign in required.' }, { status: 401 })
      }
      sessionKey = user.id
      const { data: profile } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', user.id)
        .abortSignal(AbortSignal.timeout(5000))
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
    let imageBase64: string | undefined
    let imageMime: string | undefined

    if (contentType.includes('multipart/form-data')) {
      const declaredLen = Number(request.headers.get('content-length') || '0')
      if (declaredLen > MAX_MULTIPART_BYTES) {
        return Response.json({ error: 'Upload exceeds 5 MB limit.' }, { status: 413 })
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
          return Response.json({ error: 'Upload exceeds 5 MB limit.' }, { status: 413 })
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

      const imageFile = form.get('image')
      if (imageFile instanceof File) {
        if (imageFile.size > MAX_AUDIO_BYTES) {
          return Response.json({ error: 'Photo exceeds 5 MB limit.' }, { status: 413 })
        }
        const bytes = new Uint8Array(await imageFile.arrayBuffer())
        if (!validateImageMagicBytes(bytes, imageFile.type)) {
          return Response.json(
            { error: 'Please upload a valid JPG, PNG, or WebP craft photo.' },
            { status: 400 }
          )
        }
        imageBase64 = Buffer.from(bytes).toString('base64')
        imageMime = normalizeAudioMime(imageFile.type)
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

    if (!audioBase64 && !imageBase64) {
      const advice = await advisorTurn(parsed.data, supabase, sessionKey)
      if (advice) return Response.json(advice)
    }

    const geminiResult = await callGeminiAssistant({
      payload: parsed.data,
      audioBase64,
      audioMime,
      imageBase64,
      imageMime,
    })

    if (geminiResult) {
      if (audioBase64 && geminiResult.transcript && !imageBase64) {
        const advice = await advisorTurn({...parsed.data, text:geminiResult.transcript.slice(0,2000)}, supabase, sessionKey)
        if (advice) return Response.json({...advice, transcript:geminiResult.transcript})
      }
      return Response.json(geminiResult)
    }

    const fallbackText =
      parsed.data.text.trim() ||
      (imageBase64
        ? 'လက်မှုလက်ရာ ဓာတ်ပုံ စစ်ဆေးရန်'
        : audioBase64
          ? 'အသံဖိုင်ကို အစမ်းစနစ်တွင် စာသားပြောင်းရန် Gemini API Key လိုအပ်ပါသည်။'
          : '')

    const fallbackResult = runDeterministicAssistant({
      language: parsed.data.language,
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
