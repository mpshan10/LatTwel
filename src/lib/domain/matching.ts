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
      reason: 'ကိုက်ညီမှုစစ်ဆေးရန် လုပ်သားအဖြစ် ဝင်ရောက်ပြီး စတင်သတ်မှတ်မှုကို ဖြည့်သွင်းပါ။',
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
      reason: `${opportunity.skill_required} သင်ယူမှုလမ်းကြောင်းကို ပြီးမြောက်၍ အထောက်အထား အတည်ပြုချက်ရယူပြီး တစ်နေ့အနည်းဆုံး ${opportunity.daily_minutes_needed} မိနစ် အားလပ်ချိန်သတ်မှတ်ပါ။`,
    }
  }

  if (!skillReady) {
    return {
      eligible: false,
      skillReady: false,
      timeFit: true,
      reason: `အလုပ်အသင့်ဖြစ်ရန် ${opportunity.skill_required} သင်ယူမှုလမ်းကြောင်းကို ပြီးမြောက်ပြီး အထောက်အထား အတည်ပြုချက် ရယူပါ။`,
    }
  }

  if (!timeFit) {
    return {
      eligible: false,
      skillReady: true,
      timeFit: false,
      reason: `တစ်နေ့ ${opportunity.daily_minutes_needed} မိနစ် လိုအပ်ပါသည် (သင့်ပရိုဖိုင်တွင် တစ်နေ့ ${worker.daily_minutes} မိနစ် သတ်မှတ်ထားသည်)။`,
    }
  }

  return {
    eligible: true,
    skillReady: true,
    timeFit: true,
    reason: `ကိုက်ညီသည် - ${opportunity.skill_required} ကျွမ်းကျင်မှု အလုပ်အသင့်ဖြစ်ပြီး သင့်တစ်နေ့ ${worker.daily_minutes} မိနစ် အချိန်ဇယားနှင့် ကိုက်ညီပါသည်။`,
  }
}
