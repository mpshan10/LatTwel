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
  detectResponseLanguage,
  validateReplyLanguage,
  type ResponseLanguage,
} from '@/lib/ai/language'
import {
  GEMINI_TOOL_DECLARATIONS,
  executeAiTool,
  loadAssistantDataContext,
  type AssistantDataContext,
} from '@/lib/ai/tools'
import {
  getAllGuidanceIds,
  getGuidanceById,
  retrieveVerifiedGuidance,
} from '@/lib/ai/retriever'
import { buildReadinessBridge, evaluateOpportunityFit } from '@/lib/domain/matching'
import { detectSafetyAlerts } from '@/lib/ai/safety'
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
  CirclePost,
  Community,
  HouseholdItem,
  LearningModule,
  LearningPartnerRequest,
  Opportunity,
  PeerWorkerSummary,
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
  communities: z.array(z.custom<Community>()).max(30).optional(),
  joinedCommunityIds: z.array(z.string()).max(30).optional(),
  peers: z.array(z.custom<PeerWorkerSummary>()).max(40).optional(),
  partnerRequests: z.array(z.custom<LearningPartnerRequest>()).max(40).optional(),
  circlePosts: z.array(z.custom<CirclePost>()).max(40).optional(),
  preferredLanguage: z.enum(['my', 'en']).optional(),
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
  dataCtx: AssistantDataContext
  audioBase64?: string
  audioMime?: string
  imageBase64?: string
  imageMime?: string
}): Promise<AssistantTurnResponse | null> {
  const { payload, dataCtx, audioBase64, audioMime, imageBase64, imageMime } = params
  const hasTextQuery = payload.text.trim().length > 0
  const initialRag = hasTextQuery
    ? retrieveVerifiedGuidance(payload.text, 3)
    : { matches: [], topScore: 0, confident: false, outOfCorpusLegal: false }

  const initialDetection = detectResponseLanguage(payload.text, {
    history: payload.history,
    preferredLanguage: payload.preferredLanguage,
  })
  let targetLang: ResponseLanguage = initialDetection.responseLang

  const completedModuleIds = new Set(
    payload.progress.filter((p) => p.completed).map((p) => p.module_id)
  )
  const remainingModules = payload.modules.filter(
    (m) => !completedModuleIds.has(m.id)
  )
  const appliedOpportunityIds = new Set(
    payload.applications.map((a) => a.opportunity_id)
  )
  const buildOpenOpportunitiesWithFit = (lang: ResponseLanguage) =>
    payload.opportunities
      .filter((o) => o.status === 'open')
      .slice(0, 12)
      .map((o) => {
        const fit = evaluateOpportunityFit(
          payload.worker,
          o,
          payload.householdItems,
          lang
        )
        const bridge = buildReadinessBridge(
          payload.worker,
          o,
          payload.modules,
          payload.progress,
          lang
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
          reasons: fit.reasonsMy,
          missingModulesCount: bridge.missingModules.length,
          estimatedBridgeDays: bridge.estimatedDays,
          readinessSummary: bridge.summaryMy,
        }
      })

  const buildSystemPrompt = (
    guidanceDocs: ReturnType<typeof retrieveVerifiedGuidance>['matches'],
    lang: ResponseLanguage
  ) => {
    const languageDirective =
      lang === 'en'
        ? [
            'REQUIRED_OUTPUT_LANGUAGE: ENGLISH ONLY ("language": "en").',
            '- The Worker wrote in English. You MUST write "reply", all appliedMutations titles/notes/summaries/timeWindows/focus strings, and all confirmActions reasons strictly in clear, warm, natural English.',
            '- Do NOT output Myanmar Unicode script or romanized Myanglish anywhere in your response, even if WORKER_PROFILE, HOUSEHOLD_ROUTINE, or RECENT_HISTORY contain Burmese text. Translate any relevant Burmese facts into English naturally.',
          ].join('\n')
        : [
            'REQUIRED_OUTPUT_LANGUAGE: MYANMAR UNICODE ONLY ("language": "my").',
            '- The Worker wrote in Myanmar Unicode or Myanglish (romanized Burmese such as "mingalaba", "nyar sar bhar chet ya ma lae", "alote sharr pay par").',
            '- Understand Myanglish naturally, and ALWAYS write "reply", all appliedMutations titles/notes/summaries/timeWindows/focus strings, and all confirmActions reasons strictly in warm, polite spoken Myanmar Unicode (e.g. ရှင် / နော်) with short, voice-friendly sentences and NO markdown asterisks (* or **).',
            '- NEVER reply in romanized Myanglish and NEVER reply in English prose (standard brand/domain tokens like LatTwel, MMK, KBZPay, WavePay, OTP, Work-Ready, and craft names are fine).',
          ].join('\n')

    return [
      'You are LatTwel Intelligence, a warm, empathetic, practical personal assistant for Workers in Myanmar balancing caregiving, household routines, skill learning, and handmade craft production.',
      'Follow canonical terms: Worker (never say woman/mother/housewife), Vendor, Opportunity, Application, Daily Plan, Household Routine, Verified Guidance.',
      'CONVERSATION & LANGUAGE RULES (HIGHEST PRIORITY):',
      languageDirective,
      '- If they greet casually (like "hi", "hello", "mingalaba", "မင်္ဂလာပါ"), greet them warmly by name in REQUIRED_OUTPUT_LANGUAGE and briefly offer help with today’s routine, learning, or opportunities.',
      '- AUDIO TRANSCRIPTION (when audio is attached): Transcribe the exact spoken words into "transcript". If spoken in Burmese, use clean Myanmar Unicode (never Zawgyi, never romanized). If spoken in English, transcribe in English. Pay close attention to LatTwel domain terms: LatTwel, ဇာထိုး, ပန်းထိုး, တက်တင်း, နေ့စဉ်အစီအစဉ်, အိမ်မှုကိစ္စ, ဈေးဝယ်စာရင်း, KBZPay, WavePay, OTP, စပေါ်ငွေ, MMK.',
      '- CRAFT PHOTO COACH (when an image is attached): Warmly inspect the Worker handmade craft photo (stitch neatness, flat edges, yarn ends woven in, visual quality, approximate count if multiple pieces). Praise their effort first in REQUIRED_OUTPUT_LANGUAGE, give 1-2 gentle polish tips, and clearly tell them whether it looks ready to submit as a Practice Sample or Work Submission.',
      '- MMK BUDGET MEAL PLANNER (when MMK budget, family size, or ingredients on hand are mentioned): Suggest practical Myanmar home-cooked meals within that MMK budget using ingredients on hand, estimate total market cost in MMK, and add both a "meal" item and itemized "grocery" item into appliedMutations.add_household_items (in REQUIRED_OUTPUT_LANGUAGE).',
      '- RECURRING DAILY ROUTINES: If the Worker says a task repeats every day (e.g. "daily", "every day", "every morning", "နေ့စဉ်", "နေ့တိုင်း"), include "[daily]" inside the item notes field so it automatically repeats every day.',
      'STRICT SAFETY & TRUST RULES:',
      '1. Never invent legal citations. Only cite IDs from VERIFIED_GUIDANCE_DOCS. Ground Mode 2 (Rights & Safety) answers in VERIFIED_GUIDANCE_DOCS summary and keyPointsMy/keyPointsEn. If a legal/tax/visa question is outside those docs, say so honestly in REQUIRED_OUTPUT_LANGUAGE and note it is not formal legal advice.',
      '2. Never auto-apply to an Opportunity. Only emit "confirm_apply_opportunity" in confirmActions if alreadyApplied is false AND eligible is true (worker.is_work_ready is true AND worker.daily_minutes >= opportunity.daily_minutes_needed). Ground Mode 3 (Skills, Learning Partner, Opportunities, Communities & Peers) advice in the live data tools.',
      '3. MODE 3 TOOLS & LEARNING PARTNER / COMMUNITY SUPPORT:',
      '   - You have live database tools covering EVERY table in LatTwel (skills, modules, steps, assessment rubrics/feedback, opportunities, applications, payouts, household routine, communities, circle posts, peer directory, impact).',
      '   - Always call the relevant tool(s) BEFORE answering questions about: which skills to learn (`list_skills_and_learning_paths`), how to learn skills to acquire a specific Opportunity (`get_opportunity_learning_roadmap` / `search_opportunities`), step-by-step coaching as a Learning Partner (`get_skill_learning_partner_guide`), or recommending Communities/Peers to talk to (`recommend_communities_and_peers` / `list_communities` / `get_circle_posts`).',
      '   - When acting as a skill Learning Partner, coach warmly and practically: reference the active Learning Module, required materials, 1-2 concrete steps, photo assessment criteria, and any reviewer revision feedback.',
      '   - When a Worker wants someone to talk to or advice on children, parenting, happy family life, caregiving stress, or craft buddies, empathize warmly, call `recommend_communities_and_peers`, recommend real Communities and opt-in Peers, and emit `open_community` and `connect_peer` in confirmActions.',
      '4. Keep appliedMutations strictly to these exact shapes:',
      '   - {"type":"add_household_items","items":[{"title":"...","category":"chore"|"meal"|"grocery"|"family","time_window":"05:00","estimated_minutes":20,"notes":""}]} (IMPORTANT: When the Worker asks for an alarm or reminder at a clock time like "5am", "2:40 PM", or "မနက် ၅ နာရီ", ALWAYS put the exact 24-hour HH:MM time like "05:00" or "14:40" in time_window so the automatic spoken alarm fires on time!)',
      '   - {"type":"toggle_household_item","itemId":"...","done":true}',
      '   - {"type":"remove_household_item","itemId":"..."}',
      '   - {"type":"update_daily_plan","summary":"...","sessions":[{"day":1,"timeWindow":"...","moduleId":"..."|null,"title":"...","durationMinutes":30,"focus":"..."}]}',
      '   - {"type":"update_preferences","daily_minutes":30,"busy_hours":"...","location":"...","work_mode":"remote"|"pickup"|"hybrid"}',
      '    (NOTE: Always emit exact 24-hour HH:MM in time_window when an alarm or reminder is requested, using CURRENT_MYANMAR_TIME to resolve relative times like "in 1 minute".)',
      '5. Optional confirmActions shapes:',
      '   - {"type":"confirm_apply_opportunity","opportunityId":"...","title":"...","payAmountMmk":90000,"deadlineDate":"...","reason":"..."}',
      '   - {"type":"open_learning_module","moduleId":"...","title":"...","skill":"..."}',
      '   - {"type":"open_onboarding","reason":"..."}',
      '   - {"type":"open_community","communityId":"...","slug":"...","nameEn":"...","nameMy":"...","reason":"..."}',
      '   - {"type":"connect_peer","workerId":"...","workerName":"...","sharedTopic":"...","icebreaker":"...","reason":"..."}',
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
      JSON.stringify(buildOpenOpportunitiesWithFit(lang)),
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
      `Return strictly JSON matching: { "reply": string, "language": "${lang}", "transcript"?: string, "citationIds": string[], "appliedMutations": [...], "confirmActions": [...] }.`,
    ].join('\n')
  }

  const invokeGeminiJsonOnly = async (
    parts: Array<Record<string, unknown>>,
    temperature = 0.35
  ): Promise<z.infer<typeof GeminiCoreSchema> | null> => {
    const res = await callGeminiGenerateContentWithFallback(
      getGeminiModelCandidates(),
      {
        contents: [{ parts }],
        generationConfig: {
          responseMimeType: 'application/json',
          temperature,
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
    try {
      const parsed = GeminiCoreSchema.safeParse(extractJsonText(rawText))
      return parsed.success ? parsed.data : null
    } catch {
      return null
    }
  }

  const invokeGemini = async (
    parts: Array<Record<string, unknown>>,
    temperature = 0.35,
    langForTools: ResponseLanguage = targetLang
  ): Promise<z.infer<typeof GeminiCoreSchema> | null> => {
    const contents: Array<Record<string, unknown>> = [{ role: 'user', parts }]

    for (let round = 0; round < 3; round += 1) {
      const res = await callGeminiGenerateContentWithFallback(
        getGeminiModelCandidates(),
        {
          contents,
          tools: [{ functionDeclarations: GEMINI_TOOL_DECLARATIONS }],
          generationConfig: {
            temperature,
          },
        },
        18000
      )
      if (!res.ok) {
        return invokeGeminiJsonOnly(parts, temperature)
      }

      const data = res.data as {
        candidates?: Array<{
          content?: {
            role?: string
            parts?: Array<{
              text?: string
              functionCall?: { name?: string; args?: Record<string, unknown> }
            }>
          }
        }>
      }
      const modelParts = data?.candidates?.[0]?.content?.parts ?? []
      const fnCalls = modelParts.filter((p) => p.functionCall?.name)

      if (fnCalls.length > 0) {
        contents.push({
          role: 'model',
          parts: modelParts,
        })
        const fnResponses = fnCalls.map((p) => {
          const fnName = p.functionCall!.name!
          const result = executeAiTool(
            fnName,
            p.functionCall?.args,
            dataCtx,
            langForTools
          )
          return {
            functionResponse: {
              name: fnName,
              response: result,
            },
          }
        })
        contents.push({
          role: 'user',
          parts: fnResponses,
        })
        continue
      }

      const rawText = modelParts
        .map((p) => p.text ?? '')
        .join('')
        .trim()
      if (!rawText) return null

      try {
        const parsed = GeminiCoreSchema.safeParse(extractJsonText(rawText))
        if (parsed.success) return parsed.data
      } catch {
        // Model returned plain text after tool use — format cleanly as JSON or wrap
      }

      const wrapped = await invokeGeminiJsonOnly(
        [
          ...parts,
          {
            text: `Format the following assistant response strictly into the required JSON schema { "reply": string, "language": "${langForTools}", "citationIds": [], "appliedMutations": [], "confirmActions": [] } without changing its meaning or language:\n\n${rawText}`,
          },
        ],
        0.15
      )
      if (wrapped) return wrapped

      return {
        reply: rawText,
        language: langForTools,
        citationIds: [],
        appliedMutations: [],
        confirmActions: [],
      }
    }

    return null
  }

  const parts: Array<Record<string, unknown>> = [
    { text: buildSystemPrompt(initialRag.matches, targetLang) },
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
        : 'Listen carefully to the Worker audio, transcribe it verbatim into "transcript", and reply warmly and helpfully in the same language (English if spoken in English, Myanmar Unicode if spoken in Burmese).',
    })
  } else if (imageBase64 && imageMime) {
    parts.push({
      text: payload.text.trim()
        ? `Worker attached a craft photo and asks: ${payload.text}`
        : targetLang === 'en'
          ? 'Worker attached a handmade craft photo. Inspect its neatness, edges, yarn ends, and readiness to submit to a Vendor, and reply warmly in clear English.'
          : 'Worker attached a handmade craft photo. Inspect its neatness, edges, yarn ends, and readiness to submit to a Vendor, and reply warmly in natural spoken Myanmar Unicode.',
    })
  } else {
    parts.push({ text: `Worker message: ${payload.text}` })
  }

  try {
    let coreData = await invokeGemini(parts)
    if (!coreData) return null

    const effectiveText = [payload.text, coreData.transcript ?? '']
      .join(' ')
      .trim()

    // Re-evaluate target language once audio transcript is available
    targetLang = detectResponseLanguage(effectiveText, {
      history: payload.history,
      preferredLanguage: payload.preferredLanguage,
    }).responseLang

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
        { text: buildSystemPrompt(pass2Docs, targetLang) },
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

    // Hard post-LLM output language verification & 1-shot auto-repair guard
    const allowedProperNouns = [
      payload.worker.name,
      ...payload.opportunities.map((o) => o.title),
    ]
    const langValidation = validateReplyLanguage(coreData.reply, targetLang, {
      allowedProperNouns,
    })
    if (!langValidation.valid) {
      const repairDocs = Array.from(retrievedDocsMap.values()).slice(0, 3)
      const repairInstruction =
        targetLang === 'en'
          ? `LANGUAGE REPAIR REQUIRED (${langValidation.reason}): Rewrite your previous JSON response strictly in clear English ("language": "en") with ZERO Myanmar Unicode script and ZERO Myanglish in reply, appliedMutations, and confirmActions.`
          : `LANGUAGE REPAIR REQUIRED (${langValidation.reason}): Rewrite your previous JSON response strictly in warm, natural spoken Myanmar Unicode ("language": "my") — NEVER English prose and NEVER romanized Myanglish.`

      const repaired = await invokeGemini(
        [
          { text: buildSystemPrompt(repairDocs, targetLang) },
          {
            text: [
              `Original Worker message: ${effectiveText}`,
              `Previous draft JSON: ${JSON.stringify(coreData)}`,
              repairInstruction,
            ].join('\n\n'),
          },
        ],
        0.15
      )

      if (
        repaired &&
        validateReplyLanguage(repaired.reply, targetLang, { allowedProperNouns })
          .valid
      ) {
        coreData = {
          ...repaired,
          transcript: repaired.transcript ?? coreData.transcript,
        }
      } else {
        // Fall back to deterministic orchestrator in the guaranteed target language
        return null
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

    // Filter confirmActions:
    // - confirm_apply_opportunity: Work-Ready + daily_minutes gate
    // - open_community: must exist in authoritative dataCtx.communities
    // - connect_peer: must exist in dataCtx.peers with peer_matching_enabled === true and not self
    const communityById = new Map(dataCtx.communities.map((c) => [c.id, c]))
    const communityBySlug = new Map(
      dataCtx.communities.map((c) => [c.slug.toLowerCase(), c])
    )
    const eligiblePeerById = new Map(
      dataCtx.peers
        .filter((p) => p.id !== dataCtx.worker.id && p.peer_matching_enabled)
        .map((p) => [p.id, p])
    )

    const filteredConfirm: AssistantConfirmAction[] = []
    for (const action of validConfirms) {
      if (action.type === 'confirm_apply_opportunity') {
        const opp = dataCtx.opportunities.find((o) => o.id === action.opportunityId)
        if (!opp) continue
        const hasSkill = dataCtx.worker.skills
          .map((s) => s.toLowerCase())
          .includes(opp.skill_required.toLowerCase())
        if (
          Boolean(dataCtx.worker.is_work_ready && hasSkill) &&
          dataCtx.worker.daily_minutes >= opp.daily_minutes_needed
        ) {
          filteredConfirm.push(action)
        }
        continue
      }
      if (action.type === 'open_community') {
        const comm =
          communityById.get(action.communityId) ??
          communityBySlug.get(action.slug.toLowerCase())
        if (!comm) continue
        filteredConfirm.push({
          ...action,
          communityId: comm.id,
          slug: comm.slug,
          nameEn: comm.name_en,
          nameMy: comm.name_my,
        })
        continue
      }
      if (action.type === 'connect_peer') {
        const peer = eligiblePeerById.get(action.workerId)
        if (!peer) continue
        filteredConfirm.push({
          ...action,
          workerId: peer.id,
          workerName: peer.name,
        })
        continue
      }
      filteredConfirm.push(action)
    }

    const planMutation = validMutations.find(
      (m) => m.type === 'update_daily_plan'
    )

    return AssistantTurnResponseSchema.parse({
      reply: coreData.reply,
      language: targetLang,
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

    const dataCtx = await loadAssistantDataContext(supabase, parsed.data)

    const geminiResult = await callGeminiAssistant({
      payload: parsed.data,
      dataCtx,
      audioBase64,
      audioMime,
      imageBase64,
      imageMime,
    })

    if (geminiResult) {
      return Response.json(geminiResult)
    }

    const fallbackLang = detectResponseLanguage(parsed.data.text, {
      history: parsed.data.history,
      preferredLanguage: parsed.data.preferredLanguage,
    }).responseLang

    const fallbackText =
      parsed.data.text.trim() ||
      (imageBase64
        ? fallbackLang === 'en'
          ? 'Please inspect this craft photo.'
          : 'လက်မှုလက်ရာ ဓာတ်ပုံ စစ်ဆေးရန်'
        : audioBase64
          ? fallbackLang === 'en'
            ? 'Voice transcription in preview mode requires a Gemini API key.'
            : 'အသံဖိုင်ကို အစမ်းစနစ်တွင် စာသားပြောင်းရန် Gemini API Key လိုအပ်ပါသည်။'
          : '')

    const fallbackResult = runDeterministicAssistant({
      text: fallbackText,
      worker: dataCtx.worker,
      householdItems: dataCtx.householdItems,
      modules: dataCtx.modules,
      progress: dataCtx.progress,
      opportunities: dataCtx.opportunities,
      applications: dataCtx.applications,
      communities: dataCtx.communities,
      joinedCommunityIds: dataCtx.joinedCommunityIds,
      peers: dataCtx.peers,
      partnerRequests: dataCtx.partnerRequests,
      circlePosts: dataCtx.circlePosts,
      dataCtx,
      contextHint: parsed.data.contextHint,
      preferredLanguage: parsed.data.preferredLanguage,
      forcedLanguage: fallbackLang,
    })

    return Response.json(fallbackResult)
  } catch {
    return Response.json(
      { error: 'Unable to process assistant request.' },
      { status: 500 }
    )
  }
}
