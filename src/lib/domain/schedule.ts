import { z } from 'zod'
import type { DailyPlan, DailyPlanSession, LearningModule } from '@/types/domain'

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

function pickTimeWindow(busyHours: string, dayIndex: number): string {
  const lower = busyHours.toLowerCase()
  const filtered = CANDIDATE_WINDOWS.filter((slot) => {
    if ((lower.includes('morning') || lower.includes('မနက်')) && slot.includes('မနက်')) return false
    if ((lower.includes('afternoon') || lower.includes('နေ့လယ်')) && slot.includes('နေ့လယ်')) return false
    if ((lower.includes('evening') || lower.includes('ည')) && slot.includes('ည ၈:၃၀')) return false
    return true
  })
  const pool = filtered.length > 0 ? filtered : CANDIDATE_WINDOWS
  return pool[dayIndex % pool.length]
}

/**
 * Deterministic fallback Daily Plan generator (ADR-0002).
 * Splits remaining incomplete Learning Modules into bite-sized daily chunks
 * respecting the Worker's daily available minutes and busy household hours.
 */
export function buildFallbackDailyPlan(params: {
  dailyMinutes: number
  busyHours: string
  skillGoal: string
  remainingModules: LearningModule[]
}): DailyPlan {
  const safeMinutes = Math.max(15, Math.min(240, Math.round(params.dailyMinutes || 30)))
  const sessions: DailyPlanSession[] = []

  let day = 1
  for (const mod of params.remainingModules) {
    let remaining = mod.duration_minutes
    let part = 1
    const totalParts = Math.ceil(mod.duration_minutes / safeMinutes)

    while (remaining > 0) {
      const duration = Math.min(remaining, safeMinutes)
      sessions.push({
        day,
        timeWindow: pickTimeWindow(params.busyHours, day - 1),
        moduleId: mod.id,
        title: totalParts > 1 ? `${mod.title} (အပိုင်း ${part}/${totalParts})` : mod.title,
        durationMinutes: duration,
        focus: mod.requires_practice_sample
          ? `${mod.summary} ပြီးဆုံးပါက အလင်းရောင်ကောင်းသောနေရာတွင် လေ့ကျင့်နမူနာ ဓာတ်ပုံရိုက်တင်ပါ။`
          : mod.summary,
      })
      remaining -= duration
      part += 1
      day += 1
    }
  }

  return {
    source: 'fallback',
    generatedAt: new Date().toISOString(),
    summary:
      sessions.length > 0
        ? `"${params.busyHours || 'မိသားစုတာဝန်များ'}" ကို ရှောင်၍ တစ်နေ့ ${safeMinutes} မိနစ်နှုန်းဖြင့် စီစဉ်ထားသော ${sessions.length} ရက်တာ ${params.skillGoal} သင်ယူမှုအစီအစဉ်။`
        : `${params.skillGoal} သင်ခန်းစာများအားလုံး ပြီးမြောက်ပြီးပါပြီ — အလုပ်အခွင့်အလမ်းများနှင့် ချိတ်ဆက်ရန် အသင့်ဖြစ်ပါပြီ။`,
    sessions,
  }
}
