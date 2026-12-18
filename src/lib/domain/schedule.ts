import { z } from 'zod'
import type {
  DailyPlan,
  DailyPlanSession,
  HouseholdItem,
  LearningModule,
} from '../../types/domain.ts'

export const DailyPlanSessionSchema = z.object({
  day: z.number().int().min(1),
  timeWindow: z.string().min(1),
  moduleId: z.string().nullable(),
  title: z.string().min(1),
  durationMinutes: z.number().int().min(5).max(240),
  focus: z.string().min(1),
})

export const GeminiScheduleOutputSchema = z.object({
  summary: z.string().min(1),
  sessions: z.array(DailyPlanSessionSchema),
})

const CANDIDATE_WINDOWS_MY = [
  'မနက် ၁၀:၀၀ – ၁၀:၃၀ (တိတ်ဆိတ်သော မနက်ပိုင်း)',
  'နေ့လယ် ၂:၀၀ – ၂:၃၀ (နေ့လယ် အနားယူချိန်)',
  'ည ၈:၃၀ – ၉:၀၀ (ညပိုင်း အားလပ်ချိန်)',
]

const CANDIDATE_WINDOWS_EN = [
  '10:00 – 10:30 AM (Quiet morning slot)',
  '2:00 – 2:30 PM (Afternoon break)',
  '8:30 – 9:00 PM (Evening free slot)',
]

function detectBusyPeriod(text: string): {
  morning: boolean
  afternoon: boolean
  evening: boolean
} {
  const lower = text.toLowerCase()
  return {
    morning:
      lower.includes('morning') ||
      lower.includes('မနက်') ||
      /\b(?:manet|ma\s+net)\b/i.test(lower) ||
      /\b(7|8|9|10|11)\s*am\b/i.test(lower),
    afternoon:
      lower.includes('afternoon') ||
      lower.includes('နေ့လယ်') ||
      /\b(?:nay\s*lae)\b/i.test(lower) ||
      /\b(1|2|3|4)\s*pm\b/i.test(lower),
    evening:
      lower.includes('evening') ||
      lower.includes('dinner') ||
      lower.includes('ညနေ') ||
      lower.includes('ည') ||
      /\b(?:nyanay|nya\s*nay|nyar\s*sar|nya)\b/i.test(lower) ||
      /\b(5|6|7|8|9)\s*pm\b/i.test(lower),
  }
}

function pickTimeWindow(
  busyHours: string,
  householdItems: HouseholdItem[],
  dayIndex: number,
  lang: 'my' | 'en' = 'my'
): string {
  const combinedBusy = [
    busyHours,
    ...householdItems
      .filter((item) => !item.done && item.time_window.trim())
      .map((item) => `${item.time_window} ${item.title}`),
  ].join(' ')

  const busy = detectBusyPeriod(combinedBusy)
  const windows = lang === 'en' ? CANDIDATE_WINDOWS_EN : CANDIDATE_WINDOWS_MY
  const indices = [0, 1, 2].filter((idx) => {
    if (busy.morning && idx === 0) return false
    if (busy.afternoon && idx === 1) return false
    if (busy.evening && idx === 2) return false
    return true
  })

  const pool = indices.length > 0 ? indices : [0, 1, 2]
  return windows[pool[dayIndex % pool.length]]
}

/**
 * Deterministic fallback Daily Plan generator (ADR-0002 & ADR-0003).
 * Splits remaining incomplete Learning Modules into bite-sized daily chunks
 * respecting the Worker's daily available minutes, busy household hours,
 * and active Household Routine blocks.
 */
export function buildFallbackDailyPlan(params: {
  dailyMinutes: number
  busyHours: string
  skillGoal: string
  remainingModules: LearningModule[]
  householdItems?: HouseholdItem[]
  rescheduleReason?: string
  startDay?: number
  lang?: 'my' | 'en'
}): DailyPlan {
  const lang = params.lang ?? 'my'
  const isEn = lang === 'en'
  const safeMinutes = Math.max(15, Math.min(240, Math.round(params.dailyMinutes || 30)))
  const householdItems = params.householdItems ?? []
  const sessions: DailyPlanSession[] = []

  let day = Math.max(1, params.startDay ?? 1)
  for (const mod of params.remainingModules) {
    let remaining = mod.duration_minutes
    let part = 1
    const totalParts = Math.ceil(mod.duration_minutes / safeMinutes)

    while (remaining > 0) {
      const duration = Math.min(remaining, safeMinutes)
      sessions.push({
        day,
        timeWindow: pickTimeWindow(params.busyHours, householdItems, day - 1, lang),
        moduleId: mod.id,
        title:
          totalParts > 1
            ? isEn
              ? `${mod.title} (Part ${part}/${totalParts})`
              : `${mod.title} (အပိုင်း ${part}/${totalParts})`
            : mod.title,
        durationMinutes: duration,
        focus: mod.requires_practice_sample
          ? isEn
            ? `${mod.summary} When finished, take a well-lit Practice Sample photo and upload it.`
            : `${mod.summary} ပြီးဆုံးပါက အလင်းရောင်ကောင်းသောနေရာတွင် လေ့ကျင့်နမူနာ ဓာတ်ပုံရိုက်တင်ပါ။`
          : mod.summary,
      })
      remaining -= duration
      part += 1
      day += 1
    }
  }

  const reasonPrefix = params.rescheduleReason
    ? isEn
      ? `Adjusted due to ${params.rescheduleReason}. `
      : `${params.rescheduleReason} ကြောင့် အစီအစဉ်ကို ပြန်လည်ညှိနှိုင်းထားပါသည်။ `
    : ''

  const hasBurmeseBusy = /[\u1000-\u109F]/.test(params.busyHours || '')
  const busyDisplay = isEn
    ? hasBurmeseBusy || !params.busyHours
      ? 'your busy household hours'
      : `"${params.busyHours}"`
    : `"${params.busyHours || 'မိသားစုတာဝန်များ'}"`

  return {
    source: 'fallback',
    generatedAt: new Date().toISOString(),
    summary:
      sessions.length > 0
        ? isEn
          ? `${reasonPrefix}${sessions.length}-day ${params.skillGoal} Daily Plan scheduled at ${safeMinutes} min/day around ${busyDisplay} and your Household Routine.`
          : `${reasonPrefix}${busyDisplay} နှင့် အိမ်မှုကိစ္စများကို ရှောင်၍ တစ်နေ့ ${safeMinutes} မိနစ်နှုန်းဖြင့် စီစဉ်ထားသော ${sessions.length} ရက်တာ ${params.skillGoal} သင်ယူမှုအစီအစဉ်။`
        : isEn
          ? `All ${params.skillGoal} Learning Modules are complete — you are ready to match with Opportunities.`
          : `${params.skillGoal} သင်ခန်းစာများအားလုံး ပြီးမြောက်ပြီးပါပြီ — အလုပ်အခွင့်အလမ်းများနှင့် ချိတ်ဆက်ရန် အသင့်ဖြစ်ပါပြီ။`,
    sessions,
  }
}
