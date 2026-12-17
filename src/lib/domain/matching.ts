import type { Opportunity, Profile } from '@/types/domain'

export interface MatchEvaluation {
  eligible: boolean
  skillReady: boolean
  timeFit: boolean
  reason: string
}

/**
 * Canonical matching rule (Q9):
 * A Worker qualifies for an Opportunity only when BOTH:
 * 1. The Worker is Work-Ready in `opportunity.skill_required`, AND
 * 2. `worker.daily_minutes >= opportunity.daily_minutes_needed`.
 */
export function evaluateOpportunityMatch(
  worker: Profile | null,
  opportunity: Opportunity
): MatchEvaluation {
  if (!worker) {
    return {
      eligible: false,
      skillReady: false,
      timeFit: false,
      reason: 'Sign in as a Worker and complete onboarding to check match.',
    }
  }

  const normalizedSkill = opportunity.skill_required.toLowerCase()
  const hasSkill = worker.skills.map((s) => s.toLowerCase()).includes(normalizedSkill)
  const skillReady = Boolean(worker.is_work_ready && hasSkill)
  const timeFit = worker.daily_minutes >= opportunity.daily_minutes_needed

  if (!skillReady && !timeFit) {
    return {
      eligible: false,
      skillReady: false,
      timeFit: false,
      reason: `Complete the ${opportunity.skill_required} Learning Path and get your evidence approved and allow at least ${opportunity.daily_minutes_needed} min/day.`,
    }
  }

  if (!skillReady) {
    return {
      eligible: false,
      skillReady: false,
      timeFit: true,
      reason: `Complete the ${opportunity.skill_required} Learning Path and have your evidence approved to become Work-Ready.`,
    }
  }

  if (!timeFit) {
    return {
      eligible: false,
      skillReady: true,
      timeFit: false,
      reason: `Requires ${opportunity.daily_minutes_needed} min/day (your profile is set to ${worker.daily_minutes} min/day).`,
    }
  }

  return {
    eligible: true,
    skillReady: true,
    timeFit: true,
    reason: `Matched: Work-Ready in ${opportunity.skill_required} and fits your ${worker.daily_minutes} min/day schedule.`,
  }
}
