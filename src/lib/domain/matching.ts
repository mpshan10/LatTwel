import type {
  HouseholdItem,
  LearningModule,
  Opportunity,
  Profile,
  WorkerModuleProgress,
} from '../../types/domain.ts'

export interface MatchEvaluation {
  eligible: boolean
  skillReady: boolean
  timeFit: boolean
  reason: string
}

export interface OpportunityFitEvaluation {
  match: MatchEvaluation
  fitScore: number
  workloadFit: boolean
  locationFit: boolean
  workModeFit: boolean
  reasonsMy: string[]
}

export interface ReadinessBridge {
  neededSkill: string
  missingModules: LearningModule[]
  totalMissingMinutes: number
  estimatedDays: number
  extraDailyMinutesNeeded: number
  summaryMy: string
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

export function evaluateOpportunityFit(
  worker: Profile | null,
  opportunity: Opportunity,
  householdItems: HouseholdItem[] = []
): OpportunityFitEvaluation {
  const match = evaluateOpportunityMatch(worker, opportunity)
  if (!worker) {
    return {
      match,
      fitScore: 0,
      workloadFit: false,
      locationFit: true,
      workModeFit: true,
      reasonsMy: [match.reason],
    }
  }

  const pendingHouseholdMins = householdItems
    .filter((item) => !item.done)
    .reduce((sum, item) => sum + item.estimated_minutes, 0)

  const workloadFit = match.timeFit && pendingHouseholdMins <= 180
  const oppMode = opportunity.work_mode ?? 'remote'
  const workerMode = worker.work_mode ?? 'remote'
  const workModeFit =
    oppMode === 'remote' || workerMode === 'hybrid' || workerMode === oppMode

  const oppLoc = (opportunity.location ?? '').trim().toLowerCase()
  const workerLoc = (worker.location ?? '').trim().toLowerCase()
  const locationFit =
    oppMode === 'remote' || !oppLoc || !workerLoc || oppLoc === workerLoc

  let fitScore = 0
  if (match.skillReady) fitScore += 50
  if (match.timeFit) fitScore += 25
  if (workloadFit) fitScore += 10
  if (workModeFit) fitScore += 10
  if (locationFit) fitScore += 5

  const reasonsMy: string[] = [match.reason]
  if (!workModeFit) {
    reasonsMy.push(
      `လုပ်ငန်းပုံစံ (${oppMode}) သည် သင့်ရွေးချယ်ထားသော (${workerMode}) နှင့် ကွဲပြားနေပါသည်။`
    )
  }
  if (!locationFit) {
    reasonsMy.push(
      `တည်နေရာ (${opportunity.location}) သည် သင့်မြို့နယ် (${worker.location}) နှင့် မတူညီပါ။`
    )
  }
  if (pendingHouseholdMins > 180) {
    reasonsMy.push(
      `ယနေ့အိမ်မှုကိစ္စ (${pendingHouseholdMins} မိနစ်) များနေသဖြင့် အချိန်ဇယားကို ချိန်ညှိရန် အကြံပြုပါသည်။`
    )
  }

  return {
    match,
    fitScore,
    workloadFit,
    locationFit,
    workModeFit,
    reasonsMy,
  }
}

export function buildReadinessBridge(
  worker: Profile | null,
  opportunity: Opportunity,
  modules: LearningModule[],
  progress: WorkerModuleProgress[]
): ReadinessBridge {
  const neededSkill = opportunity.skill_required
  const completedIds = new Set(
    progress
      .filter((p) => (!worker || p.worker_id === worker.id) && p.completed)
      .map((p) => p.module_id)
  )

  const skillModules = modules
    .filter(
      (m) => m.skill.toLowerCase() === neededSkill.toLowerCase() && !m.archived_at
    )
    .sort((a, b) => a.order_index - b.order_index)

  const missingModules = skillModules.filter((m) => !completedIds.has(m.id))
  const totalMissingMinutes = missingModules.reduce(
    (sum, m) => sum + m.duration_minutes,
    0
  )
  const dailyMinutes = Math.max(15, worker?.daily_minutes ?? 30)
  const estimatedDays =
    totalMissingMinutes > 0 ? Math.ceil(totalMissingMinutes / dailyMinutes) : 0
  const extraDailyMinutesNeeded = worker
    ? Math.max(0, opportunity.daily_minutes_needed - worker.daily_minutes)
    : opportunity.daily_minutes_needed

  const parts: string[] = []
  if (missingModules.length > 0) {
    parts.push(
      `${neededSkill} သင်ခန်းစာ ${missingModules.length} ခု (${totalMissingMinutes} မိနစ် · ခန့်မှန်း ${estimatedDays} ရက်) ပြီးမြောက်ပါက ဤအလုပ်ကို လျှောက်ထားနိုင်ပါမည်။`
    )
  }
  if (extraDailyMinutesNeeded > 0) {
    parts.push(
      `တစ်နေ့အားလပ်ချိန်ကို နောက်ထပ် ${extraDailyMinutesNeeded} မိနစ် တိုးမြှင့်သတ်မှတ်ရန် လိုအပ်ပါသည်။`
    )
  }

  return {
    neededSkill,
    missingModules,
    totalMissingMinutes,
    estimatedDays,
    extraDailyMinutesNeeded,
    summaryMy:
      parts.join(' ') ||
      'သင်သည် ဤအလုပ်အခွင့်အလမ်းအတွက် အဆင်သင့်ဖြစ်နေပါပြီ။',
  }
}
