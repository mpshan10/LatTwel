import { NextResponse } from 'next/server'
import { z } from 'zod'
import {
  callGeminiGenerateContentWithFallback,
  getGeminiModelCandidates,
  isGeminiConfigured,
} from '@/lib/ai/gemini'
import {
  buildFallbackDailyPlan,
  GeminiScheduleOutputSchema,
} from '@/lib/domain/schedule'
import type { DailyPlan, HouseholdItem, LearningModule } from '@/types/domain'

const ScheduleRequestSchema = z.object({
  language: z.enum(['my', 'en']).default('my'),
  dailyMinutes: z.number().int().min(10).max(480),
  busyHours: z.string().max(300).default(''),
  skillGoal: z.string().min(1).max(60).default('crochet'),
  householdItems: z.array(z.custom<HouseholdItem>()).max(60).default([]),
  remainingModules: z.array(
    z.object({
      id: z.string(),
      skill: z.string(),
      title: z.string(),
      summary: z.string(),
      steps: z.array(z.string()).default([]),
      order_index: z.number().int(),
      duration_minutes: z.number().int().min(1),
      requires_practice_sample: z.boolean().default(false),
    })
  ),
})

async function generateWithGemini(input: {
  language: 'my' | 'en'
  dailyMinutes: number
  busyHours: string
  skillGoal: string
  householdItems: HouseholdItem[]
  remainingModules: LearningModule[]
}): Promise<DailyPlan | null> {
  if (!isGeminiConfigured()) {
    return null
  }

  const prompt = [
    'You are LatTwel Intelligence, a compassionate, practical daily learning planner for women balancing caregiving and flexible skill building.',
    `Create a concise multi-day Daily Plan for the skill "${input.skillGoal}".`,
    `Constraints:`,
    `- Worker's busy household hours to AVOID: "${input.busyHours || 'None specified'}"`,
    `- Active Household Routine blocks to AVOID: ${JSON.stringify(
      input.householdItems
        .filter((i) => !i.done)
        .slice(0, 12)
        .map((i) => ({ title: i.title, timeWindow: i.time_window, minutes: i.estimated_minutes }))
    )}`,
    `- Maximum duration per daily session: ${input.dailyMinutes} minutes`,
    `- Remaining incomplete Learning Modules (cover ONLY these, split across days if a module exceeds ${input.dailyMinutes} minutes):`,
    JSON.stringify(
      input.remainingModules.map((m) => ({
        moduleId: m.id,
        title: m.title,
        durationMinutes: m.duration_minutes,
        summary: m.summary,
        requiresPracticeSample: m.requires_practice_sample,
      }))
    ),
    `Write all user-facing strings (summary, timeWindow, title, focus) in ${input.language === 'en' ? 'English' : 'natural, polite Burmese (Myanmar Unicode)'}. Preserve user-provided names.`,
    'Return strictly JSON matching: { "summary": string, "sessions": [{ "day": number, "timeWindow": string, "moduleId": string | null, "title": string, "durationMinutes": number, "focus": string }] }.',
  ].join('\n')

  try {
    const res = await callGeminiGenerateContentWithFallback(
      getGeminiModelCandidates(),
      {
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.4,
        },
      },
      12000
    )

    if (!res.ok) return null
    const payload = res.data as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>
    }
    const rawText: string | undefined =
      payload?.candidates?.[0]?.content?.parts?.[0]?.text

    if (!rawText) return null
    const parsed = GeminiScheduleOutputSchema.safeParse(JSON.parse(rawText))
    if (!parsed.success) return null

    return {
      source: 'gemini',
      generatedAt: new Date().toISOString(),
      summary: parsed.data.summary,
      sessions: parsed.data.sessions,
    }
  } catch {
    return null
  }
}

export async function POST(request: Request) {
  try {
    const json = await request.json()
    const parsed = ScheduleRequestSchema.safeParse(json)

    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid schedule request payload.', issues: parsed.error.issues },
        { status: 400 }
      )
    }

    const { dailyMinutes, busyHours, skillGoal, householdItems, remainingModules } = parsed.data

    if (remainingModules.length === 0) {
      const plan = buildFallbackDailyPlan({
        language: parsed.data.language,
        dailyMinutes,
        busyHours,
        skillGoal,
        householdItems,
        remainingModules: [],
      })
      return NextResponse.json({ plan })
    }

    const aiPlan = await generateWithGemini({
      language: parsed.data.language,
      dailyMinutes,
      busyHours,
      skillGoal,
      householdItems,
      remainingModules,
    })

    const plan =
      aiPlan ??
      buildFallbackDailyPlan({
        language: parsed.data.language,
        dailyMinutes,
        busyHours,
        skillGoal,
        householdItems,
        remainingModules,
      })

    return NextResponse.json({ plan })
  } catch {
    return NextResponse.json(
      { error: 'Unable to generate Daily Plan.' },
      { status: 500 }
    )
  }
}
