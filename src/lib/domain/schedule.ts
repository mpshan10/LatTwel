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
  '10:00 AM – 10:30 AM (quiet morning window)',
  '2:00 PM – 2:30 PM (afternoon rest window)',
  '8:30 PM – 9:00 PM (evening wind-down)',
]

function pickTimeWindow(busyHours: string, dayIndex: number): string {
  const lower = busyHours.toLowerCase()
  const filtered = CANDIDATE_WINDOWS.filter((slot) => {
    if (lower.includes('morning') && slot.includes('AM')) return false
    if (lower.includes('afternoon') && slot.includes('2:00 PM')) return false
    if (lower.includes('evening') && slot.includes('8:30 PM')) return false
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
        title: totalParts > 1 ? `${mod.title} (Part ${part}/${totalParts})` : mod.title,
        durationMinutes: duration,
        focus: mod.requires_practice_sample
          ? `${mod.summary} Finish with a clear daylight Practice Sample photo.`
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
        ? `${sessions.length}-day ${params.skillGoal} plan paced at up to ${safeMinutes} min/day around "${params.busyHours || 'household responsibilities'}".`
        : `All ${params.skillGoal} Learning Modules are complete — you are ready to match with Opportunities.`,
    sessions,
  }
}
