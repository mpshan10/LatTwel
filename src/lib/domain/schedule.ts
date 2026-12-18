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

const CANDIDATE_WINDOWS = [
  'မနက် ၁၀:၀၀ – ၁၀:၃၀ (တိတ်ဆိတ်သော မနက်ပိုင်း)',
  'နေ့လယ် ၂:၀၀ – ၂:၃၀ (နေ့လယ် အနားယူချိန်)',
  'ည ၈:၃၀ – ၉:၀၀ (ညပိုင်း အားလပ်ချိန်)',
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
      /\b(7|8|9|10|11)\s*am\b/i.test(lower),
    afternoon:
      lower.includes('afternoon') ||
      lower.includes('နေ့လယ်') ||
      /\b(1|2|3|4)\s*pm\b/i.test(lower),
    evening:
      lower.includes('evening') ||
      lower.includes('dinner') ||
      lower.includes('ညနေ') ||
      lower.includes('ည') ||
      /\b(5|6|7|8|9)\s*pm\b/i.test(lower),
  }
}

function pickTimeWindow(
  busyHours: string,
  householdItems: HouseholdItem[],
  dayIndex: number
): string {
  const combinedBusy = [
    busyHours,
    ...householdItems
      .filter((item) => !item.done && item.time_window.trim())
      .map((item) => `${item.time_window} ${item.title}`),
  ].join(' ')

  const busy = detectBusyPeriod(combinedBusy)
  const filtered = CANDIDATE_WINDOWS.filter((slot) => {
    if (busy.morning && slot.includes('မနက်')) return false
    if (busy.afternoon && slot.includes('နေ့လယ်')) return false
    if (busy.evening && slot.includes('ည ၈:၃၀')) return false
    return true
  })

  const pool = filtered.length > 0 ? filtered : CANDIDATE_WINDOWS
  return pool[dayIndex % pool.length]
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
  language?: 'my' | 'en'
  rescheduleReason?: string
  startDay?: number
}): DailyPlan {
  const english = params.language === 'en'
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
      const window = pickTimeWindow(params.busyHours, householdItems, day - 1)
      sessions.push({
        day,
        timeWindow: english ? (window.startsWith('မနက်') ? '10:00–10:30 AM' : window.startsWith('နေ့လယ်') ? '2:00–2:30 PM' : '8:30–9:00 PM') : window,
        moduleId: mod.id,
        title: totalParts > 1 ? `${mod.title} (${english ? 'Part' : 'အပိုင်း'} ${part}/${totalParts})` : mod.title,
        durationMinutes: duration,
        focus: mod.requires_practice_sample
          ? english ? `${mod.summary} Upload a well-lit practice photo when you finish.` : `${mod.summary} ပြီးဆုံးပါက အလင်းရောင်ကောင်းသောနေရာတွင် လေ့ကျင့်နမူနာ ဓာတ်ပုံရိုက်တင်ပါ။`
          : mod.summary,
      })
      remaining -= duration
      part += 1
      day += 1
    }
  }

  const reasonPrefix = params.rescheduleReason
    ? `${params.rescheduleReason} ကြောင့် အစီအစဉ်ကို ပြန်လည်ညှိနှိုင်းထားပါသည်။ `
    : ''

  return {
    source: 'fallback',
    generatedAt: new Date().toISOString(),
    summary: english
      ? sessions.length
        ? `Plan for ${params.skillGoal}: ${safeMinutes} minutes per day for ${sessions.length} days, around your household commitments.`
        : `All ${params.skillGoal} lessons are complete. Explore open opportunities.`
      : sessions.length > 0
        ? `${reasonPrefix}"${params.busyHours || 'မိသားစုတာဝန်များ'}" နှင့် အိမ်မှုကိစ္စများကို ရှောင်၍ တစ်နေ့ ${safeMinutes} မိနစ်နှုန်းဖြင့် စီစဉ်ထားသော ${sessions.length} ရက်တာ ${params.skillGoal} သင်ယူမှုအစီအစဉ်။`
        : `${params.skillGoal} သင်ခန်းစာများအားလုံး ပြီးမြောက်ပြီးပါပြီ — အလုပ်အခွင့်အလမ်းများနှင့် ချိတ်ဆက်ရန် အသင့်ဖြစ်ပါပြီ။`,
    sessions,
  }
}
